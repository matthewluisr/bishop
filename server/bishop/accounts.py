"""Sign-in, sessions and the terms."""
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from psycopg import AsyncConnection
from pydantic import BaseModel, Field, StringConstraints

from .core import COMPUTER, COOKIE, Me, Problem, fingerprint, load_me, log, many, one, session, signed_in
from .ports import DirectoryPerson
from .services import CATEGORY

router = APIRouter()
# Fewer tries than a company directory usually allows, so guessing here can't lock someone out everywhere.
MAX_TRIES, WINDOW_MINUTES = 5, 5
# Far more than the site has to tell anyone, so nobody can fill the table.
MAX_SEEN = 400
# Someone's own checks, by their number, so a new username keeps them. Older entries have no number and go by name, but only since this account exists: someone else may have had the name earlier.
OWN = """(user_id = %(id)s OR (user_id IS NULL AND lower(username) = lower(%(name)s) AND at >= %(since)s))
         AND action IN ('run', 'batch', 'pairs') AND service_id = ANY(%(services)s)"""


def own(me: Me, services: list[str]) -> dict:
    return {"id": me.id, "name": me.username, "since": me.view["createdAt"], "services": services}


class SignIn(BaseModel):
    username: str = Field(max_length=256)
    password: str = Field(max_length=1024, repr=False)


class Seen(BaseModel):
    what: list[Annotated[str, StringConstraints(pattern=r"^[a-z0-9:-]{1,80}$")]] = Field(min_length=1, max_length=60)


async def prove(request: Request, name: str, password: str) -> DirectoryPerson:
    """Checks a password with the company directory, one try at a time per name. Otherwise guesses sent together would all be counted as the first."""
    state = request.app.state
    async with state.sign_in_turns[hash(name.lower()) % len(state.sign_in_turns)]:
        async with state.pool.connection() as conn:
            tries = await one(conn, "SELECT count(*) AS n FROM activity_log WHERE action = 'signIn' AND code = 'badCredentials' AND lower(username) = lower(%s) AND at > now() - make_interval(mins => %s)", [name[:64], WINDOW_MINUTES])
        if tries["n"] >= MAX_TRIES:
            await refuse(request, name, "tooManyAttempts")
        person = None
        if name and password:
            try:
                person = await state.directory.verify(name, password)
            except Exception as e:
                logging.getLogger("bishop").error("Company sign-in failed: %s", type(e).__name__)
                await refuse(request, name, "unavailable", "failed")
        # One answer for a wrong name or password. Anything more specific waits until the password is proven.
        if person is None:
            await refuse(request, name, "badCredentials")
        return person


async def refuse(request: Request, name: str, code: str, outcome: str = "rejected", action: str = "signIn", say: str | None = None):
    """Writes down why, and tells the person `say` if that's less than the log may know."""
    async with request.app.state.pool.connection() as conn:
        await log(conn, name, action, "account", outcome=outcome, code=code)
    raise Problem(say or code)


async def begin(conn: AsyncConnection, request: Request, response: Response, user_id: int, action: str, department: str | None = None) -> dict:
    """Starts a session, once someone has shown who they are."""
    token, s = secrets.token_urlsafe(32), request.app.state.settings
    await conn.execute("DELETE FROM sessions WHERE ends_at < now()")
    await conn.execute("DELETE FROM face_sign_ins WHERE password_at < now() - interval '90 days'")  # A key isn't kept once it's of no more use.
    await conn.execute("UPDATE users SET last_sign_in_at = now(), department = COALESCE(%s, department) WHERE id = %s", [department, user_id])
    await conn.execute("INSERT INTO sessions (token_hash, user_id, ends_at) VALUES (%s, %s, %s)", [fingerprint(token), user_id, datetime.now(timezone.utc) + timedelta(minutes=s.session_minutes)])
    me = await load_me(conn, fingerprint(token), s)
    await log(conn, me, action, "account")
    response.set_cookie(COOKIE, token, max_age=s.session_minutes * 60, path="/api", httponly=True, samesite="strict", secure=s.cookie_secure)
    return me.view


@router.post("/session")
async def sign_in(body: SignIn, request: Request, response: Response):
    state, name = request.app.state, body.username.strip()
    person = await prove(request, name, body.password)
    async with state.pool.connection() as conn:
        user = await one(conn, "SELECT id, status FROM users WHERE lower(username) = lower(%s)", [name])
    if user is None:
        await refuse(request, name, "notSetUp")
    if user["status"] != "active":
        await refuse(request, name, "accountDisabled")
    async with state.pool.connection() as conn:
        # A password makes the face good for some more days, and forgives the faces turned down on this computer.
        await conn.execute("UPDATE face_sign_ins SET password_at = now() WHERE user_id = %s", [user["id"]])
        await conn.execute("UPDATE face_computers SET tries = 0 WHERE user_id = %s AND token_hash = %s", [user["id"], fingerprint(request.cookies.get(COMPUTER, ""))])
        return await begin(conn, request, response, user["id"], "signIn", person.department)


@router.get("/session")
async def who_am_i(me: Me = Depends(session)):
    return me.view


@router.post("/session/terms")
async def accept_terms(request: Request, me: Me = Depends(session)):
    async with request.app.state.pool.connection() as conn:
        await conn.execute("UPDATE sessions SET terms_accepted = true WHERE token_hash = %s", [me.token_hash])
        await log(conn, me, "acceptTerms", "account")
        return (await load_me(conn, me.token_hash, request.app.state.settings)).view


@router.get("/session/recent")
async def recent_checks(request: Request, me: Me = Depends(signed_in)):
    """The person's own last checks, so they can go back to one."""
    async with request.app.state.pool.connection() as conn:
        return await many(conn, f"""SELECT id::text, at, action, service_id AS "serviceId", subject, outcome FROM activity_log
                                    WHERE {OWN} ORDER BY at DESC, id DESC LIMIT 5""", own(me, list(CATEGORY)))


@router.get("/session/most-used")
async def most_used(request: Request, me: Me = Depends(signed_in)):
    """The services this person uses most, out of the ones they can open now. Only the last 90 days count, so what someone used to do makes room for what they do now."""
    async with request.app.state.pool.connection() as conn:
        rows = await many(conn, f"""SELECT service_id FROM activity_log WHERE {OWN} AND at >= now() - interval '90 days'
                                    GROUP BY service_id ORDER BY count(*) DESC, max(at) DESC LIMIT 4""", own(me, me.services))
    return [r["service_id"] for r in rows]


@router.post("/session/seen", status_code=204)
async def mark_seen(seen: Seen, request: Request, me: Me = Depends(signed_in)):
    """Remembers what this person has been shown once, so no other computer shows it again. It isn't part of the log: it's about the site, not about their work."""
    async with request.app.state.pool.connection() as conn:
        await conn.execute("""INSERT INTO seen (user_id, what) SELECT %(id)s, unnest(%(what)s::text[]) WHERE (SELECT count(*) FROM seen WHERE user_id = %(id)s) < %(most)s
                              ON CONFLICT DO NOTHING""", {"id": me.id, "what": seen.what, "most": MAX_SEEN})


@router.delete("/session", status_code=204)
async def sign_out(request: Request, response: Response):
    response.delete_cookie(COOKIE, path="/api")
    try:
        me = await session(request)
    except Problem:
        return
    async with request.app.state.pool.connection() as conn:
        await conn.execute("DELETE FROM sessions WHERE token_hash = %s", [me.token_hash])
        await log(conn, me, "signOut", "account")
