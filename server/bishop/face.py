"""Signing in by face. Off unless BISHOP_FACE_SIGN_IN is `yes`.

Everyone starts with their password. Someone who turns this on gives one photo, and proves with their password that it's them. After that,
their face opens their account on that computer only. A photo of a colleague isn't enough: it also takes the colleague's computer, and the
spoof check has to see a live person. After five faces turned down, or some days without a password, it takes the password again.
"""
import logging
import secrets

from cryptography.fernet import InvalidToken
from fastapi import APIRouter, Depends, Request, Response

from . import files
from .accounts import begin, prove, refuse
from .checks import call, likeness
from .core import COMPUTER, Me, Problem, fingerprint, log, many, one, signed_in
from .ports import CannotUse

router = APIRouter()
logger = logging.getLogger("bishop")
MOST_TRIES, MOST_PEOPLE, ENGINE = 5, 5, "1"  # Tries before it takes a password, people on one computer, and the engine for both checks.
ABLE = """u.status = 'active' AND f.password_at > now() - make_interval(days => %(days)s) AND c.tries < %(tries)s
          AND NOT EXISTS (SELECT 1 FROM user_roles x JOIN role_permissions p USING (role_id) WHERE x.user_id = u.id AND p.permission = 'manage-users')"""


def here(request: Request) -> bytes:
    return fingerprint(request.cookies.get(COMPUTER, ""))


def on(request: Request) -> None:
    if not request.app.state.settings.face_sign_in:
        raise Problem("forbidden", 404)


def able(request: Request) -> dict:
    return {"here": here(request), "days": request.app.state.settings.face_days, "tries": MOST_TRIES}


@router.get("/session/face")
async def is_ready(request: Request):
    """Whether this computer can offer it on the sign-in page. Says nothing about who."""
    if not request.app.state.settings.face_sign_in:
        return {"ready": False}
    async with request.app.state.pool.connection() as conn:
        return {"ready": bool(await one(conn, f"SELECT 1 FROM face_computers c JOIN face_sign_ins f USING (user_id) JOIN users u ON u.id = c.user_id WHERE c.token_hash = %(here)s AND {ABLE} LIMIT 1", able(request)))}


@router.post("/session/face")
async def sign_in_by_face(request: Request, response: Response):
    on(request)
    state, token = request.app.state, here(request)
    # The try is counted before the engine looks, so many at once can't slip past the limit.
    async with state.pool.connection() as conn:
        people = await many(conn, f"""UPDATE face_computers c SET tries = c.tries + 1 FROM face_sign_ins f, users u
                                      WHERE f.user_id = c.user_id AND u.id = c.user_id AND c.token_hash = %(here)s AND {ABLE} RETURNING u.id, u.username, f.photo""", able(request))
    if not people:
        raise Problem("faceNeedsPassword")
    ids, name = [p["id"] for p in people], people[0]["username"] if len(people) == 1 else ""  # On a shared computer, nobody knows whose try it was.

    async def give_back(who: list[int]):
        async with state.pool.connection() as conn:
            await conn.execute("UPDATE face_computers SET tries = tries - 1 WHERE token_hash = %s AND user_id = ANY(%s) AND tries > 0", [token, who])

    code, outcome, best = "faceNotRecognized", "rejected", None
    try:
        photo = await photo_from(request, state)
        if (await call(state, state.engines.check_spoof(photo, ENGINE))).live:
            for p in people:
                try:
                    known = state.locker.decrypt(bytes(p["photo"]))
                except InvalidToken:  # Locked with an earlier key. It has to be turned on again.
                    continue
                score = likeness(await call(state, state.engines.match_faces(known, photo, ENGINE)))
                if score > state.settings.face_match and (best is None or score > best[0]):
                    best = (score, p["id"])
        else:
            code = "notLive"
    except (CannotUse, Problem) as e:  # Nothing was learned about whose face it is, so it doesn't count.
        await give_back(ids)
        await refuse(request, name, "noFace" if e.code.startswith("noFace") else e.code, action="faceSignIn")
    except Exception as e:
        logger.error("Signing in by face didn't work: %s", type(e).__name__, exc_info=e)
        await give_back(ids)
        await refuse(request, name, "unavailable", "failed", "faceSignIn")
    if best is None:  # The log says when it wasn't a live person. Whoever is trying hears the same either way.
        await refuse(request, name, code, outcome, "faceSignIn", say="faceNotRecognized")
    await give_back([i for i in ids if i != best[1]])
    async with state.pool.connection() as conn:
        await conn.execute("UPDATE face_computers SET tries = 0 WHERE token_hash = %s AND user_id = %s", [token, best[1]])
        return await begin(conn, request, response, best[1], "faceSignIn")


