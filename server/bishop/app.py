"""Run with: uvicorn bishop.app:app"""
import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException

from . import accounts, admin, assistant, checks, docs, face, models, people, review, usage
from .core import Problem, one, open_pool
from .settings import ServerSettings
from .streams import settle

MB = 1024 * 1024
# The photo someone turns signing in by face on with, and at each sign-in a new one with the locked photos of up to five people. A locked photo is a third larger.
FACE = {"/api/face": 3 * MB, "/api/session/face": 24 * MB}
HEADERS = {
    "content-security-policy": "default-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "permissions-policy": "camera=(self), geolocation=(), microphone=(self)",
}


class Guard:
    """Refuses forged and oversized requests before anything is read, and adds the security headers."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        path, headers = scope["path"], dict(scope["headers"])
        api = path.startswith("/api/")

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                # A file that isn't there yet, such as halfway through an update, mustn't be remembered as missing.
                forever = path.startswith("/assets/") and message["status"] < 400
                extra = {**HEADERS, "cache-control": "no-store" if api else "max-age=31536000, immutable" if forever else "no-cache"}
                message["headers"] = [*message["headers"], *((k.encode(), v.encode()) for k, v in extra.items())]
            await send(message)

        async def refuse(code: str, status: int):
            await JSONResponse({"code": code}, status)(scope, receive, send_with_headers)

        # Another website can make a browser send our cookie, but not this header.
        if api and scope["method"] not in ("GET", "HEAD") and headers.get(b"x-bishop") != b"1":
            return await refuse("forbidden", 403)
        limit = 210 * MB if path.startswith(("/api/checks/", "/api/people")) else 6 * MB if path.startswith("/api/models/uploads/") else FACE.get(path, MB)
        length, seen = headers.get(b"content-length", b"0"), 0
        if not length.isdigit() or int(length) > limit:
            return await refuse("tooLarge", 413)

        async def counted():
            nonlocal seen
            message = await receive()
            seen += len(message.get("body", b""))
            return message if seen <= limit else {"type": "http.disconnect"}  # A body that never said how long it was.

        await self.app(scope, counted, send_with_headers)


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = ServerSettings()
    state = app.state
    state.settings, state.locker, state.directory, state.engines = s, checks.locker(s.secret_key), s.load_directory(), s.load_engines()
    state.engine_slots, state.registry_slots = asyncio.Semaphore(s.engine_concurrency), asyncio.Semaphore(2)
    state.health, state.assistant = usage.Health(), assistant.Assistant(s)
    state.sign_in_turns = [asyncio.Lock() for _ in range(256)]
    state.pool = open_pool(s.database_url)
    await state.pool.open(wait=True)
    if Path(s.static_dir, "index.html").exists():
        app.mount("/", StaticFiles(directory=s.static_dir, html=True))
    else:
        logging.getLogger("bishop").warning("No pages at %s. Run `npm run build:server` first.", s.static_dir)
    yield
    await settle()  # Let the last log entries land before the database closes.
    await state.assistant.close()
    await state.pool.close()


app = FastAPI(title="Bishop", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(Guard)


@app.exception_handler(Problem)
async def problem(_: Request, e: Problem):
    return JSONResponse({"code": e.code}, e.status)


@app.exception_handler(RequestValidationError)
async def malformed(_: Request, e: RequestValidationError):
    return JSONResponse({"code": "unavailable", "fields": [".".join(map(str, x["loc"])) for x in e.errors()]}, 422)


@app.exception_handler(HTTPException)
async def http_problem(_: Request, e: HTTPException):
    return JSONResponse({"code": "forbidden" if e.status_code < 500 else "unavailable"}, e.status_code)


api = APIRouter(prefix="/api")


@api.get("/health")
async def health(request: Request):
    async with request.app.state.pool.connection() as conn:
        await one(conn, "SELECT 1")
    return {"ok": True}


for part in (accounts, face, checks, people, models, docs, admin, review, usage, assistant):
    api.include_router(part.router)
app.include_router(api)
