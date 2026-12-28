"""The model registry. Files go up in small pieces, so a big one isn't lost to a slow line or the network's cut-off."""
import asyncio
import json
import os
import shutil
import time
import uuid
import zipfile
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from .checks import call, logger, record, why
from .core import Me, Problem, many, signed_in
from .ports import Stage, Unavailable
from .services import REGISTRY
from .streams import Emit, in_background, stream

router = APIRouter(prefix="/models")
PIECE, PAGE, FILES_MOST, ABANDONED_SECONDS = 5 * 1024 * 1024, 10, 20, 3600
REASON_LEAST = 10  # The registry refuses a shorter one.
TYPES = (".pt", ".pth", ".onnx", ".h5", ".keras", ".safetensors", ".bin", ".pkl", ".joblib", ".zip", ".tar", ".gz", ".tgz", ".json", ".txt", ".png", ".jpg", ".jpeg")
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120, pattern=r"^[^/\\?#%\x00-\x1f]+$")]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class NewFile(Body):
    name: Annotated[str, StringConstraints(min_length=1, max_length=200, pattern=r"^[^/\\\x00-\x1f]+$")]
    size: int = Field(gt=0)


class NewVersion(Body):
    model: Name
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    files: list[NewFile] = Field(min_length=1, max_length=FILES_MOST)


class Pick(Body):
    model: str
    version: str


class Move(Pick):
    stage: Stage
    reason: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""


async def member(request: Request) -> Me:
    me = await signed_in(request)
    me.may_use(REGISTRY)
    return me


async def ask(request: Request, work):
    try:
        return await call(request.app.state, work)
    except Exception as e:
        raise Problem(why(REGISTRY, e)) from None


async def find(request: Request, model: str, version: str):
    found = next((v for v in await ask(request, request.app.state.engines.list_versions(model)) or [] if v.version == version), None)
    if found is None:
        raise Problem("forbidden", 404)
    return found


@router.get("")
async def list_models(request: Request, search: str = "", page: int = 1, me: Me = Depends(member)):
    page = max(1, page)
    engines = request.app.state.engines
    items, total = await ask(request, engines.list_models(search.strip(), (page - 1) * PAGE, PAGE))

    async def shown(m):
        try:
            versions = await call(request.app.state, engines.list_versions(m.name)) or []
        except Exception as e:  # One model's trouble shouldn't hide the others.
            why(REGISTRY, e)
            return {"name": m.name, "description": m.description, "versions": None, "live": None}
        return {"name": m.name, "description": m.description, "versions": len(versions), "live": next((v.version for v in versions if v.stage == "live"), None)}
    return {"items": await asyncio.gather(*(shown(m) for m in items)), "total": total, "page": page, "pageSize": PAGE}


@router.get("/versions")
async def list_versions(model: str, request: Request, me: Me = Depends(member)):
    engines = request.app.state.engines
    versions = await ask(request, engines.list_versions(model))
    if versions is None:
        raise Problem("forbidden", 404)
    asked = {}
    if engines.live_needs_approval:  # The registry can't say who asked, so Bishop looks in its own log.
        async with request.app.state.pool.connection() as conn:
            rows = await many(conn, "SELECT DISTINCT ON (subject) subject, COALESCE(display_name, username) AS by, at FROM activity_log WHERE action = 'stageModel' AND subject = ANY(%s) ORDER BY subject, at DESC", [[f"{model}, {v.version}: requested" for v in versions if "live" in moves(engines, v)]])
        asked = {r["subject"]: {"by": r["by"], "at": r["at"]} for r in rows}
    return {"needsApproval": engines.live_needs_approval, "items": [{"version": v.version, "stage": v.stage, "note": v.note, "moves": moves(engines, v), "asked": asked.get(f"{model}, {v.version}: requested")} for v in versions]}


def moves(engines, v) -> list[Stage]:
    return [s for s in engines.moves[v.stage] if s != v.stage]


