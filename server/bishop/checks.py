"""Running the services: one at a time, many at once, and every pair in a set."""
import asyncio
import json
import logging
import time
from itertools import combinations
from typing import Annotated, Literal

from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from . import files
from .core import Me, Problem, log, signed_in
from .ports import CannotUse, Question, Unavailable
from .services import BATCH, BROWSER, CATEGORY, ENGINE, REGISTRY
from .streams import Emit, in_background, stream

router = APIRouter()
logger = logging.getLogger("bishop")
MATCH, UNCLEAR = 0.7, 0.4  # Above 0.7 likely the same person, above 0.4 unclear.
SLOW_SECONDS, BATCH_MOST, PAIRS_MOST, SIDE_BY_SIDE = 8, 50, 20, 3


class Asked(BaseModel):
    kind: Literal["yesNo", "choice", "rating"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    options: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]] = Field([], max_length=10)

    @model_validator(mode="after")
    def fits(self):
        if len(set(self.options)) < len(self.options) or (len(self.options) < 2 if self.kind == "choice" else self.options):
            raise ValueError("a choice needs two or more different options, and nothing else has any")
        return self


class Options(BaseModel):
    engine: Literal["1", "2", "3"] = "1"
    category: Annotated[str, StringConstraints(strip_whitespace=True, max_length=64)] = ""
    sampleRate: Literal[8000, 16000] = 16000
    calibrations: list[str] = Field([], max_length=10)
    model: Literal["1", "2"] = "1"
    pipeline: Literal["1", "2"] = "1"
    questions: list[Asked] = Field([], max_length=10)


def options_from(texts: dict) -> Options:
    try:
        return Options.model_validate(texts.get("options", {}))
    except ValueError:
        raise Problem("invalidFile") from None


async def call(state, work, slots=None, seconds=None):
    """One engine call, waiting its turn and never forever."""
    try:
        async with slots or state.engine_slots, asyncio.timeout(seconds or state.settings.engine_timeout):
            return await work
    finally:
        work.close()  # Does nothing unless the person left before its turn came.


def why(service: str, error: Exception) -> str:
    if isinstance(error, CannotUse):
        return error.code
    logger.error("%s: engine problem: %s", service, type(error).__name__, exc_info=error)
    return "unavailable"


def outcome_of(code: str) -> str:
    return "success" if code == "ok" else "failed" if code == "unavailable" else "rejected"


def picture(data: bytes) -> dict:
    try:
        width, height = files.size_of(data)
    except CannotUse:
        raise Unavailable("The engine returned something that isn't a JPEG or PNG") from None
    return {"kind": "image", "url": files.data_url(data), "width": width, "height": height}


def seal(state, me: Me, service: str, ref: str, number: str) -> dict:
    """The page gets the last three digits and a locked copy. Only `reveal` can open it, for the same person, within an hour."""
    text = json.dumps([me.id, service, ref, number])
    return {"ending": number[-3:], "sealed": state.locker.encrypt(text.encode()).decode()}


