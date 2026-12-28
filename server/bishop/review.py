"""Who has access to what, and when they last used it."""
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from pydantic import Field, model_validator

from .admin import Body, manager, one_at_a_time, still_managed
from .core import Me, log, many, one
from .services import ENGINE

router = APIRouter()

# Any use counts, whether it worked or not. Requests and switches are about a service, but don't use it.
# Entries from before the number was kept go by username, but only since that account exists: someone else may have had the name earlier.
GRANTS = """
WITH uses AS (
  SELECT COALESCE(l.user_id, n.id) AS person, l.service_id, max(l.at) AS at
  FROM activity_log l LEFT JOIN users n ON l.user_id IS NULL AND lower(n.username) = lower(l.username) AND l.at >= n.created_at
  WHERE l.service_id IS NOT NULL AND l.area NOT IN ('account', 'admin') GROUP BY 1, 2),
given AS (
  SELECT x.user_id, x.role_id, NULL AS extra, x.granted_at, NULL::date AS expires_on, s.service_id FROM user_roles x JOIN role_services s USING (role_id)
  UNION ALL
  SELECT user_id, NULL, service_id, granted_at, expires_on, service_id FROM user_services WHERE expires_on IS NULL OR expires_on >= (now() AT TIME ZONE %(tz)s)::date)
SELECT u.id::text AS "userId", u.display_name AS "displayName", u.username, u.department, g.role_id::text AS "roleId", r.name AS "roleName", g.extra AS "serviceId",
       COALESCE(g.granted_at, u.created_at) AS "since", g.expires_on AS "expiresOn", max(uses.at) AS "lastUsed",
       json_agg(json_build_object('serviceId', g.service_id, 'lastUsed', uses.at) ORDER BY uses.at DESC NULLS LAST, g.service_id) AS services,
       ARRAY(SELECT permission FROM role_permissions WHERE role_id = g.role_id ORDER BY permission) AS permissions
FROM given g JOIN users u ON u.id = g.user_id AND u.status = 'active' JOIN services s ON s.id = g.service_id AND s.enabled AND s.id = ANY(%(known)s)
LEFT JOIN roles r ON r.id = g.role_id LEFT JOIN uses ON uses.person = u.id AND uses.service_id = g.service_id
GROUP BY u.id, g.role_id, r.name, g.extra, g.granted_at, g.expires_on
ORDER BY max(uses.at) NULLS FIRST, lower(u.display_name), u.id, g.role_id, g.extra"""


@router.get("/access-review")
async def review(request: Request, me: Me = Depends(manager)):
    """Each role or extra service someone has. People who can't sign in and services that are off are left out."""
    async with request.app.state.pool.connection() as conn:
        items = await many(conn, GRANTS, {"tz": request.app.state.settings.time_zone, "known": list(ENGINE)})
        started = await one(conn, "SELECT min(at) AS at FROM activity_log")
    return {"recordsSince": started["at"], "items": items}


class Grant(Body):
    userId: int
    roleId: int | None = None
    serviceId: str | None = None

    @model_validator(mode="after")
    def one_thing(self):
        if (self.roleId is None) == (self.serviceId is None):
            raise ValueError("Name a role or a service")
        return self


class Removal(Body):
    items: Annotated[list[Grant], Field(min_length=1, max_length=500)]


@router.post("/access-review/remove")
async def remove(body: Removal, request: Request, me: Me = Depends(manager)):
    """Takes away roles and extra services, all or none. A role that lets someone manage Bishop is only changed under Users, where that's plain to see."""
    done = 0
    async with request.app.state.pool.connection() as conn:
        await one_at_a_time(conn)
        for g in body.items:
            if g.serviceId is not None:
                gone = await one(conn, "DELETE FROM user_services x USING users u WHERE u.id = x.user_id AND x.user_id = %s AND x.service_id = %s RETURNING u.display_name AS subject", [g.userId, g.serviceId])
            else:
                gone = await one(conn, """DELETE FROM user_roles x USING users u, roles r WHERE u.id = x.user_id AND r.id = x.role_id AND x.user_id = %s AND x.role_id = %s
                                          AND NOT EXISTS (SELECT 1 FROM role_permissions p WHERE p.role_id = x.role_id) RETURNING u.display_name || ', ' || r.name AS subject""", [g.userId, g.roleId])
            if gone:  # Someone else may have removed it a moment ago.
                done += 1
                await log(conn, me, "removeAccess", "admin", service=g.serviceId, subject=gone["subject"])
        await still_managed(conn)
    return {"removed": done}
