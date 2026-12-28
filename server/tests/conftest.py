"""Runs against a real PostgreSQL. Point BISHOP_TEST_DATABASE_URL at an EMPTY database, as an owner who may create roles."""
import io
import json
import os
import random
import tempfile

import psycopg
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from PIL import Image
from psycopg.conninfo import make_conninfo

OWNER = os.environ["BISHOP_TEST_DATABASE_URL"]
APP = make_conninfo(OWNER, user="bishop_test_app", password="only-for-tests")
os.environ.update(BISHOP_DEMO="yes", BISHOP_FACE_SIGN_IN="yes", BISHOP_SECRET_KEY=Fernet.generate_key().decode(), BISHOP_COOKIE_SECURE="no", BISHOP_DIRECTORY="bishop.demo:DemoDirectory", BISHOP_ENGINES="bishop.demo:DemoEngines", BISHOP_UPLOAD_DIR=tempfile.mkdtemp(prefix="bishop-test-"))
from bishop import __main__ as setup  # noqa: E402
from bishop.app import app  # noqa: E402


@pytest.fixture(scope="session")
def owner():
    with psycopg.connect(OWNER, autocommit=True, options="-c search_path=bishop -c timezone=UTC") as conn:
        if conn.execute("SELECT 1 FROM pg_namespace WHERE nspname = 'bishop'").fetchone() and "test" not in conn.info.dbname:
            raise SystemExit("This database already holds a bishop schema and isn't named as a test. Use an empty one.")
        conn.execute("DROP SCHEMA IF EXISTS bishop CASCADE")
        try:
            conn.execute("CREATE ROLE bishop_test_app LOGIN PASSWORD 'only-for-tests'")
        except (psycopg.errors.DuplicateObject, psycopg.errors.UniqueViolation):
            pass  # Left by an earlier run, or made just now by another one.
        os.environ["BISHOP_DATABASE_URL"] = OWNER
        setup.migrate()
        setup.migrate()  # Running it twice must be harmless.
        setup.grant("bishop_test_app")
        yield conn


@pytest.fixture
def db(owner):
    owner.execute("TRUNCATE users, access_requests, sessions, activity_log, roles, doc_pages, switches RESTART IDENTITY CASCADE")
    owner.execute("UPDATE services SET enabled = true")
    os.environ["BISHOP_DATABASE_URL"] = OWNER
    for role in setup.FIRST_ROLES:
        with setup.connect() as conn:
            setup.write_role(conn, *role)
    setup.add_manager("rina.k", "Rina Kartikasari")
    for name, display, role in (("budi.s", "Budi Santoso", 2), ("sari.w", "Sari Wulandari", 3), ("tri.h", "Tri Hartono", 3)):
        uid = owner.execute("INSERT INTO users (username, display_name) VALUES (%s, %s) RETURNING id", [name, display]).fetchone()[0]
        owner.execute("INSERT INTO user_roles VALUES (%s, %s)", [uid, role])
    return owner


class Person:
    """One browser: its own cookies on the shared server."""

    def __init__(self, server: TestClient, username: str | None):
        self.http = TestClient(app, headers={"X-Bishop": "1"})
        self.http.portal = server.portal  # Share the running server.
        if username:
            assert self.sign_in(username).status_code == 200
            assert self.post("/session/terms").json()["termsAccepted"]

    def sign_in(self, username, password="bishop"):
        return self.post("/session", json={"username": username, "password": password})

    def __getattr__(self, method):
        return lambda path, **k: getattr(self.http, method)(f"/api{path}", **k)

    def lines(self, path, files, **fields):
        r = self.http.post(f"/api{path}", files=files, data={k: json.dumps(v) for k, v in fields.items()})
        return r.status_code, [json.loads(x) for x in r.text.split("\n") if x.strip()] if r.status_code == 200 else r.json()

    def run(self, service, a, b=None, **options):
        status, events = self.lines(f"/checks/{service}", [("a", ("a", a))] + ([("b", ("b", b))] if b else []), options=options)
        assert status == 200, events
        return events[-1]


@pytest.fixture
def join(db):
    os.environ["BISHOP_DATABASE_URL"] = APP
    with TestClient(app) as server:
        yield lambda username=None: Person(server, username)


def photo(seed=1, kind="PNG", blank=False) -> bytes:
    r = random.Random(seed)
    im = Image.new("RGB", (60, 80), (200, 200, 200))
    if not blank:
        im.putdata([(r.randrange(256),) * 3 for _ in range(4800)])
    out = io.BytesIO()
    im.save(out, kind)
    return out.getvalue()