async def compute(state, me: Me, service: str, a: bytes, b: bytes | None, o: Options) -> dict:
    e = state.engines
    match service:
        case "face-matching":
            score = likeness(await call(state, e.match_faces(a, b, o.engine)))
            verdict = "match" if score > MATCH else "inconclusive" if score > UNCLEAR else "noMatch"
            return {"kind": "verdict", "verdict": verdict, "score": score, "thresholds": {"match": MATCH, "unclear": UNCLEAR}, "parts": []}
        case "face-detection":
            face = await call(state, e.find_face(a))
            return {"kind": "face", "url": files.data_url(face.image), "points": [{"x": x, "y": y} for x, y in face.points]}
        case "spoof-detection":
            r = await call(state, e.check_spoof(a, o.engine))
            if (r.live_probability is None) == (r.mask_probability is None):
                raise Unavailable("The spoof check needs one number, for a live person or for a mask")
            parts = [{"key": "mask", "value": r.mask_probability}] if r.live_probability is None else [{"key": "live", "value": r.live_probability}, {"key": "copy", "value": round(1 - r.live_probability, 6)}]
            return {"kind": "verdict", "verdict": "real" if r.live else "spoof", "score": None, "parts": parts}
        case "deepfake-detection":
            r = await call(state, e.check_manipulation(a, o.engine))
            return {"kind": "verdict", "verdict": "manipulated" if r.manipulated else "authentic", "score": None, "parts": [{"key": k, "value": v} for k, v in r.parts.items()]}
        case "face-liveness":
            width, height = files.size_of(a)
            rows = []
            for calibration in o.calibrations:
                r = await call(state, e.check_liveness(a, calibration, o.model, o.pipeline))
                rows.append({"calibration": calibration, "score": r.score, "probability": r.probability, "quality": r.quality})
            return {"kind": "liveness", "rows": rows, "width": width, "height": height}
        case "voice-liveness":
            r = await call(state, e.check_voice(a, o.sampleRate))
            return {"kind": "score", "score": r.score, "probability": r.probability}
        case "nudity-detection":
            return {"kind": "verdict", "verdict": "explicit" if await call(state, e.is_explicit(a)) else "notExplicit", "score": None, "parts": []}
        case "signature-extraction":
            return picture(await call(state, e.extract_signature(a)))
        case "sensitive-crop":
            return picture(await call(state, e.crop_sensitive(a)))
        case "image-enhancer":
            return picture(await call(state, e.enhance(a)))
        case "decision-model":
            answers = await call(state, e.ask([x for x in (a, b) if x], [Question(q.kind, q.text, q.options) for q in o.questions]))
            if len(answers) != len(o.questions):
                raise Unavailable("The model didn't return one answer for each question")
            if any(x.chances if q.kind == "rating" else x.rating is not None for q, x in zip(o.questions, answers)):
                raise Unavailable("An answer doesn't fit its question")
            return {"kind": "answers", "items": [{"kind": q.kind, "question": q.text, "chances": [{"name": k, "value": v} for k, v in x.chances.items()], "rating": x.rating} for q, x in zip(o.questions, answers)]}
        case "signature-simulation":
            r = await call(state, e.sign_test(a))
            return {"kind": "signed", "signature": r.signature, "signKey": r.sign_key, "secret": r.secret, "timestamp": r.timestamp, "expires": r.expires}
        case "face-search-inhouse":
            hits = await call(state, e.search_people(a))
            return {"kind": "candidates", "items": [{"ref": p.ref, "description": p.description, "tags": p.tags, "score": likeness(score), "photo": photo_url(p.ref, p.photo_ids[0]) if p.photo_ids else None} for p, score in hits]}
        case "face-search-external":
            hits = await call(state, e.search_external(a, o.category))
            return {"kind": "candidates", "items": [{"ref": h.ref, "score": h.score, "photo": files.data_url(h.photo) if h.photo else None, "nationalId": seal(state, me, service, h.ref, h.national_id)} for h in hits]}
    raise NotImplementedError(service)


def likeness(score: float) -> float:
    """Below 0 means nothing alike, which happens often with two different people. Rounding can also take a score just past 1."""
    if not -1.001 <= score <= 1.001:
        raise Unavailable("The engine returned a score that isn't one")
    return min(1.0, max(0.0, score))


def photo_url(ref: str, photo_id: str) -> str:
    from urllib.parse import quote
    return f"/api/people/{quote(ref, safe='')}/photos/{quote(photo_id, safe='')}"


async def record(state, me: Me, action: str, service: str, code: str, started: float, *, outcome: str | None = None, subject: str | None = None) -> None:
    async with state.pool.connection() as conn:
        await log(conn, me, action, CATEGORY[service], service=service, subject=subject, outcome=outcome or outcome_of(code), code=code, seconds=time.monotonic() - started)


def engine_only(service: str) -> None:
    if service not in ENGINE or service == REGISTRY:
        raise Problem("forbidden", 404)


