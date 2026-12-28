"""Signing in by face."""
import dataclasses
import json
import os
import threading

import pytest
from conftest import OWNER, photo
from cryptography.fernet import Fernet, InvalidToken

from bishop import __main__ as setup
from bishop.app import app
from bishop.ports import CannotUse, Face, Spoof

SARI, TRI, STRANGER = photo(1), photo(2), photo(3)


@pytest.fixture
def camera(join, monkeypatch):
    """Engines that know who is who. `see.live` is what the spoof check says."""
    class See:
        live, down, looks = True, False, 0
    see = See()

    async def spoof(image, engine):
        see.looks += 1
        if see.down:
            raise RuntimeError("no answer")
        if image == photo(blank=True):
            raise CannotUse("noFace")
        return Spoof(live=see.live, live_probability=0.9 if see.live else 0.1)

    async def match(a, b, engine):
        return 0.95 if a == b else 0.31

    async def find(image):
        if image == photo(blank=True):
            raise CannotUse("noFace")
        return Face(image, [])
    for name, fake in (("check_spoof", spoof), ("match_faces", match), ("find_face", find)):
        monkeypatch.setattr(app.state.engines, name, fake)
    return see


def turn_on(p, face, password="bishop"):
    r = p.post("/face", files={"photo": ("a.jpg", face)}, data={"password": json.dumps(password)})
    if r.status_code == 200:
        kept_by(p)[r.json()["slot"]] = r.json()["sealed"].encode()
    return r


def kept_by(p) -> dict[str, bytes]:
    """The locked photos in this browser."""
    return p.__dict__.setdefault("locked", {})


def look(p, face, locked=None):
    sealed = kept_by(p) if locked is None else locked
    return p.post("/session/face", files=[("photo", ("a.jpg", face))] + [("sealed", (slot, data)) for slot, data in sealed.items()])


def ready(p):
    return bool(p.get("/session/face").json()["able"])


def test_password_first_then_the_face(join, camera, db):
    p = join("sari.w")
    assert p.get("/session").json()["face"] == "off" and not ready(p)
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"}
    r = turn_on(p, SARI)
    cookie = r.headers["set-cookie"].lower()
    assert set(r.json()) == {"slot", "sealed"} and "httponly" in cookie and "samesite=strict" in cookie and "path=/api" in cookie
    assert p.get("/face").json() == {"computers": 1, "slot": r.json()["slot"], "days": 14} and p.get("/session").json()["face"] == "on"
    assert p.http.cookies["bishop_computer"].encode() not in db.execute("SELECT token_hash FROM face_computers").fetchone()[0]
    p.delete("/session")
    assert p.get("/session").status_code == 401 and ready(p)
    me = look(p, SARI)
    assert me.json()["username"] == "sari.w" and not me.json()["termsAccepted"]  # The terms are asked for as always.
    assert p.post("/session/terms").json()["termsAccepted"]
    assert db.execute("SELECT action, outcome FROM activity_log WHERE action LIKE 'face%' ORDER BY id").fetchall() == [("faceOn", "success"), ("faceSignIn", "success")]


def test_only_on_the_computer_where_it_was_turned_on(join, camera, db):
    p, other = join("sari.w"), join()
    turn_on(p, SARI)
    assert not ready(other) and look(other, SARI).json() == {"code": "faceNeedsPassword"}
    planted = {"domain": "testserver.local", "path": "/api"}
    other.http.cookies.set("bishop_computer", "guess", **planted)
    assert look(other, SARI).json() == {"code": "faceNeedsPassword"} and camera.looks == 1
    other.sign_in("sari.w"), other.post("/session/terms")
    assert other.get("/face").json() == {"computers": 1, "slot": None, "days": 14}
    turn_on(other, SARI)
    assert other.http.cookies.get("bishop_computer", **planted) != "guess" and other.get("/face").json()["computers"] == 2 and other.get("/face").json()["slot"] in kept_by(other)


