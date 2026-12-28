"""Everything configurable, read from environment variables. Nothing secret has a default."""
import importlib
import json
import os
import tempfile
from dataclasses import dataclass, field


def _env(name: str, default: str | None = None) -> str:
    value = os.environ.get(f"BISHOP_{name}", default)
    if not value:
        raise SystemExit(f"Set BISHOP_{name}. See server/README.md.")
    return value


def _optional(name: str) -> str:
    return os.environ.get(f"BISHOP_{name}", "").strip()


def _load(path: str):
    module, _, name = path.partition(":")
    return getattr(importlib.import_module(module), name)()


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: _env("DATABASE_URL"), repr=False)
    time_zone: str = field(default_factory=lambda: _env("TIME_ZONE", "Asia/Jakarta"))


@dataclass(frozen=True)
class AssistantSettings:
    """The way to a language model with an OpenAI-compatible address, such as vLLM. Without one, there's no assistant."""
    assistant_url: str = field(default_factory=lambda: _optional("ASSISTANT_URL").rstrip("/"))  # Up to and including /v1.
    assistant_model: str = field(default_factory=lambda: _optional("ASSISTANT_MODEL"))  # Empty takes the first one the address offers.
    assistant_key: str = field(default_factory=lambda: _optional("ASSISTANT_KEY"), repr=False)
    assistant_options: dict = field(default_factory=lambda: json.loads(_optional("ASSISTANT_OPTIONS") or "{}"))  # Goes into every question, over what's in assistant.py.
    assistant_concurrency: int = field(default_factory=lambda: int(_env("ASSISTANT_CONCURRENCY", "8")))
    static_dir: str = field(default_factory=lambda: _env("STATIC_DIR", "../dist-server"))


@dataclass(frozen=True)
class ServerSettings(Settings, AssistantSettings):
    secret_key: str = field(default_factory=lambda: _env("SECRET_KEY"), repr=False)
    directory: str = field(default_factory=lambda: _env("DIRECTORY"))
    engines: str = field(default_factory=lambda: _env("ENGINES"))
    session_minutes: int = field(default_factory=lambda: int(_env("SESSION_MINUTES", "60")))
    cookie_secure: bool = field(default_factory=lambda: _env("COOKIE_SECURE", "yes") == "yes")
    engine_concurrency: int = field(default_factory=lambda: int(_env("ENGINE_CONCURRENCY", "4")))
    engine_timeout: int = field(default_factory=lambda: int(_env("ENGINE_TIMEOUT", "90")))
    upload_dir: str = field(default_factory=lambda: _env("UPLOAD_DIR", os.path.join(tempfile.gettempdir(), "bishop-uploads")))
    model_mb: int = field(default_factory=lambda: int(_env("MODEL_MB", "2048")))
    registry_timeout: int = field(default_factory=lambda: int(_env("REGISTRY_TIMEOUT", "600")))
    face_sign_in: bool = field(default_factory=lambda: _env("FACE_SIGN_IN", "no") == "yes")
    face_match: float = field(default_factory=lambda: float(_env("FACE_MATCH", "0.7")))
    face_days: int = field(default_factory=lambda: int(_env("FACE_DAYS", "14")))
    image_mb: int = 10
    audio_mb: int = 25
    image_megapixels: int = 50

    def load_directory(self):
        return _load(self.directory)

    def load_engines(self):
        return _load(self.engines)