class LocalRun(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: Literal["ok", "invalidFile", "invalidText", "cancelled"]
    seconds: int = Field(ge=0, le=3600)


@router.post("/checks/{service}/local", status_code=204)
async def record_browser_tool(service: str, body: LocalRun, request: Request, me: Me = Depends(signed_in)):
    me.may_use(service)
    if service not in BROWSER:
        raise Problem("forbidden")
    await record(request.app.state, me, "run", service, body.code, time.monotonic() - body.seconds)


class Reveal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ref: str = Field(max_length=200)
    sealed: str = Field(max_length=4000)


@router.post("/checks/{service}/reveal")
async def reveal(service: str, body: Reveal, request: Request, me: Me = Depends(signed_in)):
    me.may_use(service)
    state = request.app.state
    try:
        owner, found_by, ref, number = json.loads(state.locker.decrypt(body.sealed.encode(), ttl=3600))
    except (InvalidToken, ValueError):
        raise Problem("forbidden") from None
    if owner != me.id or found_by != service:
        raise Problem("forbidden")
    await record(state, me, "revealId", service, "ok", time.monotonic(), subject=ref)  # Written down first, then shown.
    return {"nationalId": number}


@router.post("/checks/face-matching/pairs")
async def run_pairs(request: Request, me: Me = Depends(signed_in)):
    service, state = "face-matching", request.app.state
    me.may_use(service)
    texts, sent = await files.read_form(request, PAIRS_MOST)
    uploads = sent.get("files", [])
    o, started, total = options_from(texts), time.monotonic(), len(uploads) * (len(uploads) - 1) // 2
    if len(uploads) < 2:
        raise Problem("invalidFile")
    done, out, code = 0, {}, "cancelled"

    async def work(emit: Emit):
        nonlocal done, code

        def leave_out(i: int, reason: str):
            if i not in out:
                out[i] = reason
                emit({"a": i, "code": reason})

        async def faceless(i: int) -> bool:
            try:
                await call(state, state.engines.find_face(photos[i]))
                return False
            except CannotUse as e:
                leave_out(i, e.code)
                return True

        async def compare(pairs):
            nonlocal done
            for a, b in pairs:
                if a in out or b in out:
                    continue
                try:
                    score = likeness(await call(state, state.engines.match_faces(photos[a], photos[b], o.engine)))
                except CannotUse as e:
                    if e.code in ("noFaceA", "noFaceB"):
                        leave_out(a if e.code == "noFaceA" else b, "noFace")
                    elif not await faceless(a) and not await faceless(b):
                        raise  # Both have a face, so the engine itself is the problem.
                    continue
                if a not in out and b not in out:
                    done += 1
                    emit({"a": a, "b": b, "score": score})

        try:
            photos = {}
            for i, u in enumerate(uploads):
                try:
                    photos[i] = await files.image(u, state.settings)
                except CannotUse as e:
                    leave_out(i, e.code)
            pairs = iter(combinations(range(len(uploads)), 2))  # Shared, so each worker takes the next pair.
            async with asyncio.TaskGroup() as group:
                for _ in range(SIDE_BY_SIDE):
                    group.create_task(compare(pairs))
            code = "ok" if done == total else "partial" if done else next(iter(out.values()), "noFace")
        except* Exception as errors:
            code = why(service, errors.exceptions[0])
            emit({"error": code})
        finally:
            in_background(record(state, me, "pairs", service, code, started, subject=f"{done}/{total}", outcome="success" if code == "ok" else "partial" if done else None))

    return stream(work)


@router.post("/checks/{service}/batch")
async def run_batch(service: str, request: Request, me: Me = Depends(signed_in)):
    engine_only(service)
    me.may_use(service)
    if service not in BATCH:
        raise Problem("forbidden", 404)
    state = request.app.state
    texts, sent = await files.read_form(request, BATCH_MOST)
    uploads = sent.get("files", [])
    o, started, codes, waiting = options_from(texts), time.monotonic(), [], iter(enumerate(uploads))
    if not uploads:
        raise Problem("invalidFile")

    async def work(emit: Emit):
        async def worker():
            for index, upload in waiting:
                emit({"index": index, "status": "working"})
                try:
                    result = await compute(state, me, service, await files.image(upload, state.settings), None, o)
                    codes.append("ok")
                    emit({"index": index, "status": "done", "result": result})
                except Exception as e:
                    codes.append(why(service, e))
                    emit({"index": index, "status": "failed", "code": codes[-1]})

        try:
            await asyncio.gather(*(worker() for _ in range(SIDE_BY_SIDE)))
        finally:
            ok, total = codes.count("ok"), len(uploads)
            code = "cancelled" if len(codes) < total else "ok" if ok == total else "partial" if ok else codes[0]
            in_background(record(state, me, "batch", service, code, started, subject=f"{ok}/{total}", outcome="success" if code == "ok" else "partial" if ok else None))

    return stream(work)


@router.post("/checks/{service}")
async def run_one(service: str, request: Request, me: Me = Depends(signed_in)):
    engine_only(service)
    me.may_use(service)
    state = request.app.state
    texts, sent = await files.read_form(request, 2)
    o, started, uploads = options_from(texts), time.monotonic(), [sent.get(k, [None])[0] for k in ("a", "b")]
    if uploads[0] is None or (service == "face-matching" and uploads[1] is None) or (service == "face-search-external" and not o.category) or (service == "decision-model" and not o.questions):
        raise Problem("invalidFile")

    async def work(emit: Emit):
        code, recorded = "cancelled", False
        slow = asyncio.get_running_loop().call_later(SLOW_SECONDS, emit, {"type": "progress", "step": "slow"})
        emit({"type": "progress", "step": "analysing"})
        try:
            read = files.recording if service == "voice-liveness" else files.image
            a, b = [await read(u, state.settings) if u is not None else None for u in uploads]
            result = await compute(state, me, service, a, b, o)
            await record(state, me, "run", service, "ok", started)  # No record, no result.
            recorded = True
            emit({"type": "done", "result": result, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
        except Exception as e:
            code = why(service, e)
            emit({"type": "failed", "code": code})
        finally:
            slow.cancel()
            if not recorded:
                in_background(record(state, me, "run", service, code, started))

    return stream(work)


def locker(key: str) -> Fernet:
    try:
        return Fernet(key.encode())
    except ValueError:
        raise SystemExit("BISHOP_SECRET_KEY isn't valid. Make one with: python -m bishop new-key") from None