def test_someone_else_or_a_picture_is_turned_down(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    assert look(p, STRANGER).json() == {"code": "faceNotRecognized"}
    camera.live = False
    assert look(p, SARI).json() == {"code": "faceNotRecognized"}  # The same answer. The log knows better.
    assert db.execute("SELECT username, outcome, code FROM activity_log WHERE action = 'faceSignIn' ORDER BY id").fetchall() == [("sari.w", "rejected", "faceNotRecognized"), ("sari.w", "rejected", "notLive")]
    assert p.get("/session").status_code == 401


def test_five_tries_then_the_password(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    seen = camera.looks
    jobs = [threading.Thread(target=look, args=(p, STRANGER)) for _ in range(12)]
    [j.start() for j in jobs], [j.join() for j in jobs]
    assert camera.looks - seen == 5  # Also when they're all sent together.
    assert not ready(p) and look(p, SARI).json() == {"code": "faceNeedsPassword"}
    p.sign_in("sari.w", "wrong")
    assert not ready(p)
    p.sign_in("sari.w")
    assert ready(p) and look(p, SARI).status_code == 200


def test_what_says_nothing_about_the_face_costs_no_try(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    for _ in range(3):
        assert look(p, photo(blank=True)).json() == {"code": "noFace"}
        assert look(p, b"not a picture").json() == {"code": "invalidFile"}
        assert p.post("/session/face").json() == {"code": "invalidFile"}
        camera.down = True
        assert look(p, SARI).json() == {"code": "unavailable"}
        camera.down = False
    assert db.execute("SELECT tries FROM face_computers").fetchone()[0] == 0 and look(p, SARI).status_code == 200


def test_a_shared_computer(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    p.sign_in("tri.h"), p.post("/session/terms")
    assert p.get("/face").json() == {"computers": 0, "slot": None, "days": 14}
    turn_on(p, TRI), p.delete("/session")
    for face, name in ((SARI, "sari.w"), (TRI, "tri.h")):
        assert look(p, face).json()["username"] == name
        p.delete("/session")
    look(p, STRANGER), look(p, STRANGER), look(p, SARI)
    tries = dict(db.execute("SELECT u.username, tries FROM face_computers JOIN users u ON u.id = user_id").fetchall())
    assert tries == {"sari.w": 0, "tri.h": 2}  # One person getting in doesn't clear the tries on another's account.
    assert db.execute("SELECT DISTINCT username FROM activity_log WHERE code = 'faceNotRecognized'").fetchall() == [("",)]


def test_a_full_computer_drops_the_earliest_person_and_their_photo(join, camera, db, monkeypatch):
    monkeypatch.setattr("bishop.face.MOST_PEOPLE", 1)
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    p.sign_in("tri.h"), p.post("/session/terms"), turn_on(p, TRI)
    assert db.execute("SELECT u.username FROM face_sign_ins JOIN users u ON u.id = user_id").fetchall() == [("tri.h",)]


def test_it_takes_the_password_and_a_live_face_to_turn_on(join, camera, db):
    p = join("sari.w")
    assert turn_on(p, SARI, "wrong").json() == {"code": "badCredentials"} and turn_on(p, photo(blank=True)).json() == {"code": "noFace"}
    assert p.post("/face", files={"photo": ("a.jpg", SARI)}).json() == {"code": "invalidFile"} and p.post("/face", files={"photo": ("a.jpg", SARI)}, data={"password": "[1]"}).json() == {"code": "invalidFile"}
    camera.live = False
    assert turn_on(p, SARI).json() == {"code": "notLive"}
    assert db.execute("SELECT count(*) FROM face_sign_ins").fetchone()[0] == 0
    for _ in range(4):
        turn_on(p, SARI, "wrong")
    assert turn_on(p, SARI).json() == {"code": "tooManyAttempts"}  # Counted together with the sign-in page.
    assert join().post("/face").status_code == 401


def test_people_who_manage_users_need_their_password(join, camera, db):
    rina = join("rina.k")
    assert rina.get("/session").json()["face"] == "blocked" and turn_on(rina, SARI).json() == {"code": "forbidden"}
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    db.execute("INSERT INTO user_roles SELECT id, 1 FROM users WHERE username = 'sari.w'")  # Given the role later on.
    assert not ready(p) and look(p, SARI).json() == {"code": "faceNeedsPassword"}


def test_when_it_ends(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    db.execute("UPDATE face_sign_ins SET password_at = now() - interval '15 days'")
    assert not ready(p) and look(p, SARI).json() == {"code": "faceNeedsPassword"}
    p.sign_in("sari.w"), p.delete("/session")
    assert look(p, SARI).status_code == 200 and p.post("/session/terms")
    sari = db.execute("SELECT id FROM users WHERE username = 'sari.w'").fetchone()[0]
    join("rina.k").put(f"/users/{sari}", json={"username": "sari.w", "displayName": "Sari", "status": "disabled", "roleIds": [], "extraServices": []})
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"} and db.execute("SELECT count(*) FROM face_sign_ins").fetchone()[0] == 0


def test_turning_it_off_deletes_the_key(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI)
    assert p.delete("/face").status_code == 204 and p.delete("/face").status_code == 204
    assert db.execute("SELECT (SELECT count(*) FROM face_sign_ins), (SELECT count(*) FROM face_computers), (SELECT count(*) FROM activity_log WHERE action = 'faceOff')").fetchone() == (0, 0, 1)
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"} and p.get("/session").json()["face"] == "off"


def test_switched_off_for_everyone(join, camera, db, monkeypatch):
    p = join("sari.w")
    turn_on(p, SARI)
    monkeypatch.setattr(app.state, "settings", dataclasses.replace(app.state.settings, face_sign_in=False))
    assert p.get("/session").json()["face"] is None and not ready(p)
    assert look(p, SARI).status_code == turn_on(p, SARI).status_code == p.get("/face").status_code == 404
    assert p.delete("/face").status_code == 204 and db.execute("SELECT count(*) FROM face_sign_ins").fetchone()[0] == 0


def test_a_new_secret_key_takes_turning_it_on_again(join, camera, db, monkeypatch):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    monkeypatch.setattr(app.state, "locker", Fernet(Fernet.generate_key()))
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"}
    assert p.get("/session/face").json() == {"able": [], "kept": []}  # So the browser deletes the photo, and stops offering it.
    p.sign_in("sari.w")
    assert p.get("/session").json()["face"] == "off"


def test_the_database_holds_no_photo(join, camera, db):
    p = join("sari.w")
    sealed = turn_on(p, SARI).json()["sealed"].encode()
    row = db.execute("SELECT f::text || c::text FROM face_sign_ins f JOIN face_computers c USING (user_id)").fetchone()[0]
    key = bytes(db.execute("SELECT key FROM face_computers").fetchone()[0])
    assert SARI.hex() not in row and sealed.hex() not in row and SARI not in sealed
    with pytest.raises((InvalidToken, ValueError)):  # What's in the database doesn't open it by itself.
        Fernet(key).decrypt(sealed)
    assert Fernet(app.state.locker.decrypt(key)).decrypt(sealed) == SARI


def test_a_photo_that_was_changed_or_swapped_opens_nothing(join, camera, db):
    p = join("sari.w")
    slot = turn_on(p, SARI).json()["slot"]
    p.delete("/session"), p.sign_in("tri.h"), p.post("/session/terms")
    other = turn_on(p, TRI).json()["slot"]
    p.delete("/session")
    kept, seen = dict(kept_by(p)), camera.looks
    swapped = {slot: kept[other]}  # Tri's own locked photo in Sari's place.
    assert look(p, TRI, swapped).json() == {"code": "faceNeedsPassword"} and camera.looks == seen
    assert p.get("/session/face").json() == {"able": [other], "kept": [other]}
    for bad in ({}, {"unknown": kept[other]}, {other: TRI}):
        assert look(p, TRI, bad).json() == {"code": "faceNeedsPassword"}
    assert p.get("/session").status_code == 401 and camera.looks == seen


def test_a_new_photo_ends_the_one_before(join, camera, db):
    p = join("sari.w")
    turn_on(p, STRANGER)
    before = dict(kept_by(p))
    turn_on(p, SARI), p.delete("/session")
    assert look(p, STRANGER, before).json() == {"code": "faceNeedsPassword"} and look(p, SARI).status_code == 200


def test_leaving_a_photo_out_costs_that_person_no_try(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    p.sign_in("tri.h"), p.post("/session/terms")
    tri = turn_on(p, TRI).json()["slot"]
    look(p, STRANGER, {tri: kept_by(p)[tri]})
    assert dict(db.execute("SELECT u.username, tries FROM face_computers JOIN users u ON u.id = user_id").fetchall()) == {"sari.w": 0, "tri.h": 1}


def test_too_many_photos_at_once(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    assert look(p, SARI, kept_by(p) | {str(n): b"x" for n in range(9)}).json() == {"code": "invalidFile"}


def test_photos_from_before_are_deleted(join, camera, db):
    turn_on(join("sari.w"), SARI)
    db.execute("ALTER TABLE face_sign_ins ADD COLUMN photo bytea NOT NULL DEFAULT 'x'")  # As it was before 0.12.0.
    db.execute("ALTER TABLE face_computers DROP COLUMN slot, DROP COLUMN key")
    os.environ["BISHOP_DATABASE_URL"] = OWNER
    setup.migrate()
    assert db.execute("SELECT (SELECT count(*) FROM face_sign_ins), (SELECT count(*) FROM face_computers), (SELECT count(*) FROM users)").fetchone() == (0, 0, 4)
    p = join("sari.w")
    turn_on(p, SARI)
    setup.migrate()  # Once more, and what's there now stays.
    p.delete("/session")
    assert look(p, SARI).status_code == 200


def test_five_people_with_large_photos_on_one_computer(join, camera, db):
    p = join()
    for n in range(5):
        db.execute("INSERT INTO users (username, display_name) VALUES (%s, %s)", [f"person.{n}", f"Person {n}"])
        assert p.sign_in(f"person.{n}").status_code == 200 and p.post("/session/terms").status_code == 200
        face = photo(n + 10) + os.urandom(2_900_000)  # Close to the most the server takes, and far more than a camera gives.
        assert turn_on(p, face).status_code == 200
        p.delete("/session")
    assert len(kept_by(p)) == 5 and look(p, face).json()["username"] == "person.4"


def test_a_photo_that_is_far_too_large(join, camera):
    p = join("sari.w")
    r = turn_on(p, SARI + os.urandom(3 * 1024 * 1024))
    assert (r.status_code, r.json()) == (413, {"code": "tooLarge"})
    assert p.http.post("/api/session/face", content=b"", headers={"content-length": str(25 * 1024 * 1024)}).status_code == 413
