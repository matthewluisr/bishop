"""Documentation pages that super administrators write. The guides that come with Bishop live in the pages themselves."""
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from pydantic import Field, StringConstraints, model_validator

from .admin import Body, manager
from .core import Me, Problem, log, many, one, signed_in
from .services import CATEGORY

router = APIRouter()
Written = StringConstraints(strip_whitespace=True, pattern=r"^[^\x00]*$")
Title = Annotated[str, Written, Field(max_length=120)]
Long = Annotated[str, Written, Field(max_length=20_000)]

PAGE = """SELECT p.id::text, p.service_id AS "serviceId", json_build_object('en', p.title_en, 'id', p.title_id) AS title, json_build_object('en', p.body_en, 'id', p.body_id) AS body,
                 p.version, p.updated_at AS "updatedAt", u.display_name AS "updatedBy" FROM doc_pages p LEFT JOIN users u ON u.id = p.updated_by"""


class Titles(Body):
    en: Title = ""
    id: Title = ""


class Bodies(Body):
    en: Long = ""
    id: Long = ""


class PageDraft(Body):
    serviceId: str | None = None
    title: Titles
    body: Bodies

    @model_validator(mode="after")
    def whole(self):
        """One language is enough, but a language that's there needs both a title and a text."""
        t, b = self.title, self.body
        if bool(t.en) != bool(b.en) or bool(t.id) != bool(b.id) or not (t.en or t.id):
            raise ValueError("Every language needs a title and a text")
        return self

    def values(self) -> list:
        if self.serviceId is not None and self.serviceId not in CATEGORY:
            raise Problem("forbidden", 422)
        return [self.serviceId, self.title.en, self.title.id, self.body.en, self.body.id]


class PageChange(PageDraft):
    version: int  # The one the person started from.


@router.get("/docs")
async def list_pages(request: Request, me: Me = Depends(signed_in)):
    """A page about a service goes out of sight with it, and comes back with it."""
    async with request.app.state.pool.connection() as conn:
        return await many(conn, f"{PAGE} WHERE p.service_id IS NULL OR p.service_id = ANY(%s) ORDER BY p.id", [me.available])


@router.post("/docs")
async def add_page(body: PageDraft, request: Request, me: Me = Depends(manager)):
    values = body.values()
    async with request.app.state.pool.connection() as conn:
        page = await one(conn, "INSERT INTO doc_pages (service_id, title_en, title_id, body_en, body_id, updated_by) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id", [*values, me.id])
        await log(conn, me, "addDoc", "admin", service=body.serviceId, subject=body.title.en or body.title.id)
        return await one(conn, f"{PAGE} WHERE p.id = %s", [page["id"]])


@router.put("/docs/{page_id}")
async def change_page(page_id: int, body: PageChange, request: Request, me: Me = Depends(manager)):
    values = body.values()
    async with request.app.state.pool.connection() as conn:
        if not await one(conn, """UPDATE doc_pages SET service_id = %s, title_en = %s, title_id = %s, body_en = %s, body_id = %s, updated_by = %s, updated_at = now(), version = version + 1
                                  WHERE id = %s AND version = %s RETURNING id""", [*values, me.id, page_id, body.version]):
            raise Problem("docChanged")  # Someone else saved or deleted it first. Nothing of theirs is overwritten.
        await log(conn, me, "updateDoc", "admin", service=body.serviceId, subject=body.title.en or body.title.id)
        return await one(conn, f"{PAGE} WHERE p.id = %s", [page_id])


@router.delete("/docs/{page_id}", status_code=204)
async def delete_page(page_id: int, request: Request, me: Me = Depends(manager)):
    async with request.app.state.pool.connection() as conn:
        page = await one(conn, "DELETE FROM doc_pages WHERE id = %s RETURNING service_id, title_en, title_id", [page_id])
        if page:
            await log(conn, me, "deleteDoc", "admin", service=page["service_id"], subject=page["title_en"] or page["title_id"])
