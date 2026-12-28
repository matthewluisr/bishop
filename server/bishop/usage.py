"""How much each service is used, and whether it's working right now. Both are read from the activity log."""
import asyncio
import logging
import time
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from .admin import auditor
from .checks import SLOW_SECONDS
from .core import Me, many, one, signed_in
from .services import CATEGORY

router = APIRouter()
logger = logging.getLogger("bishop")

# One line for each time someone used a service. A bulk check counts once. People are found by their number, and by name in entries from before that was kept.
USES = """WITH uses AS (
  SELECT l.at, l.service_id, l.outcome, l.code, l.seconds, l.action, (l.at AT TIME ZONE %(tz)s)::date AS day, COALESCE(l.user_id::text, n.id::text, lower(l.username)) AS person, u.department
  FROM activity_log l LEFT JOIN users n ON l.user_id IS NULL AND lower(n.username) = lower(l.username) AND l.at >= n.created_at
       LEFT JOIN users u ON u.id = COALESCE(l.user_id, n.id)
  WHERE l.action IN ('run', 'batch', 'pairs') AND l.service_id = ANY(%(known)s)
    AND l.at >= (%(first)s::date)::timestamp AT TIME ZONE %(tz)s AND l.at < (%(last)s::date + 1)::timestamp AT TIME ZONE %(tz)s)"""
IN_DEPARTMENT, WITH_SERVICE = "(%(department)s::text IS NULL OR COALESCE(department, '') = %(department)s)", "(%(service)s::text IS NULL OR service_id = %(service)s)"
PICKED = f"{IN_DEPARTMENT} AND {WITH_SERVICE}"
TOTALS = """count(*) AS n, count(DISTINCT person) AS people, count(*) FILTER (WHERE outcome = 'failed') AS failed,
            count(*) FILTER (WHERE outcome = 'rejected' AND code <> 'cancelled') AS rejected"""


@router.get("/usage")
async def show_usage(request: Request, days: Annotated[int, Query(ge=1, le=366)] = 30, department: str | None = None, service: str | None = None, me: Me = Depends(auditor)):
    """`department` is empty for people without one, and left out for everyone. The list of services covers all of them, and so does the list of departments."""
    tz = request.app.state.settings.time_zone
    async with request.app.state.pool.connection() as conn:
        span = await one(conn, "SELECT t.d - %(days)s + 1 AS first, t.d AS last, t.d - 2 * %(days)s + 1 AS before_first, t.d - %(days)s AS before_last FROM (SELECT (now() AT TIME ZONE %(tz)s)::date AS d) t", {"tz": tz, "days": days})
        args = {"tz": tz, "known": list(CATEGORY), "department": department, "service": service, "first": span["first"], "last": span["last"]}
        total = await one(conn, f"{USES} SELECT {TOTALS} FROM uses WHERE {PICKED}", args)
        before = await one(conn, f"{USES} SELECT count(*) AS n FROM uses WHERE {PICKED}", {**args, "first": span["before_first"], "last": span["before_last"]})
        by_day = await many(conn, f"{USES} SELECT d::date AS day, count(uses.at) AS n FROM generate_series(%(first)s::date, %(last)s::date, '1 day') d LEFT JOIN uses ON uses.day = d::date AND {PICKED} GROUP BY d ORDER BY d", args)
        services = await many(conn, f"""{USES} SELECT service_id AS "serviceId", {TOTALS}, round(percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FILTER (WHERE outcome = 'success' AND action = 'run'))::int AS seconds
                                        FROM uses WHERE {IN_DEPARTMENT} GROUP BY service_id ORDER BY n DESC, service_id""", args)
        departments = await many(conn, f"{USES} SELECT COALESCE(department, '') AS department, {TOTALS} FROM uses WHERE {WITH_SERVICE} GROUP BY 1 ORDER BY n DESC, 1", args)
        started = await one(conn, "SELECT min(at) AS at FROM activity_log")
    return {**total, "before": before["n"], "first": span["first"], "last": span["last"], "recordsSince": started["at"], "days": by_day, "services": services, "departments": departments}


class Health:
    """What the engines say about themselves, asked at most once a minute however many people are looking."""

    def __init__(self):
        self.lock, self.until, self.down = asyncio.Lock(), 0.0, []

    async def ask(self, engines) -> list[str]:
        async with self.lock:
            if time.monotonic() >= self.until:
                try:
                    async with asyncio.timeout(5):
                        said = await engines.health()
                    self.down = [s for s, works in said.items() if works is False and s in CATEGORY]
                except Exception as e:  # Not knowing is no reason to warn anyone.
                    logger.warning("The engines' health check didn't work: %s", type(e).__name__)
                    self.down = []
                self.until = time.monotonic() + 60
            return self.down


# A file without a face still proves that the engine answered. A file that was refused before it got there, or a check someone stopped, proves nothing.
RECENT = """SELECT service_id, outcome, at, seconds, action, row_number() OVER (PARTITION BY service_id ORDER BY at DESC, id DESC) AS nth FROM activity_log
            WHERE at > now() - interval '15 minutes' AND action IN ('run', 'batch', 'pairs') AND (outcome <> 'rejected' OR code LIKE 'no%%')"""


@router.get("/status")
async def show_status(request: Request, me: Me = Depends(signed_in)):
    """Only the services with a problem: `down` if the last three checks failed, `slow` if the last five took at least twice as long as they usually do."""
    state = request.app.state
    async with state.pool.connection() as conn:
        failing = await many(conn, f"SELECT service_id, max(at) AS at FROM ({RECENT}) x WHERE nth <= 3 GROUP BY service_id HAVING count(*) = 3 AND bool_and(outcome = 'failed')")
        slow = await many(conn, f"""
            SELECT r.service_id, r.at, r.now, u.usual FROM (
              SELECT service_id, max(at) AS at, percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) AS now
              FROM (SELECT *, row_number() OVER (PARTITION BY service_id ORDER BY nth) AS k FROM ({RECENT}) x WHERE action = 'run' AND outcome = 'success') y WHERE k <= 5 GROUP BY service_id HAVING count(*) = 5) r
            CROSS JOIN LATERAL (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) AS usual, count(*) AS n FROM activity_log
              WHERE service_id = r.service_id AND action = 'run' AND outcome = 'success' AND at BETWEEN now() - interval '30 days' AND now() - interval '15 minutes') u
            WHERE r.now >= {SLOW_SECONDS} AND u.n >= 20 AND r.now >= 2 * u.usual""")
    found = {r["service_id"]: {"state": "slow", "at": r["at"], "seconds": round(r["now"]), "usual": max(1, round(r["usual"]))} for r in slow}
    found |= {s: {"state": "down", "at": None} for s in await state.health.ask(state.engines)}
    found |= {r["service_id"]: {"state": "down", "at": r["at"]} for r in failing}
    return {s: x for s, x in found.items() if s in me.available}