@router.put("/stage", status_code=204)
async def set_stage(body: Move, request: Request, me: Me = Depends(member)):
    engines, version = request.app.state.engines, await find(request, body.model, body.version)
    if version.stage == body.stage:
        return
    if body.stage not in moves(engines, version):
        raise Problem("forbidden")
    asking, reason = body.stage == "live" and engines.live_needs_approval, ""
    if asking:
        if len(body.reason) < REASON_LEAST:
            raise Problem("invalidText")
        # Every request reaches the registry from one account, so the approver only knows who is asking if Bishop says so.
        reason = f"{body.reason} (Asked by {me.display_name}, {me.username}, in Bishop)"
    await ask(request, engines.set_stage(body.model, body.version, body.stage, reason))
    result = "requested" if asking else body.stage
    await record(request.app.state, me, "stageModel", REGISTRY, "ok", time.monotonic(), subject=f"{body.model}, {body.version}: {result}")


# Uploads and downloads. Each one is a folder that every worker can see, removed when it's finished, cancelled or an hour old.

def clear_old(root: Path, owner: int) -> None:
    for folder in root.iterdir():
        try:
            mine = json.loads((folder / "upload.json").read_text())["owner"] == owner and folder.suffix in ("", ".ready")
            if mine or time.time() - folder.stat().st_mtime > ABANDONED_SECONDS:
                shutil.rmtree(folder)
        except (OSError, ValueError):
            continue  # Another worker is clearing it, or it was made a moment ago.


def new_folder(request: Request, me: Me, ending: str, needed: float, about: Body) -> Path:
    root = Path(request.app.state.settings.upload_dir)
    folder = root / f"{uuid.uuid4().hex}{ending}"
    try:
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        clear_old(root, me.id)  # One at a time for each person.
        if shutil.disk_usage(root).free < needed * 1.1:
            raise OSError("not enough disk space")
        folder.mkdir(mode=0o700)
        (folder / "upload.json").write_text(json.dumps({"owner": me.id, **about.model_dump()}))
    except OSError as e:
        logger.error("Model files can't be stored: %s", e)
        raise Problem("unavailable") from None
    return folder


def opened(request: Request, me: Me, upload: str, ending: str = "") -> tuple[Path, dict]:
    try:
        folder = Path(request.app.state.settings.upload_dir, uuid.UUID(upload).hex + ending)
        job = json.loads((folder / "upload.json").read_text())
    except (OSError, ValueError):
        raise Problem("forbidden", 404) from None
    if job["owner"] != me.id:
        raise Problem("forbidden", 404)
    return folder, job


@router.post("/uploads")
async def start_upload(body: NewVersion, request: Request, me: Me = Depends(member)):
    s, total, names = request.app.state.settings, sum(f.size for f in body.files), {f.name.lower() for f in body.files}
    if total > s.model_mb * 1024 * 1024:
        raise Problem("tooLarge")
    if len(names) < len(body.files) or not all(n.endswith(TYPES) for n in names):
        raise Problem("invalidFile")
    return {"id": (await asyncio.to_thread(new_folder, request, me, "", total, body)).name, "pieceBytes": PIECE}


@router.put("/uploads/{upload}/{file}/{piece}", status_code=204)
async def add_piece(upload: str, file: int, piece: int, request: Request, me: Me = Depends(member)):
    folder, job = opened(request, me, upload)
    if not 0 <= file < len(job["files"]):
        raise Problem("forbidden", 404)
    start, size, data = piece * PIECE, job["files"][file]["size"], await request.body()
    if start < 0 or start >= size or len(data) != min(PIECE, size - start):
        raise Problem("invalidFile")

    def write():
        path = folder / str(file)
        path.touch(mode=0o600)
        with path.open("r+b") as f:
            if f.seek(0, 2) < start:
                raise ValueError("a piece is missing before this one")
            f.seek(start)  # Sending a piece again simply writes it again.
            f.write(data)
        os.utime(folder)  # Still in use, however long it takes. See ABANDONED_SECONDS.
    try:
        await asyncio.to_thread(write)
    except ValueError:
        raise Problem("invalidFile") from None
    except OSError as e:
        logger.error("A piece of a model upload couldn't be written: %s", type(e).__name__)
        raise Problem("unavailable") from None


@router.delete("/uploads/{upload}", status_code=204)
async def cancel_upload(upload: str, request: Request, me: Me = Depends(member)):
    folder, job = opened(request, me, upload)
    await asyncio.to_thread(shutil.rmtree, folder, True)
    await record(request.app.state, me, "addModel", REGISTRY, "cancelled", time.monotonic(), subject=job["model"])


