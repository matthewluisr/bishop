"""Access requests, users, roles, service switches and the activity log."""
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request
from psycopg import AsyncConnection
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .core import REQUEST, USER, Me, Problem, allowed, log, many, one, signed_in
from .services import CATEGORY, ENGINE

router = APIRouter()
manager, reviewer, auditor = allowed("manage-users"), allowed("review-requests"), allowed("view-activity")
Text = StringConstraints(strip_whitespace=True)
TODAY = "(now() AT TIME ZONE %s)::date"


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


def engine_service(service: str) -> str:
    if service not in ENGINE:
        raise Problem("forbidden", 422)
    return service


async def still_managed(conn: AsyncConnection) -> None:
    """Undoes the change (by raising inside the transaction) if nobody could manage users any more."""
    if not await one(conn, "SELECT 1 FROM users u JOIN user_roles x ON x.user_id = u.id JOIN role_permissions p USING (role_id) WHERE u.status = 'active' AND p.permission = 'manage-users' LIMIT 1"):
        raise Problem("lastAdmin")


async def one_at_a_time(conn: AsyncConnection) -> None:
    """Two managers can't switch each other off in the same moment."""
    await conn.execute("SELECT pg_advisory_xact_lock(hashtext('bishop.users'))")


def paged(items: list, total: int, page: int, size: int) -> dict:
    return {"items": items, "total": total, "page": page, "pageSize": size}


