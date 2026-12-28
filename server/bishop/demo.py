"""Made-up answers for trying the server without the company's systems. Refuses to load unless BISHOP_DEMO=yes."""
import asyncio
import hashlib
import hmac
import io
import os
from datetime import datetime, timezone

from PIL import Image, ImageFilter, ImageOps, ImageStat

from .ports import (Answer, CannotUse, Directory, DirectoryPerson, Engines, ExternalHit, Face, Liveness, Manipulation,
                    ModelSummary, ModelVersion, PersonRecord, Signed, Spoof, Voice)


def _only_in_demo():
    if os.environ.get("BISHOP_DEMO") != "yes":
        raise SystemExit("The demo sign-in and engines accept anyone and invent results. Set BISHOP_DEMO=yes only for trying Bishop out.")


class DemoDirectory(Directory):
    """Everyone's password is `bishop`, except that names starting with `unknown` don't exist."""

    def __init__(self):
        _only_in_demo()

    async def verify(self, username, password):
        return None if password != "bishop" or username.lower().startswith("unknown") else DirectoryPerson(department="Operations")


def _open(data: bytes) -> Image.Image:
    return Image.open(io.BytesIO(data)).convert("RGB")


def _png(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def _guess(*parts: bytes | str) -> float:
    """A number from 0 to 1 that is always the same for the same input."""
    return int.from_bytes(hashlib.sha256(b"".join(p if isinstance(p, bytes) else p.encode() for p in parts)).digest()[:4]) / 2**32


def _part(image: Image.Image, x: float, y: float, w: float, h: float) -> bytes:
    W, H = image.size
    return _png(image.crop((int(W * x), int(H * y), max(int(W * x) + 1, int(W * (x + w))), max(int(H * y) + 1, int(H * (y + h))))))


class DemoEngines(Engines):
    def __init__(self):
        _only_in_demo()
        self.people: dict[str, PersonRecord] = {}
        self.photos: dict[tuple[str, str], bytes] = {}
        self.next = 1
        self.models: dict[str, list[ModelVersion]] = {}
        self.model_files: dict[tuple[str, str, str], bytes] = {}

    async def _face(self, photo: bytes, code: str = "noFace") -> Image.Image:
        await asyncio.sleep(0.05)
        image = _open(photo)
        if max(ImageStat.Stat(image).stddev) < 4:  # A blank picture stands in for one without a face.
            raise CannotUse(code)
        return image

    async def match_faces(self, a, b, engine):
        await self._face(a, "noFaceA")
        await self._face(b, "noFaceB")
        return 0.98 if a == b else round(_guess(min(a, b), max(a, b), engine) * 0.95, 4)

    async def find_face(self, photo):
        return Face(_part(await self._face(photo), 0.25, 0.12, 0.5, 0.6), [(0.42, 0.36), (0.58, 0.36), (0.5, 0.45), (0.44, 0.55), (0.56, 0.55)])

    async def check_spoof(self, photo, engine):
        await self._face(photo)
        p = round(_guess(photo, "spoof" + engine), 4)
        if engine == "1" and p >= 0.4:  # Past the first step, this engine only looks for a mask.
            return Spoof(live=p >= 0.5, mask_probability=round(1 - p, 4))
        return Spoof(live=p >= 0.5, live_probability=p)

    async def check_manipulation(self, photo, engine):
        swap, made = round(_guess(photo, "swap"), 4), round(_guess(photo, "made"), 4)
        if engine == "2":
            return Manipulation(swap >= 0.5, {"genuine": round(1 - swap, 4), "altered": swap})
        return Manipulation(max(swap, made) >= 0.5, {"faceSwap": swap, "aiGenerated": made, "combined": max(swap, made)})

    async def check_liveness(self, photo, calibration, model, pipeline):
        await self._face(photo)
        p = round(_guess(photo, calibration + model + pipeline), 4)
        return Liveness(score=round(p * 0.96, 4), probability=p, quality=round(0.5 + _guess(photo) / 2, 4))

    async def check_voice(self, recording, sample_rate):
        p = round(_guess(recording, str(sample_rate)), 4)
        return Voice(score=p, probability=p)

    async def extract_signature(self, document):
        await self._face(document, "noSignature")
        return _part(_open(document), 0.45, 0.62, 0.5, 0.25)

    async def is_explicit(self, photo): return _guess(photo, "explicit") > 0.5
    async def crop_sensitive(self, photo): return _part(await self._face(photo, "noArea"), 0.2, 0.55, 0.6, 0.4)
    async def enhance(self, photo): return _png(ImageOps.autocontrast(_open(photo)).filter(ImageFilter.SHARPEN))

    async def ask(self, photos, questions):
        await self._face(photos[0])

        def answer(q):
            if "?" not in q.text:  # Stands in for a question the model can't answer.
                return Answer()
            if q.kind == "rating":
                return Answer(rating=round(_guess(*photos, q.text), 4))
            names = q.options or ["yes", "no"]
            parts = [_guess(*photos, q.text, n) + 0.01 for n in names]
            return Answer({n: round(x / sum(parts), 4) for n, x in zip(names, parts)})
        return [answer(q) for q in questions]

    async def sign_test(self, photo):
        at, key, secret = int(datetime.now(timezone.utc).timestamp()), "demo-key", "demo-secret-not-real"
        signature = hmac.new(secret.encode(), f"{key}.{at}.{hashlib.sha256(photo).hexdigest()}".encode(), "sha256").hexdigest()
        return Signed(signature, key, secret, str(at), str(at + 900))

    async def list_models(self, search, offset, limit):
        found = [n for n in reversed(self.models) if search.lower() in n.lower()]
        return [ModelSummary(n) for n in found[offset:offset + limit]], len(found)

    async def list_versions(self, model): return self.models.get(model)

    async def add_version(self, model, note, created_by, files):
        versions = self.models.setdefault(model, [])
        version = str(len(versions) + 1)
        for name, path in files.items():
            self.model_files[model, version, name] = path.read_bytes()
        versions.insert(0, ModelVersion(version, "new", f"{note} Added by {created_by}.".strip()))
        return version

    async def set_stage(self, model, version, stage, reason):
        for v in self.models[model]:
            v.stage = stage if v.version == version else "retired" if stage == "live" == v.stage else v.stage

    async def fetch_version(self, model, version, folder):
        for (m, v, name), data in self.model_files.items():
            if (m, v) == (model, version):
                (folder / name).write_bytes(data)

    async def search_external(self, photo, category):
        thumb = await self._face(photo)
        thumb.thumbnail((240, 300))
        # 99 is not a real region code, so these can't be anyone's number.
        return [ExternalHit(f"C-{i}", f"9999{int(_guess(photo, str(i)) * 1e12):012d}", s, _png(thumb)) for i, s in ((1, 0.91), (2, 0.78))]

    async def search_people(self, photo):
        await self._face(photo)
        hits = [(p, 0.97 if photo in [self.photos[p.ref, i] for i in p.photo_ids] else round(_guess(photo, p.ref) * 0.9, 4)) for p in self.people.values()]
        return sorted((h for h in hits if h[1] >= 0.4), key=lambda h: -h[1])[:10]

    async def list_people(self, search, offset, limit):
        found = [p for p in reversed(self.people.values()) if search.lower() in f"{p.ref} {p.description} {' '.join(p.tags)}".lower()]
        return found[offset:offset + limit], len(found)

    async def get_person(self, ref): return self.people.get(ref)

    async def add_person(self, ref, description, tags):
        while not ref or (ref in self.people and ref.startswith("P-")):
            ref, self.next = f"P-{self.next:05d}", self.next + 1
        self.people[ref] = PersonRecord(ref, description, tags, [], datetime.now(timezone.utc))
        return ref

    async def update_person(self, ref, description, tags):
        self.people[ref].description, self.people[ref].tags = description, tags

    async def delete_person(self, ref):
        for i in self.people.pop(ref).photo_ids:
            del self.photos[ref, i]

    async def add_photo(self, ref, photo):
        await self._face(photo)
        photo_id, self.next = str(self.next), self.next + 1
        self.photos[ref, photo_id] = photo
        self.people[ref].photo_ids.append(photo_id)

    async def get_photo(self, ref, photo_id): return self.photos.get((ref, photo_id))

    async def remove_photo(self, ref, photo_id):
        self.photos.pop((ref, photo_id), None)
        self.people[ref].photo_ids.remove(photo_id)
