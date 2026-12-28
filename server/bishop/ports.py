"""The two things Bishop asks the company for: who someone is, and what an engine says.

Write one class for each, then name them in BISHOP_DIRECTORY and BISHOP_ENGINES. `demo.py` shows both filled in.
Images and recordings arrive as bytes that have already been checked for type and size.
"""
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Literal


class Unavailable(Exception):
    """The company service can't be reached or answered with something unexpected."""


class CannotUse(Exception):
    """The engine ran but couldn't use the file. `code` is one of the codes below."""

    CODES = {"noFace", "noFaceA", "noFaceB", "noFacePair", "noSignature", "noArea", "invalidFile"}

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code if code in self.CODES else "invalidFile"


@dataclass
class DirectoryPerson:
    department: str | None = None


class Directory:
    async def verify(self, username: str, password: str) -> DirectoryPerson | None:
        """Return the person if the password is right, None if the name or password is wrong. Never log the password."""
        raise NotImplementedError


@dataclass
class Face:
    image: bytes
    points: list[tuple[float, float]]  # eyes, nose, mouth, as fractions of the original photo's width and height


@dataclass
class Spoof:
    """Give the one number the engine has, never both."""
    live: bool  # The engine's own verdict. Never work it out from a number that belongs to another verdict.
    live_probability: float | None = None  # The chance of a live person. If the engine gives the chance of any copy, return 1 minus that.
    mask_probability: float | None = None  # The chance of a 3D mask, from an engine that has ruled out prints and screens and says nothing about how sure it was.


@dataclass
class Manipulation:
    manipulated: bool
    parts: dict[str, float] = field(default_factory=dict)  # faceSwap, aiGenerated, combined, genuine, altered


@dataclass
class Liveness:
    score: float
    probability: float
    quality: float


@dataclass
class Voice:
    score: float
    probability: float | None = None


@dataclass
class ExternalHit:
    ref: str
    national_id: str
    score: float
    photo: bytes | None = None


@dataclass
class PersonRecord:
    ref: str
    description: str
    tags: list[str]
    photo_ids: list[str]
    created_at: datetime | None = None


@dataclass
class Question:
    kind: Literal["yesNo", "choice", "rating"]
    text: str
    options: list[str] = field(default_factory=list)  # the answers to choose from, for a choice


@dataclass
class Answer:
    """The model's own numbers, from 0 to 1. Leave both empty if it says it can't answer."""
    chances: dict[str, float] = field(default_factory=dict)  # How likely each answer is: `yes` and `no`, or the options as they were sent.
    rating: float | None = None  # For a rating only.


@dataclass
class Signed:
    """A digital test signature, with each value written exactly as the receiving system expects it."""
    signature: str
    sign_key: str
    secret: str | None  # None if the secret opens anything real. The page then says it's kept on the server.
    timestamp: str
    expires: str


Stage = Literal["new", "testing", "live", "retired"]
STAGES: tuple[Stage, ...] = ("new", "testing", "live", "retired")


@dataclass
class ModelSummary:
    name: str
    description: str = ""


@dataclass
class ModelVersion:
    version: str
    stage: Stage
    note: str = ""


class Engines:
    """One method per service. Raise CannotUse for a bad file; any other error is shown as 'not available right now'."""

    # The registry's own rules. Replace them if it has any.
    live_needs_approval = False  # True if someone else has to approve in the registry before a version is put in use.
    moves: dict[Stage, tuple[Stage, ...]] = {stage: STAGES for stage in STAGES}  # Where a version can go from each stage.

    async def health(self) -> dict[str, bool]:
        """Optional. Which services can answer right now, by service name, such as {"face-matching": False}. Leave out any you can't tell.

        Bishop already notices when checks keep failing. This lets it warn people before the first one does. Asked at most once a minute,
        and only while people are using Bishop. It has 5 seconds, and must not run a real check.
        """
        return {}

    async def match_faces(self, a: bytes, b: bytes, engine: str) -> float:
        """How alike two faces are, up to 1. Engines that compare by angle go down to -1: return that as it is, and Bishop shows it as 0."""
        raise NotImplementedError
    async def find_face(self, photo: bytes) -> Face: raise NotImplementedError
    async def check_spoof(self, photo: bytes, engine: str) -> Spoof: raise NotImplementedError
    async def check_manipulation(self, photo: bytes, engine: str) -> Manipulation: raise NotImplementedError
    async def check_liveness(self, photo: bytes, calibration: str, model: str, pipeline: str) -> Liveness: raise NotImplementedError
    async def check_voice(self, recording: bytes, sample_rate: int) -> Voice: raise NotImplementedError
    async def extract_signature(self, document: bytes) -> bytes: raise NotImplementedError
    async def is_explicit(self, photo: bytes) -> bool: raise NotImplementedError
    async def crop_sensitive(self, photo: bytes) -> bytes: raise NotImplementedError
    async def enhance(self, photo: bytes) -> bytes: raise NotImplementedError
    async def ask(self, photos: list[bytes], questions: list[Question]) -> list[Answer]:
        """Put the questions to the decision model, about one photo or two. Return one answer for each, in the same order."""
        raise NotImplementedError
    async def sign_test(self, photo: bytes) -> Signed: raise NotImplementedError

    async def search_external(self, photo: bytes, category: str) -> list[ExternalHit]:
        """`category` is what the person typed."""
        raise NotImplementedError

    async def search_people(self, photo: bytes) -> list[tuple[PersonRecord, float]]: raise NotImplementedError
    async def list_people(self, search: str, offset: int, limit: int) -> tuple[list[PersonRecord], int]: raise NotImplementedError
    async def get_person(self, ref: str) -> PersonRecord | None: raise NotImplementedError
    async def add_person(self, ref: str | None, description: str, tags: list[str]) -> str:
        """Create the person and return their reference, making one up if none was given."""
        raise NotImplementedError
    async def update_person(self, ref: str, description: str, tags: list[str]) -> None: raise NotImplementedError
    async def delete_person(self, ref: str) -> None: raise NotImplementedError
    async def add_photo(self, ref: str, photo: bytes) -> None:
        """Return only once the photo can be searched. If enrolment is a background job, wait for it here."""
        raise NotImplementedError
    async def get_photo(self, ref: str, photo_id: str) -> bytes | None: raise NotImplementedError
    async def remove_photo(self, ref: str, photo_id: str) -> None: raise NotImplementedError

    # The model registry. Files can be gigabytes, so they are passed as paths, never held in memory.
    async def list_models(self, search: str, offset: int, limit: int) -> tuple[list[ModelSummary], int]: raise NotImplementedError
    async def list_versions(self, model: str) -> list[ModelVersion] | None:
        """Newest first, or None if there is no such model."""
        raise NotImplementedError
    async def add_version(self, model: str, note: str, created_by: str, files: dict[str, Path]) -> str:
        """Store the files as a new version, creating the model if needed, and return the version. Never open or load a model file."""
        raise NotImplementedError
    async def set_stage(self, model: str, version: str, stage: Stage, reason: str) -> None:
        """Move a version, or ask for the move if it needs approval. Then `reason` says why and who asked, and the approver has to see it.

        Once one is `live`, the version that was live before must be retired.
        """
        raise NotImplementedError
    async def fetch_version(self, model: str, version: str, folder: Path) -> None:
        """Save every file of the version in this empty folder. Bishop sends them on as one ZIP and clears up."""
        raise NotImplementedError