def clamp(page: int, total: int, size: int) -> int:
    return min(max(1, page), max(1, -(-total // size)))


# Access requests

class Ask(Body):
    serviceId: str
    reason: Annotated[str, Text, Field(min_length=1, max_length=500)]


class Decision(Body):
    approve: bool
    note: Annotated[str, Text, Field(max_length=300)] = ""
    expiresOn: date | None = None


@router.post("/requests", status_code=204)
async def request_access(body: Ask, request: Request, me: Me = Depends(signed_in)):
    service = engine_service(body.serviceId)
    if service not in me.available:
        raise Problem("serviceOff")
    if service in me.services:
        return
    async with request.app.state.pool.connection() as conn:
        if await one(conn, "INSERT INTO access_requests (user_id, service_id, reason) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING RETURNING id", [me.id, service, body.reason]):
            await log(conn, me, "requestAccess", "account", service=service)


@router.get("/requests")
async def list_requests(request: Request, me: Me = Depends(reviewer)):
    async with request.app.state.pool.connection() as conn:
        return await many(conn, f"{REQUEST} ORDER BY (q.status = 'pending') DESC, COALESCE(q.decided_at, q.created_at) DESC, q.id DESC LIMIT 500")


@router.post("/requests/{request_id}/decision", status_code=204)
async def decide(request_id: int, body: Decision, request: Request, me: Me = Depends(reviewer)):
    async with request.app.state.pool.connection() as conn:
        q = await one(conn, "SELECT q.user_id, q.service_id, q.status, u.display_name FROM access_requests q JOIN users u ON u.id = q.user_id WHERE q.id = %s FOR UPDATE OF q", [request_id])
        if not q or q["status"] != "pending":
            return  # Someone else decided first. The page reloads and shows what they chose.
        if q["user_id"] == me.id:
            raise Problem("ownRequest")
        ends = body.expiresOn if body.approve else None
        if ends and (await one(conn, f"SELECT %s < {TODAY} AS past", [ends, request.app.state.settings.time_zone]))["past"]:
            raise Problem("forbidden", 422)
        await conn.execute("UPDATE access_requests SET status = %s, decided_by = %s, decided_at = now(), note = %s, expires_on = %s WHERE id = %s", ["approved" if body.approve else "declined", me.id, body.note, ends, request_id])
        if body.approve:
            await conn.execute("INSERT INTO user_services (user_id, service_id, expires_on, granted_by) VALUES (%s, %s, %s, %s) ON CONFLICT (user_id, service_id) DO UPDATE SET expires_on = EXCLUDED.expires_on, granted_by = EXCLUDED.granted_by, granted_at = now()", [q["user_id"], q["service_id"], ends, me.id])
        await log(conn, me, "approveAccess" if body.approve else "declineAccess", "admin", service=q["service_id"], subject=q["display_name"])


@router.post("/requests/{request_id}/undo", status_code=204)
async def undo_decision(request_id: int, request: Request, me: Me = Depends(reviewer)):
    """For a slip: puts a request back in the queue. Only whoever decided it can, within ten minutes."""
    async with request.app.state.pool.connection() as conn:
        q = await one(conn, """SELECT q.user_id, q.service_id, q.decided_at, u.display_name FROM access_requests q JOIN users u ON u.id = q.user_id
                                WHERE q.id = %s AND q.status <> 'pending' AND q.decided_by = %s AND q.decided_at > now() - interval '10 minutes' FOR UPDATE OF q""", [request_id, me.id])
        if not q:
            raise Problem("alreadyDecided")
        try:
            await conn.execute("UPDATE access_requests SET status = 'pending', decided_by = NULL, decided_at = NULL, note = '', expires_on = NULL WHERE id = %s", [request_id])
        except UniqueViolation:  # They have asked for it again since.
            raise Problem("alreadyDecided") from None
        # Only what this decision gave. If someone has changed the access since, that stays.
        await conn.execute("DELETE FROM user_services WHERE user_id = %s AND service_id = %s AND granted_by = %s AND granted_at = %s", [q["user_id"], q["service_id"], me.id, q["decided_at"]])
        await log(conn, me, "reopenRequest", "admin", service=q["service_id"], subject=q["display_name"])


# Users

class Extra(Body):
    serviceId: str
    expiresOn: date | None = None


class UserDraft(Body):
    username: Annotated[str, Text, Field(min_length=1, max_length=64, pattern=r"^\S+$")]
    displayName: Annotated[str, Text, Field(min_length=1, max_length=120)]
    status: Literal["active", "disabled"]
    roleIds: list[int]
    extraServices: list[Extra]


@router.get("/users")
async def list_users(request: Request, search: str = "", department: str = "", roleId: int | None = None, status: str = "", page: int = 1, descending: bool = False, me: Me = Depends(manager)):
    where = """WHERE position(lower(%(search)s) IN lower(u.display_name || ' ' || u.username)) > 0 AND (%(department)s = '' OR u.department = %(department)s) AND (%(status)s = '' OR u.status = %(status)s)
               AND (%(role)s::bigint IS NULL OR EXISTS (SELECT 1 FROM user_roles x WHERE x.user_id = u.id AND x.role_id = %(role)s))"""
    args = {"search": search.strip(), "department": department, "status": status, "role": roleId}
    async with request.app.state.pool.connection() as conn:
        total = (await one(conn, f"SELECT count(*) AS n FROM users u {where}", args))["n"]
        page = clamp(page, total, 10)
        items = await many(conn, f"{USER} {where} ORDER BY lower(u.display_name) {'DESC' if descending else 'ASC'}, u.id LIMIT 10 OFFSET %(skip)s", {**args, "skip": (page - 1) * 10})
    return paged(items, total, page, 10)


@router.get("/departments")
async def list_departments(request: Request, me: Me = Depends(manager)):
    async with request.app.state.pool.connection() as conn:
        return [r["department"] for r in await many(conn, "SELECT DISTINCT department FROM users WHERE department IS NOT NULL ORDER BY department")]


async def write_user(request: Request, me: Me, d: UserDraft, user_id: int | None) -> dict:
    extra = {engine_service(x.serviceId): x.expiresOn for x in d.extraServices}
    async with request.app.state.pool.connection() as conn:
        await one_at_a_time(conn)
        try:
            if user_id is None:
                user_id, action = (await one(conn, "INSERT INTO users (username, display_name, status) VALUES (%s, %s, %s) RETURNING id", [d.username, d.displayName, d.status]))["id"], "enrolUser"
            else:
                action = "updateUser"
                if not await one(conn, "UPDATE users SET username = %s, display_name = %s, status = %s WHERE id = %s RETURNING id", [d.username, d.displayName, d.status, user_id]):
                    raise Problem("forbidden", 404)
        except UniqueViolation:
            raise Problem("usernameTaken") from None
        await conn.execute("DELETE FROM user_roles WHERE user_id = %s AND role_id <> ALL(%s)", [user_id, d.roleIds])
        await conn.execute("INSERT INTO user_roles (user_id, role_id) SELECT %s, id FROM roles WHERE id = ANY(%s) ON CONFLICT DO NOTHING", [user_id, d.roleIds])
        await conn.execute("DELETE FROM user_services WHERE user_id = %s AND service_id <> ALL(%s)", [user_id, list(extra)])
        for service, ends in extra.items():
            await conn.execute("INSERT INTO user_services AS x (user_id, service_id, expires_on, granted_by) VALUES (%s, %s, %s, %s) ON CONFLICT (user_id, service_id) DO UPDATE SET expires_on = EXCLUDED.expires_on, granted_by = EXCLUDED.granted_by, granted_at = now() WHERE x.expires_on IS DISTINCT FROM EXCLUDED.expires_on", [user_id, service, ends, me.id])
        if d.status == "disabled":
            await conn.execute("DELETE FROM sessions WHERE user_id = %s", [user_id])
            await conn.execute("DELETE FROM face_sign_ins WHERE user_id = %s", [user_id])
        await still_managed(conn)
        await log(conn, me, action, "admin", subject=d.displayName)
        return await one(conn, f"{USER} WHERE u.id = %s", [user_id])


@router.post("/users")
async def enrol_user(body: UserDraft, request: Request, me: Me = Depends(manager)):
    return await write_user(request, me, body, None)


@router.put("/users/{user_id}")
async def update_user(user_id: int, body: UserDraft, request: Request, me: Me = Depends(manager)):
    return await write_user(request, me, body, user_id)


# Roles and switches

ROLE = """SELECT r.id::text, r.name, r.description, ARRAY(SELECT service_id FROM role_services WHERE role_id = r.id) AS services,
                 ARRAY(SELECT permission FROM role_permissions WHERE role_id = r.id) AS permissions, (SELECT count(*) FROM user_roles WHERE role_id = r.id) AS members FROM roles r"""


class RoleDraft(Body):
    name: Annotated[str, Text, Field(min_length=1, max_length=60)]
    description: Annotated[str, Text, Field(max_length=160)] = ""
    services: list[str]
    permissions: list[Literal["manage-users", "review-requests", "view-activity"]]


@router.get("/roles")
async def list_roles(request: Request, me: Me = Depends(manager)):
    async with request.app.state.pool.connection() as conn:
        return await many(conn, f"{ROLE} ORDER BY r.id")


async def write_role(request: Request, me: Me, d: RoleDraft, role_id: int | None) -> dict:
    services = sorted({engine_service(s) for s in d.services})
    async with request.app.state.pool.connection() as conn:
        await one_at_a_time(conn)
        try:
            if role_id is None:
                role_id, action = (await one(conn, "INSERT INTO roles (name, description) VALUES (%s, %s) RETURNING id", [d.name, d.description]))["id"], "createRole"
            else:
                action = "updateRole"
                if not await one(conn, "UPDATE roles SET name = %s, description = %s WHERE id = %s RETURNING id", [d.name, d.description, role_id]):
                    raise Problem("forbidden", 404)
        except UniqueViolation:
            raise Problem("roleNameTaken") from None
        await conn.execute("DELETE FROM role_services WHERE role_id = %s", [role_id])
        await conn.execute("INSERT INTO role_services SELECT %s, unnest(%s::text[])", [role_id, services])
        await conn.execute("DELETE FROM role_permissions WHERE role_id = %s", [role_id])
        await conn.execute("INSERT INTO role_permissions SELECT %s, unnest(%s::text[])", [role_id, sorted(set(d.permissions))])
        await still_managed(conn)
        await log(conn, me, action, "admin", subject=d.name)
        return await one(conn, f"{ROLE} WHERE r.id = %s", [role_id])


@router.post("/roles")
async def create_role(body: RoleDraft, request: Request, me: Me = Depends(manager)):
    return await write_role(request, me, body, None)


@router.put("/roles/{role_id}")
async def update_role(role_id: int, body: RoleDraft, request: Request, me: Me = Depends(manager)):
    return await write_role(request, me, body, role_id)


@router.delete("/roles/{role_id}", status_code=204)
async def delete_role(role_id: int, request: Request, me: Me = Depends(manager)):
    async with request.app.state.pool.connection() as conn:
        await one_at_a_time(conn)
        role = await one(conn, "DELETE FROM roles WHERE id = %s RETURNING name", [role_id])
        if role:
            await still_managed(conn)
            await log(conn, me, "deleteRole", "admin", subject=role["name"])


class Switch(Body):
    on: bool


@router.put("/services/{service}", status_code=204)
async def switch(service: str, body: Switch, request: Request, me: Me = Depends(manager)):
    async with request.app.state.pool.connection() as conn:
        if await one(conn, "UPDATE services SET enabled = %s WHERE id = %s AND enabled <> %s RETURNING id", [body.on, engine_service(service), body.on]):
            await log(conn, me, "switchOn" if body.on else "switchOff", "admin", service=service)


# Activity log

@router.get("/activity")
async def list_activity(request: Request, search: str = "", area: str = "", outcome: str = "", since: Annotated[date | None, Query(alias="from")] = None, to: date | None = None, page: int = 1, pageSize: int = 12, after: int | None = None, me: Me = Depends(auditor)):
    """`after` is an entry's id, and leaves out that one and everything above it. An export goes by it, because pages move along when someone does something in the meantime."""
    size, tz = min(max(1, pageSize), 500), request.app.state.settings.time_zone
    where = """WHERE position(lower(%(search)s) IN lower(COALESCE(display_name, '') || ' ' || username)) > 0 AND (%(area)s = '' OR area = %(area)s) AND (%(outcome)s = '' OR outcome = %(outcome)s)
               AND (%(since)s::date IS NULL OR at >= %(since)s::date::timestamp AT TIME ZONE %(tz)s) AND (%(to)s::date IS NULL OR at < (%(to)s::date + 1)::timestamp AT TIME ZONE %(tz)s)
               AND (%(after)s::bigint IS NULL OR (at, id) < (SELECT at, id FROM activity_log WHERE id = %(after)s::bigint))"""
    args = {"after": after, "search": search.strip(), "area": area, "outcome": outcome, "since": since, "to": to, "tz": tz}
    async with request.app.state.pool.connection() as conn:
        total = (await one(conn, f"SELECT count(*) AS n FROM activity_log {where}", args))["n"]
        page = clamp(page, total, size)
        rows = await many(conn, f"""SELECT id::text, at, username, display_name AS "displayName", roles, area, action, service_id AS "serviceId", subject, outcome, code, seconds
                                    FROM activity_log {where} ORDER BY at DESC, id DESC LIMIT %(size)s OFFSET %(skip)s""", {**args, "size": size, "skip": (page - 1) * size})
    # A service that has since been removed keeps its entries but has no name to show.
    return paged([{**r, "serviceId": r["serviceId"] if r["serviceId"] in CATEGORY else None} for r in rows], total, page, size)
