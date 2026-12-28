"""Signing in by face."""
import dataclasses
import json
import threading

import pytest
from conftest import photo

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
    return p.post("/face", files={"photo": ("a.jpg", face)}, data={"password": json.dumps(password)})


def look(p, face):
    return p.post("/session/face", files={"photo": ("a.jpg", face)})


def test_password_first_then_the_face(join, camera, db):
    p = join("sari.w")
    assert p.get("/session").json()["face"] == "off" and p.get("/session/face").json() == {"ready": False}
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"}
    r = turn_on(p, SARI)
    cookie = r.headers["set-cookie"].lower()
    assert r.json() == {"face": "on"} and "httponly" in cookie and "samesite=strict" in cookie and "path=/api" in cookie
    assert p.get("/face").json() == {"computers": 1, "here": True, "days": 14} and p.get("/session").json()["face"] == "on"
    kept = bytes(db.execute("SELECT photo FROM face_sign_ins").fetchone()[0])
    assert SARI not in kept and p.http.cookies["bishop_computer"].encode() not in db.execute("SELECT token_hash FROM face_computers").fetchone()[0]
    p.delete("/session")
    assert p.get("/session").status_code == 401 and p.get("/session/face").json() == {"ready": True}
    me = look(p, SARI)
    assert me.json()["username"] == "sari.w" and not me.json()["termsAccepted"]  # The terms are asked for as always.
    assert p.post("/session/terms").json()["termsAccepted"]
    assert db.execute("SELECT action, outcome FROM activity_log WHERE action LIKE 'face%' ORDER BY id").fetchall() == [("faceOn", "success"), ("faceSignIn", "success")]


def test_only_on_the_computer_where_it_was_turned_on(join, camera, db):
    p, other = join("sari.w"), join()
    turn_on(p, SARI)
    assert other.get("/session/face").json() == {"ready": False} and look(other, SARI).json() == {"code": "faceNeedsPassword"}
    planted = {"domain": "testserver.local", "path": "/api"}
    other.http.cookies.set("bishop_computer", "guess", **planted)
    assert look(other, SARI).json() == {"code": "faceNeedsPassword"} and camera.looks == 1
    other.sign_in("sari.w"), other.post("/session/terms")
    assert other.get("/face").json() == {"computers": 1, "here": False, "days": 14}
    turn_on(other, SARI)
    assert other.http.cookies.get("bishop_computer", **planted) != "guess" and other.get("/face").json() == {"computers": 2, "here": True, "days": 14}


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
    assert p.get("/session/face").json() == {"ready": False} and look(p, SARI).json() == {"code": "faceNeedsPassword"}
    p.sign_in("sari.w", "wrong")
    assert not p.get("/session/face").json()["ready"]
    p.sign_in("sari.w")
    assert p.get("/session/face").json()["ready"] and look(p, SARI).status_code == 200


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
    assert p.get("/face").json() == {"computers": 0, "here": False, "days": 14}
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
    assert p.get("/session/face").json() == {"ready": False} and look(p, SARI).json() == {"code": "faceNeedsPassword"}


def test_when_it_ends(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    db.execute("UPDATE face_sign_ins SET password_at = now() - interval '15 days'")
    assert p.get("/session/face").json() == {"ready": False} and look(p, SARI).json() == {"code": "faceNeedsPassword"}
    p.sign_in("sari.w"), p.delete("/session")
    assert look(p, SARI).status_code == 200 and p.post("/session/terms")
    sari = db.execute("SELECT id FROM users WHERE username = 'sari.w'").fetchone()[0]
    join("rina.k").put(f"/users/{sari}", json={"username": "sari.w", "displayName": "Sari", "status": "disabled", "roleIds": [], "extraServices": []})
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"} and db.execute("SELECT count(*) FROM face_sign_ins").fetchone()[0] == 0


def test_turning_it_off_deletes_the_photo(join, camera, db):
    p = join("sari.w")
    turn_on(p, SARI)
    assert p.delete("/face").status_code == 204 and p.delete("/face").status_code == 204
    assert db.execute("SELECT (SELECT count(*) FROM face_sign_ins), (SELECT count(*) FROM face_computers), (SELECT count(*) FROM activity_log WHERE action = 'faceOff')").fetchone() == (0, 0, 1)
    assert look(p, SARI).json() == {"code": "faceNeedsPassword"} and p.get("/session").json()["face"] == "off"


def test_switched_off_for_everyone(join, camera, db, monkeypatch):
    p = join("sari.w")
    turn_on(p, SARI)
    monkeypatch.setattr(app.state, "settings", dataclasses.replace(app.state.settings, face_sign_in=False))
    assert p.get("/session").json()["face"] is None and p.get("/session/face").json() == {"ready": False}
    assert look(p, SARI).status_code == turn_on(p, SARI).status_code == p.get("/face").status_code == 404
    assert p.delete("/face").status_code == 204 and db.execute("SELECT count(*) FROM face_sign_ins").fetchone()[0] == 0


def test_a_new_secret_key_takes_turning_it_on_again(join, camera, db, monkeypatch):
    from cryptography.fernet import Fernet
    p = join("sari.w")
    turn_on(p, SARI), p.delete("/session")
    monkeypatch.setattr(app.state, "locker", Fernet(Fernet.generate_key()))
    assert look(p, SARI).json() == {"code": "faceNotRecognized"}