@router.post("/uploads/{upload}/finish")
async def finish_upload(upload: str, request: Request, me: Me = Depends(member)):
    folder, job = opened(request, me, upload)
    state, started = request.app.state, time.monotonic()
    if any(not (folder / str(i)).exists() or (folder / str(i)).stat().st_size != f["size"] for i, f in enumerate(job["files"])):
        raise Problem("invalidFile")
    try:
        ready = folder.rename(folder.with_suffix(".done"))  # Only one request can do this, so nothing is added twice.
    except OSError:
        raise Problem("forbidden", 404) from None

    async def work(emit: Emit):
        code, subject = "unavailable", job["model"]
        try:
            files = {f["name"]: ready / str(i) for i, f in enumerate(job["files"])}
            version = await call(state, state.engines.add_version(job["model"], job["note"], me.display_name, files), state.registry_slots, state.settings.registry_timeout)
            code, subject = "ok", f"{job['model']}, {version}"
            emit({"type": "done", "version": version})
        except Exception as e:
            code = why(REGISTRY, e)
            emit({"error": code})
        finally:
            await asyncio.to_thread(shutil.rmtree, ready, True)
            in_background(record(state, me, "addModel", REGISTRY, code, started, subject=subject))

    return stream(work, stop_when_left=False)  # Closing the page now doesn't undo it.


@router.post("/downloads")
async def prepare_download(body: Pick, request: Request, me: Me = Depends(member)):
    """Fetches the files first, however long that takes. The page then asks for the ZIP."""
    state = request.app.state
    await find(request, body.model, body.version)
    folder = await asyncio.to_thread(new_folder, request, me, ".fetching", 0, body)

    async def work(emit: Emit):
        try:
            (folder / "files").mkdir(mode=0o700)
            await call(state, state.engines.fetch_version(body.model, body.version, folder / "files"), state.registry_slots, state.settings.registry_timeout)
            if not contents(folder / "files"):
                raise Unavailable("The registry returned no files")
            os.utime(folder)
            folder.rename(folder.with_suffix(".ready"))
            emit({"type": "done", "id": folder.stem})
        except Exception as e:
            emit({"error": why(REGISTRY, e)})
        finally:
            shutil.rmtree(folder, True)  # Nothing is left here once it's ready.

    return stream(work)


def contents(folder: Path) -> list[Path]:
    return sorted(Path(at, name) for at, _, names in os.walk(folder) for name in names if not Path(at, name).is_symlink())


class Outbox:
    """What the ZIP writer has written and nobody has sent yet, so a big ZIP never has to exist as a whole."""

    def __init__(self):
        self.parts: list[bytes] = []

    def write(self, data) -> int:
        self.parts.append(bytes(data))
        return len(data)

    def flush(self): pass

    def take(self) -> bytes:
        data, self.parts = b"".join(self.parts), []
        return data


def zipped(folder: Path) -> Iterator[bytes]:
    out = Outbox()
    with zipfile.ZipFile(out, "w") as z:  # Stored as they are: model files hardly shrink.
        for path in contents(folder / "files"):
            with path.open("rb") as source, z.open(zipfile.ZipInfo(path.relative_to(folder / "files").as_posix()), "w", force_zip64=True) as target:
                while data := source.read(1024 * 1024):
                    target.write(data)
                    os.utime(folder)  # Still in use, however slow the line is. See ABANDONED_SECONDS.
                    yield out.take()
    yield out.take()


@router.get("/downloads/{download}")
async def download(download: str, request: Request, me: Me = Depends(member)):
    folder, job = opened(request, me, download, ".ready")
    try:
        folder = folder.rename(folder.with_suffix(".sending"))  # It can be fetched once.
    except OSError:
        raise Problem("forbidden", 404) from None
    await record(request.app.state, me, "downloadModel", REGISTRY, "ok", time.monotonic(), subject=f"{job['model']}, {job['version']}")

    async def body():
        pieces = zipped(folder)
        try:
            while piece := await asyncio.to_thread(next, pieces, b""):
                yield piece
        finally:
            shutil.rmtree(folder, True)
    return StreamingResponse(body(), media_type="application/zip", headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(job['model'] + ' ' + job['version'], safe='')}.zip"})
