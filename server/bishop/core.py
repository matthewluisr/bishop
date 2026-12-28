"""What every route shares: the database, errors, the signed-in person and the activity log."""
import hashlib
from dataclasses import dataclass
from typing import Any

from fastapi import Request
from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from .services import CATEGORY

COOKIE = "bishop_session"
COMPUTER = "bishop_computer"  # Marks a computer where someone turned on signing in by face.
STATUS = {"signedOut": 401, "badCredentials": 401, "forbidden": 403, "notSetUp": 403, "accountDisabled": 403, "serviceOff": 403, "ownRequest": 403,
          "usernameTaken": 409, "roleNameTaken": 409, "lastAdmin": 409, "alreadyDecided": 409, "docChanged": 409, "faceNotRecognized": 401, "faceNeedsPassword": 403, "personExists": 409, "tooLarge": 413, "tooManyAttempts": 429, "unavailable": 503}


class Problem(Exception):
    """An error with a code the pages know how to explain (see `errorCodes` in src/api/types.ts)."""

    def __init__(self, code: str, status: int | None = None):
        super().__init__(code)
        self.code, self.status = code, status or STATUS.get(code, 422)


def open_pool(url: str) -> AsyncConnectionPool:
    return AsyncConnectionPool(url, open=False, min_size=1, max_size=8, timeout=10,
                               check=AsyncConnectionPool.check_connection,  # After the database restarts, the old connections are dead. This replaces them before anyone gets one.
                               kwargs={"row_factory": dict_row, "options": "-c search_path=bishop -c timezone=UTC"})


async def one(conn: AsyncConnection, sql: str, args: Any = ()) -> dict | None:
    return await (await conn.execute(sql, args)).fetchone()


async def many(conn: AsyncConnection, sql: str, args: Any = ()) -> list[dict]:
    return await (await conn.execute(sql, args)).fetchall()


USER = """
SELECT u.id::text, u.username, u.display_name AS "displayName", u.status, u.department, u.created_at AS "createdAt", u.last_sign_in_at AS "lastSignInAt",
       ARRAY(SELECT role_id::text FROM user_roles WHERE user_id = u.id ORDER BY role_id) AS "roleIds",
       COALESCE((SELECT json_agg(json_build_object('serviceId', service_id, 'expiresOn', expires_on) ORDER BY service_id)
                 FROM user_services WHERE user_id = u.id), '[]') AS "extraServices"
FROM users u"""
REQUEST = """
SELECT q.id::text, q.user_id::text AS "userId", u.display_name AS "userName", u.department,
       ARRAY(SELECT r.name FROM roles r JOIN user_roles x ON x.role_id = r.id WHERE x.user_id = u.id ORDER BY r.id) AS "roleNames", q.service_id AS "serviceId", q.reason, q.created_at AS "createdAt",
       q.status, d.display_name AS "decidedBy", q.decided_at AS "decidedAt", q.note, q.expires_on AS "expiresOn"
FROM access_requests q JOIN users u ON u.id = q.user_id LEFT JOIN users d ON d.id = q.decided_by"""
ACCESS = """
SELECT ARRAY(SELECT r.name FROM roles r JOIN user_roles x ON x.role_id = r.id WHERE x.user_id = %(id)s ORDER BY r.id) AS role_names,
       ARRAY(SELECT DISTINCT p.permission FROM role_permissions p JOIN user_roles x USING (role_id) WHERE x.user_id = %(id)s) AS permissions,
       ARRAY(SELECT DISTINCT s.service_id FROM role_services s JOIN user_roles x USING (role_id) WHERE x.user_id = %(id)s) AS by_role,
       ARRAY(SELECT service_id FROM user_services WHERE user_id = %(id)s AND (expires_on IS NULL OR expires_on >= (now() AT TIME ZONE %(tz)s)::date)) AS extra,
       ARRAY(SELECT id FROM services WHERE enabled) AS available,
       ARRAY(SELECT id FROM services WHERE runs_in = 'browser') AS open_to_all,
       ARRAY(SELECT what FROM seen WHERE user_id = %(id)s ORDER BY what) AS seen,
       EXISTS (SELECT 1 FROM face_sign_ins WHERE user_id = %(id)s) AS face"""


@dataclass
class Me:
    id: int
    username: str
    display_name: str
    roles: list[str]
    permissions: list[str]
    services: list[str]
    available: list[str]
    terms_accepted: bool
    token_hash: bytes
    view: dict

    def may_use(self, service: str) -> None:
        if service not in CATEGORY:
            raise Problem("forbidden", 404)
        if service not in self.available:
            raise Problem("serviceOff")
        if service not in self.services:
            raise Problem("forbidden")


def fingerprint(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


async def load_me(conn: AsyncConnection, token_hash: bytes, settings) -> Me:
    """Reads access afresh on every request, so a change by an administrator takes effect at once."""
    s = await one(conn, "SELECT s.user_id, s.ends_at, s.terms_accepted FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = %s AND s.ends_at > now() AND u.status = 'active'", [token_hash])
    if not s:
        raise Problem("signedOut")
    user = await one(conn, f"{USER} WHERE u.id = %s", [s["user_id"]])
    a = await one(conn, ACCESS, {"id": s["user_id"], "tz": settings.time_zone})
    available = [x for x in CATEGORY if x in a["available"]]
    mine = {*a["by_role"], *a["extra"], *a["open_to_all"]}
    services = [x for x in available if x in mine]
    extra = [x for x in user["extraServices"] if x["serviceId"] in a["extra"] and x["serviceId"] not in a["by_role"]]
    requests = await many(conn, f"{REQUEST} WHERE q.user_id = %s ORDER BY q.id DESC", [s["user_id"]])
    view = {**user, "extraServices": extra, "roleNames": a["role_names"], "permissions": a["permissions"], "requests": requests,
            "services": services, "available": available, "termsAccepted": s["terms_accepted"], "sessionEndsAt": s["ends_at"], "seen": a["seen"],
            # None when nobody can sign in by face. `blocked` for people who manage users: their account opens everything, so it takes a password.
            "face": None if not settings.face_sign_in else "blocked" if "manage-users" in a["permissions"] else "on" if a["face"] else "off"}
    return Me(s["user_id"], user["username"], user["displayName"], a["role_names"], a["permissions"], services, available, s["terms_accepted"], token_hash, view)


async def session(request: Request) -> Me:
    """The signed-in person, before or after accepting the terms."""
    async with request.app.state.pool.connection() as conn:
        return await load_me(conn, fingerprint(request.cookies.get(COOKIE, "")), request.app.state.settings)


async def signed_in(request: Request) -> Me:
    me = await session(request)
    if not me.terms_accepted:
        raise Problem("forbidden")
    return me


def allowed(permission: str):
    async def check(request: Request) -> Me:
        me = await signed_in(request)
        if permission not in me.permissions:
            raise Problem("forbidden")
        return me
    return check


async def log(conn: AsyncConnection, who: Me | str, action: str, area: str, *, service: str | None = None, subject: str | None = None,
              outcome: str = "success", code: str = "ok", seconds: float = 0) -> None:
    name, display, roles, user = (who[:64], None, [], None) if isinstance(who, str) else (who.username, who.display_name, who.roles, who.id)
    await conn.execute("INSERT INTO activity_log (username, display_name, roles, area, action, service_id, subject, outcome, code, seconds, user_id) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                       [name, display, roles, area, action, service, subject, outcome, code, round(seconds), user])
