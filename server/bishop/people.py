"""The people the in-house face search can find."""
import time
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from . import files
from .checks import call, photo_url, record, why
from .core import Me, Problem, signed_in
from .streams import Emit, in_background, stream

router = APIRouter(prefix="/people")
SERVICE, PHOTOS_MOST, PAGE = "face-search-inhouse", 5, 12
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class Details(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: Annotated[str, StringConstraints(strip_whitespace=True, max_length=160)] = ""
    tags: list[Tag] = Field([], max_length=20)


class NewPerson(Details):
    ref: Annotated[str, StringConstraints(strip_whitespace=True, max_length=64, pattern=r"^[^/\\?#%]*$")] = ""


async def member(request: Request) -> Me:
    me = await signed_in(request)
    me.may_use(SERVICE)
    return me


async def ask(request: Request, work):
    try:
        return await call(request.app.state, work)
    except Exception as e:
        raise Problem(why(SERVICE, e)) from None


async def find(request: Request, ref: str):
    person = await ask(request, request.app.state.engines.get_person(ref))
    if person is None:
        raise Problem("forbidden", 404)
    return person


def view(p) -> dict:
    return {"ref": p.ref, "description": p.description, "tags": p.tags, "createdAt": p.created_at, "photos": [{"id": i, "url": photo_url(p.ref, i)} for i in p.photo_ids]}


def add_photos(request: Request, me: Me, uploads: list, action: str, ref: str | None, before=None, if_none=None):
    """Adds photos one by one. Carries on if the page is closed, so nobody is left half enrolled."""
    state, started = request.app.state, time.monotonic()

    async def work(emit: Emit):
        nonlocal ref
        codes: list[str] = []
        try:
            if before:
                ref = await call(state, before())
            for index, upload in enumerate(uploads):
                emit({"index": index, "status": "working"})
                try:
                    await call(state, state.engines.add_photo(ref, await files.image(upload, state.settings)))
                    codes.append("ok")
                    emit({"index": index, "status": "done"})
                except Exception as e:
                    codes.append(why(SERVICE, e))
                    emit({"index": index, "status": "failed", "code": codes[-1]})
            if "ok" not in codes and if_none:
                await call(state, if_none(ref))
        except Exception as e:
            codes = [why(SERVICE, e)]
            emit({"error": codes[0]})
        finally:
            ok = codes.count("ok")
            code = "ok" if codes and ok == len(codes) else "partial" if ok else next(iter(codes), "cancelled")
            in_background(record(state, me, action, SERVICE, code, started, subject=ref, outcome="partial" if code == "partial" else None))

    return stream(work, stop_when_left=False)


@router.get("")
async def list_people(request: Request, search: str = "", page: int = 1, me: Me = Depends(member)):
    engines, page = request.app.state.engines, max(1, page)
    items, total = await ask(request, engines.list_people(search.strip(), (page - 1) * PAGE, PAGE))
    if not items and total:  # The last person on the last page was just deleted.
        page = -(-total // PAGE)
        items, total = await ask(request, engines.list_people(search.strip(), (page - 1) * PAGE, PAGE))
    return {"items": [view(p) for p in items], "total": total, "page": page, "pageSize": PAGE}


@router.post("")
async def enrol(request: Request, me: Me = Depends(member)):
    texts, sent = await files.read_form(request, PHOTOS_MOST)
    uploads = sent.get("photos", [])
    try:
        person = NewPerson.model_validate(texts.get("person"))
    except ValueError:
        raise Problem("invalidFile") from None
    engines = request.app.state.engines
    if not uploads:
        raise Problem("invalidFile")
    if person.ref and await ask(request, engines.get_person(person.ref)):
        raise Problem("personExists")
    return add_photos(request, me, uploads, "enrolPerson", person.ref or None, before=lambda: engines.add_person(person.ref or None, person.description, person.tags), if_none=engines.delete_person)


@router.put("/{ref}", status_code=204)
async def update(ref: str, body: Details, request: Request, me: Me = Depends(member)):
    await find(request, ref)
    await ask(request, request.app.state.engines.update_person(ref, body.description, body.tags))
    await record(request.app.state, me, "updatePerson", SERVICE, "ok", time.monotonic(), subject=ref)


@router.delete("/{ref}", status_code=204)
async def delete(ref: str, request: Request, me: Me = Depends(member)):
    await find(request, ref)
    await ask(request, request.app.state.engines.delete_person(ref))
    await record(request.app.state, me, "deletePerson", SERVICE, "ok", time.monotonic(), subject=ref)


@router.post("/{ref}/photos")
async def more_photos(ref: str, request: Request, me: Me = Depends(member)):
    _, sent = await files.read_form(request, PHOTOS_MOST)
    uploads = sent.get("photos", [])
    person = await find(request, ref)
    if not uploads:
        raise Problem("invalidFile")
    if len(person.photo_ids) + len(uploads) > PHOTOS_MOST:
        raise Problem("tooLarge")
    return add_photos(request, me, uploads, "updatePerson", ref)


@router.get("/{ref}/photos/{photo_id}")
async def photo(ref: str, photo_id: str, request: Request, me: Me = Depends(member)):
    data = await ask(request, request.app.state.engines.get_photo(ref, photo_id))
    if data is None:
        raise Problem("forbidden", 404)
    return Response(data, media_type=files.mime(data))


@router.delete("/{ref}/photos/{photo_id}", status_code=204)
async def remove_photo(ref: str, photo_id: str, request: Request, me: Me = Depends(member)):
    person = await find(request, ref)
    if photo_id not in person.photo_ids or len(person.photo_ids) < 2:  # Nobody can be found without a photo.
        raise Problem("forbidden")
    await ask(request, request.app.state.engines.remove_photo(ref, photo_id))
    await record(request.app.state, me, "updatePerson", SERVICE, "ok", time.monotonic(), subject=ref)