async def photo_from(request: Request, state) -> bytes:
    _, sent = await files.read_form(request, 1)
    if not sent.get("photo"):
        raise Problem("invalidFile")
    return await files.image(sent["photo"][0], state.settings)


@router.get("/face")
async def show(request: Request, me: Me = Depends(signed_in)):
    """On how many computers it's on for this person, and whether this is one of them."""
    on(request)
    async with request.app.state.pool.connection() as conn:
        found = await one(conn, "SELECT count(*) AS computers, COALESCE(bool_or(token_hash = %s), false) AS here FROM face_computers WHERE user_id = %s", [here(request), me.id])
    return found | {"days": request.app.state.settings.face_days}


@router.post("/face")
async def turn_on(request: Request, response: Response, me: Me = Depends(signed_in)):
    """Takes the password again, so an unlocked computer isn't enough to put another face on someone's account."""
    on(request)
    state = request.app.state
    if me.view["face"] == "blocked":
        raise Problem("forbidden")
    texts, sent = await files.read_form(request, 1)
    if not sent.get("photo") or not isinstance(texts.get("password"), str):
        raise Problem("invalidFile")
    await prove(request, me.username, texts["password"][:1024])
    try:
        photo = await files.image(sent["photo"][0], state.settings)
        await call(state, state.engines.find_face(photo))
        if not (await call(state, state.engines.check_spoof(photo, ENGINE))).live:
            raise Problem("notLive")
    except CannotUse as e:
        raise Problem(e.code) from None
    except Problem:
        raise
    except Exception as e:
        logger.error("Turning on sign-in by face didn't work: %s", type(e).__name__, exc_info=e)
        raise Problem("unavailable") from None
    token = request.cookies.get(COMPUTER) or secrets.token_urlsafe(32)
    async with state.pool.connection() as conn:
        if request.cookies.get(COMPUTER) and not await one(conn, "SELECT 1 FROM face_computers WHERE token_hash = %s LIMIT 1", [fingerprint(token)]):
            token = secrets.token_urlsafe(32)  # A cookie Bishop doesn't know could have been planted by someone else.
        await conn.execute("INSERT INTO face_sign_ins (user_id, photo) VALUES (%s, %s) ON CONFLICT (user_id) DO UPDATE SET photo = EXCLUDED.photo, password_at = now(), created_at = now()", [me.id, state.locker.encrypt(photo)])
        await conn.execute("INSERT INTO face_computers (token_hash, user_id) VALUES (%s, %s) ON CONFLICT (token_hash, user_id) DO UPDATE SET tries = 0, added_at = now()", [fingerprint(token), me.id])
        await conn.execute("DELETE FROM face_computers WHERE token_hash = %s AND user_id NOT IN (SELECT user_id FROM face_computers WHERE token_hash = %s ORDER BY added_at DESC LIMIT %s)", [fingerprint(token), fingerprint(token), MOST_PEOPLE])
        await conn.execute("DELETE FROM face_sign_ins f WHERE NOT EXISTS (SELECT 1 FROM face_computers c WHERE c.user_id = f.user_id)")  # Whoever just lost their only computer.
        await log(conn, me, "faceOn", "account")
    response.set_cookie(COMPUTER, token, max_age=365 * 24 * 3600, path="/api", httponly=True, samesite="strict", secure=state.settings.cookie_secure)
    return {"face": "on"}


@router.delete("/face", status_code=204)
async def turn_off(request: Request, me: Me = Depends(signed_in)):
    """Everywhere at once. The photo is deleted. This works even when signing in by face has been switched off for everyone."""
    async with request.app.state.pool.connection() as conn:
        if await one(conn, "DELETE FROM face_sign_ins WHERE user_id = %s RETURNING user_id", [me.id]):
            await log(conn, me, "faceOff", "account")
