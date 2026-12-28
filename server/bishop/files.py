"""Uploads: read after the permission check, judged by their contents rather than their names, never kept."""
import base64
import io
import json

from fastapi import Request
from PIL import Image
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException

from .core import Problem
from .ports import CannotUse


async def read_form(request: Request, most: int) -> tuple[dict, dict[str, list[UploadFile]]]:
    """The text fields as JSON, and the files by field name."""
    try:
        form = await request.form(max_files=most, max_fields=4, max_part_size=64 * 1024)
        texts = {k: json.loads(v) for k, v in form.items() if isinstance(v, str)}
    except (HTTPException, ValueError):
        raise Problem("invalidFile") from None
    uploads: dict[str, list[UploadFile]] = {}
    for k, v in form.multi_items():
        if isinstance(v, UploadFile):
            uploads.setdefault(k, []).append(v)
    return texts, uploads


class TooLarge(CannotUse):
    CODES = {"tooLarge"}

    def __init__(self):
        super().__init__("tooLarge")


async def image(upload: UploadFile, settings) -> bytes:
    if (upload.size or 0) > settings.image_mb * 1024 * 1024:
        raise TooLarge
    data = await upload.read()
    width, height = size_of(data)
    if width * height > settings.image_megapixels * 1_000_000:
        raise TooLarge
    return data


def size_of(data: bytes) -> tuple[int, int]:
    """Reads the header only, so an image that unpacks to something enormous is refused before it's opened."""
    try:
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG"]) as im:
            return im.size
    except Image.DecompressionBombError:
        raise TooLarge from None
    except Exception:
        raise CannotUse("invalidFile") from None


async def recording(upload: UploadFile, settings) -> bytes:
    if (upload.size or 0) > settings.audio_mb * 1024 * 1024:
        raise TooLarge
    data = await upload.read()
    known = (data[:4] == b"RIFF" and data[8:12] == b"WAVE") or data[:3] == b"ID3" or data[:4] in (b"OggS", b"\x1aE\xdf\xa3") or (data[:1] == b"\xff" and data[1:2] and data[1] >= 0xE2)
    if not known:
        raise CannotUse("invalidFile")
    return data


def mime(data: bytes) -> str:
    return "image/jpeg" if data[:3] == b"\xff\xd8\xff" else "image/png"


def data_url(data: bytes) -> str:
    return f"data:{mime(data)};base64,{base64.b64encode(data).decode()}"
