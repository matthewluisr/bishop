"""Sign-in, roles, requests, switches and the log."""
import asyncio
import re
import threading
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import psycopg
import pytest
from conftest import photo

from bishop import __main__ as setup
from bishop.app import app
from bishop.services import BROWSER, CATEGORY, ENGINE, REGISTRY

TODAY = datetime.now(ZoneInfo("Asia/Jakarta")).date()


def test_same_services_as_the_pages():
    source = Path(__file__, "../../../src/data/services.ts").resolve().read_text()
    rows = re.findall(r"^  s\('([\w-]+)', '(\w+)'(.*)$", source, re.M)
    assert {i: c for i, c, rest in rows if "], later)" not in rest} == CATEGORY
    assert {i for i, _, rest in rows if "], browser)" in rest} == set(BROWSER)


def test_sign_in_errors(join, db):
    p = join()
    wrong, unknown = p.sign_in("sari.w", "s3cret-typo"), p.sign_in("unknown.person")
    assert (wrong.status_code, wrong.json()) == (unknown.status_code, unknown.json()) == (401, {"code": "badCredentials"})
    assert p.sign_in("dodi.r").json() == {"code": "notSetUp"}
    db.execute("UPDATE users SET status = 'disabled' WHERE username = 'tri.h'")
    assert p.sign_in("tri.h").json() == {"code": "accountDisabled"}
    assert p.sign_in("tri.h", "wrong").json() == {"code": "badCredentials"}  # Says nothing more until the password is right.
    assert "s3cret-typo" not in str(db.execute("SELECT * FROM activity_log").fetchall())
    assert db.execute("SELECT count(*) FROM activity_log WHERE outcome = 'rejected'").fetchone()[0] == 5


def test_guessing_is_slowed_down(join, db):
    p = join()
    for _ in range(5):
        assert p.sign_in("sari.w", "x").status_code == 401
    assert p.sign_in("SARI.W").json() == {"code": "tooManyAttempts"}
    assert p.sign_in("budi.s").status_code == 200  # Other people are unaffected.


def test_guessing_all_at_once_is_slowed_down_too(join, monkeypatch):
    p, asked = join(), []

    async def verify(name, password):
        asked.append(name)
        await asyncio.sleep(0.05)
    monkeypatch.setattr(app.state.directory, "verify", verify)
    jobs = [threading.Thread(target=p.sign_in, args=("sari.w", f"guess-{i}")) for i in range(15)]
    [j.start() for j in jobs], [j.join() for j in jobs]
    assert len(asked) == 5  # The company directory never sees the rest, so it doesn't lock the account.


def test_session(join, db):
    p = join()
    r = p.sign_in("Sari.W")
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=strict" in cookie and "path=/api" in cookie
    token = p.http.cookies["bishop_session"]
    assert token.encode() not in db.execute("SELECT token_hash FROM sessions").fetchone()[0]
    assert r.json()["department"] == "Operations" and not r.json()["termsAccepted"]
    ends = datetime.fromisoformat(r.json()["sessionEndsAt"]) - datetime.now(timezone.utc)
    assert timedelta(minutes=59) < ends < timedelta(minutes=61)
    assert p.get("/people").json() == {"code": "forbidden"}  # Nothing works before the terms are accepted.
    p.post("/session/terms")
    db.execute("UPDATE sessions SET ends_at = now()")
    assert p.get("/session").json() == {"code": "signedOut"}
    assert not p.sign_in("sari.w").json()["termsAccepted"]  # Asked again at every sign-in.
    assert p.delete("/session").status_code == 204 and p.get("/session").status_code == 401


def test_requests_from_other_websites_are_refused(join):
    p = join("rina.k")
    p.http.headers.pop("X-Bishop")
    assert p.put("/services/face-matching", json={"on": False}).status_code == 403


ADMIN_ONLY = [("get", "/users", "manage-users"), ("get", "/departments", "manage-users"), ("get", "/roles", "manage-users"), ("get", "/requests", "review-requests"), ("get", "/activity", "view-activity"),
              ("post", "/users", "manage-users"), ("put", "/users/1", "manage-users"), ("post", "/roles", "manage-users"), ("put", "/roles/1", "manage-users"), ("delete", "/roles/1", "manage-users"), ("put", "/services/face-matching", "manage-users"), ("post", "/requests/1/decision", "review-requests"), ("post", "/requests/1/undo", "review-requests"),
              ("get", "/usage", "view-activity"), ("get", "/access-review", "manage-users"), ("post", "/access-review/remove", "manage-users"),
              ("post", "/docs", "manage-users"), ("put", "/docs/1", "manage-users"), ("delete", "/docs/1", "manage-users")]
BODY = {"/users": {"username": "x", "displayName": "X", "status": "active", "roleIds": [], "extraServices": []}, "/roles": {"name": "X", "services": [], "permissions": []}, "/services": {"on": False}, "/requests": {"approve": True},
        "/access-review": {"items": [{"userId": 3, "roleId": 3}]}, "/docs": {"title": {"en": "X"}, "body": {"en": "X"}, "version": 1}}


@pytest.mark.parametrize("method, path, permission", ADMIN_ONLY)
def test_every_admin_route_checks_permission(join, method, path, permission):
    body = {} if method in ("get", "delete") else {"json": BODY["/" + path.split("/")[1]]}
    assert join().__getattr__(method)(path, **body).status_code == 401
    assert getattr(join("sari.w"), method)(path, **body).json() == {"code": "forbidden"}
    reviewer = getattr(join("budi.s"), method)(path, **body)  # An Administrator reviews requests and reads the log, but can't manage users.
    assert (reviewer.status_code == 403) == (permission == "manage-users"), reviewer.text


@pytest.mark.parametrize("service", [s for s in ENGINE if s != REGISTRY])  # test_models.py covers the registry.
def test_every_service_checks_access(join, service):
    p = join("sari.w")
    assert p.lines(f"/checks/{service}", [("a", ("a", photo()))]) == (403, {"code": "forbidden"})
    assert p.lines(f"/checks/{service}/batch", [("files", ("a", photo()))]) == (403, {"code": "forbidden"})


def ask(p, service="face-matching", reason="Audit"):
    return p.post("/requests", json={"serviceId": service, "reason": reason})


def test_request_then_permanent_access(join, db):
    sari, budi = join("sari.w"), join("budi.s")
    assert ask(sari).status_code == 204 and ask(sari).status_code == 204  # Asking twice leaves one request.
    [q] = budi.get("/requests").json()
    assert (q["userName"], q["serviceId"], q["status"], q["expiresOn"]) == ("Sari Wulandari", "face-matching", "pending", None)
    assert budi.post(f"/requests/{q['id']}/decision", json={"approve": True}).status_code == 204
    me = sari.get("/session").json()  # Takes effect without signing in again.
    assert "face-matching" in me["services"] and me["extraServices"] == [{"serviceId": "face-matching", "expiresOn": None}]
    assert me["requests"][0]["decidedBy"] == "Budi Santoso"
    budi.post(f"/requests/{q['id']}/decision", json={"approve": False})
    assert sari.get("/session").json()["requests"][0]["status"] == "approved"  # The first decision stands.


def test_undo(join, db):
    sari, budi, rina = join("sari.w"), join("budi.s"), join("rina.k")
    ask(sari)
    [q] = budi.get("/requests").json()
    assert q["department"] is None or isinstance(q["department"], str)
    assert q["roleNames"] == sari.get("/session").json()["roleNames"]
    decide, undo = f"/requests/{q['id']}/decision", f"/requests/{q['id']}/undo"
    assert budi.post(undo).json() == {"code": "alreadyDecided"}  # Nothing to undo yet.
    budi.post(decide, json={"approve": True})
    assert rina.post(undo).status_code == 409 and sari.post(undo).status_code == 403  # Only whoever decided.
    assert budi.post(undo).status_code == 204
    me = sari.get("/session").json()
    assert "face-matching" not in me["services"] and me["extraServices"] == [] and me["requests"][0]["status"] == "pending"
    assert budi.get("/requests").json()[0]["decidedBy"] is None
    budi.post(decide, json={"approve": False, "note": "No"})
    assert budi.post(undo).status_code == 204
    budi.post(decide, json={"approve": True})
    db.execute("UPDATE user_services SET granted_at = now() + interval '1 second'")  # Changed by someone else since.
    assert budi.post(undo).status_code == 204 and "face-matching" in sari.get("/session").json()["services"]
    db.execute("DELETE FROM user_services")
    budi.post(decide, json={"approve": True})
    db.execute("UPDATE access_requests SET decided_at = now() - interval '11 minutes'")
    assert budi.post(undo).status_code == 409 and "face-matching" in sari.get("/session").json()["services"]


def test_access_that_ends(join, db):
    sari, budi = join("sari.w"), join("budi.s")
    ask(sari)
    q = budi.get("/requests").json()[0]["id"]
    assert budi.post(f"/requests/{q}/decision", json={"approve": True, "expiresOn": str(TODAY - timedelta(1))}).status_code == 422
    assert budi.post(f"/requests/{q}/decision", json={"approve": True, "expiresOn": str(TODAY)}).status_code == 204
    assert "face-matching" in sari.get("/session").json()["services"]  # Works through its last day, Jakarta time.
    db.execute("UPDATE user_services SET expires_on = %s", [TODAY - timedelta(1)])
    me = sari.get("/session").json()
    assert "face-matching" not in me["services"] and me["extraServices"] == []
    assert sari.lines("/checks/face-matching", [("a", ("a", photo())), ("b", ("b", photo()))])[0] == 403
    ask(sari)
    q = budi.get("/requests").json()[0]["id"]
    budi.post(f"/requests/{q}/decision", json={"approve": True})
    assert "face-matching" in sari.get("/session").json()["services"]  # Can be given again after it ended.


def test_decline_and_own_request(join, db):
    sari = join("sari.w")
    ask(sari)
    db.execute("INSERT INTO user_roles VALUES ((SELECT id FROM users WHERE username = 'sari.w'), 2)")
    q = sari.get("/requests").json()[0]["id"]
    assert sari.post(f"/requests/{q}/decision", json={"approve": True}).json() == {"code": "ownRequest"}
    join("rina.k").post(f"/requests/{q}/decision", json={"approve": False, "note": "Not needed", "expiresOn": str(TODAY)})
    r = sari.get("/session").json()["requests"][0]
    assert (r["status"], r["note"], r["expiresOn"]) == ("declined", "Not needed", None)
    assert sari.post("/requests", json={"serviceId": "image-cropper", "reason": "x"}).status_code == 422
    assert ask(join("tri.h"), reason="   ").status_code == 422


def test_switch(join):
    rina, budi = join("rina.k"), join("budi.s")
    assert rina.put("/services/voice-liveness", json={"on": False}).status_code == 204
    me = budi.get("/session").json()
    assert "voice-liveness" not in me["available"] and "voice-liveness" not in me["services"]
    assert budi.lines("/checks/voice-liveness", [("a", ("a", b"RIFF0000WAVE"))]) == (403, {"code": "serviceOff"})
    rina.put("/services/voice-liveness", json={"on": True})
    assert "voice-liveness" in budi.get("/session").json()["services"]


def draft(u, **change):
    return {k: u[k] for k in ("username", "displayName", "status", "roleIds", "extraServices")} | change


def test_users(join, db):
    rina = join("rina.k")
    new = {"username": " wati.l ", "displayName": "Wati 100% Lestari", "status": "active", "roleIds": ["3"], "extraServices": [{"serviceId": "voice-liveness", "expiresOn": "2099-01-31"}]}
    u = rina.post("/users", json=new).json()
    assert (u["username"], u["roleIds"], u["extraServices"], u["lastSignInAt"]) == ("wati.l", ["3"], new["extraServices"], None)
    assert "voice-liveness" in join("wati.l").get("/session").json()["services"]
    assert rina.post("/users", json={**new, "username": "WATI.L"}).json() == {"code": "usernameTaken"}
    assert rina.put(f"/users/{u['id']}", json=draft(u, username="sari.w")).json() == {"code": "usernameTaken"}
    assert rina.post("/users", json={**new, "username": "two words"}).status_code == 422
    assert rina.post("/users", json={**new, "username": "ok", "extraServices": [{"serviceId": "made-up"}]}).status_code == 422
    found = lambda **q: [x["username"] for x in rina.get("/users", params=q).json()["items"]]
    assert found(search="100%") == ["wati.l"] and found(search="_") == [] and found(search="WATI") == ["wati.l"]
    assert found(status="disabled") == [] and found(roleId=2) == ["budi.s"] and found()[0] == "budi.s" and found(descending=True)[0] == "wati.l"
    assert found(department="Operations") == ["rina.k", "wati.l"] and rina.get("/departments").json() == ["Operations"]
    db.execute("INSERT INTO users (username, display_name) SELECT 'p' || n, 'Zed ' || n FROM generate_series(1, 9) n")
    last = rina.get("/users", params={"page": 99}).json()
    assert (last["total"], last["page"], len(last["items"])) == (14, 2, 4)


def test_turning_someone_off_ends_their_session(join):
    rina, sari = join("rina.k"), join("sari.w")
    u = rina.get("/users", params={"search": "sari.w"}).json()["items"][0]
    assert rina.put(f"/users/{u['id']}", json=draft(u, status="disabled")).json()["status"] == "disabled"
    assert sari.get("/session").status_code == 401


def test_roles(join):
    rina = join("rina.k")
    r = rina.post("/roles", json={"name": "Voice desk", "description": "Calls", "services": ["voice-liveness"], "permissions": []}).json()
    assert r["services"] == ["voice-liveness"] and r["members"] == 0
    assert rina.post("/roles", json={"name": "voice DESK", "services": [], "permissions": []}).json() == {"code": "roleNameTaken"}
    assert rina.post("/roles", json={"name": "Bad", "services": ["image-cropper"], "permissions": []}).status_code == 422
    u = rina.get("/users", params={"search": "sari.w"}).json()["items"][0]
    rina.put(f"/users/{u['id']}", json=draft(u, roleIds=["3", r["id"]]))
    sari = join("sari.w")
    assert "voice-liveness" in sari.get("/session").json()["services"]
    assert rina.delete(f"/roles/{r['id']}").status_code == 204
    assert "voice-liveness" not in sari.get("/session").json()["services"]


def test_someone_can_always_manage_users(join, db):
    rina = join("rina.k")
    u = rina.get("/users", params={"search": "rina"}).json()["items"][0]
    refused = {"code": "lastAdmin"}
    assert rina.put(f"/users/{u['id']}", json=draft(u, status="disabled")).json() == refused
    assert rina.put(f"/users/{u['id']}", json=draft(u, roleIds=["2"])).json() == refused
    assert rina.put("/roles/1", json={"name": "Super administrator", "services": [], "permissions": []}).json() == refused
    assert rina.delete("/roles/1").json() == refused
    assert rina.get("/users").status_code == 200  # Every refused change was undone in full.
    # Two managers switching each other off at the same moment: exactly one succeeds.
    db.execute("INSERT INTO user_roles VALUES ((SELECT id FROM users WHERE username = 'budi.s'), 1)")
    budi = join("budi.s")
    b = rina.get("/users", params={"search": "budi"}).json()["items"][0]
    answers = []
    jobs = [threading.Thread(target=lambda p=p, x=x: answers.append(p.put(f"/users/{x['id']}", json=draft(x, status="disabled")).status_code)) for p, x in ((rina, b), (budi, u))]
    [j.start() for j in jobs], [j.join() for j in jobs]
    assert sorted(answers)[0] == 200 and sorted(answers)[1] in (401, 409)
    assert db.execute("SELECT count(*) FROM users WHERE username IN ('rina.k', 'budi.s') AND status = 'active'").fetchone()[0] == 1


def test_documentation(join, db):
    rina, sari = join("rina.k"), join("sari.w")
    draft = lambda title, body, service=None, **more: {"serviceId": service, "title": title, "body": body, **more}
    general = rina.post("/docs", json=draft({"en": " Welcome "}, {"en": "## Start\n\n<b>Hello</b>\n"})).json()
    about = rina.post("/docs", json=draft({"en": "Photos", "id": "Foto"}, {"en": "Use a recent one.", "id": "Gunakan yang terbaru."}, "image-cropper")).json()
    assert (general["title"], general["body"], general["version"], general["updatedBy"]) == ({"en": "Welcome", "id": ""}, {"en": "## Start\n\n<b>Hello</b>", "id": ""}, 1, "Rina Kartikasari")
    assert sari.get("/docs").json() == [general, about]

    # Half a language, nothing at all, too long, an unknown service, a character the database can't hold.
    for bad in (draft({"en": "X"}, {"id": "X"}), draft({"en": "X", "id": "X"}, {"en": "X"}), draft({"en": " "}, {"en": " "}), draft({"en": "X" * 121}, {"en": "X"}), draft({"en": "X"}, {"en": "X" * 20_001}),
                draft({"en": "X"}, {"en": "X"}, "face"), draft({"en": "X"}, {"en": "a\0b"}), draft({"en": "X", "fr": "X"}, {"en": "X"})):
        assert rina.post("/docs", json=bad).status_code == 422
    assert len(sari.get("/docs").json()) == 2

    # Two people start from the same version. The second is told, and nothing is lost.
    path, change = f"/docs/{general['id']}", draft({"en": "Welcome"}, {"en": "Hello"}, "face-matching", version=1)
    first = rina.put(path, json=change).json()
    assert (first["version"], first["serviceId"], first["body"]["en"]) == (2, "face-matching", "Hello")
    second = rina.put(path, json={**change, "body": {"en": "Other"}})
    assert (second.status_code, second.json()) == (409, {"code": "docChanged"}) and sari.get("/docs").json()[0]["body"]["en"] == "Hello"

    # A page goes with its service while that's off.
    rina.put("/services/face-matching", json={"on": False})
    assert [x["id"] for x in sari.get("/docs").json()] == [about["id"]]
    rina.put("/services/face-matching", json={"on": True})

    assert rina.delete(path).status_code == rina.delete(path).status_code == 204  # A second click changes nothing.
    assert rina.put(path, json=change).json() == {"code": "docChanged"}
    db.execute("DELETE FROM users WHERE username = 'rina.k'")
    assert [(x["id"], x["updatedBy"]) for x in sari.get("/docs").json()] == [(about["id"], None)]  # A page outlives its writer.
    assert db.execute("SELECT action, service_id, subject FROM activity_log WHERE action LIKE '%%Doc' ORDER BY id").fetchall() == [
        ("addDoc", None, "Welcome"), ("addDoc", "image-cropper", "Photos"), ("updateDoc", "face-matching", "Welcome"), ("deleteDoc", "face-matching", "Welcome")]


def test_activity(join, db):
    rina = join("rina.k")
    rina.put("/services/voice-liveness", json={"on": False})
    top = rina.get("/activity").json()["items"][0]
    assert (top["action"], top["area"], top["serviceId"], top["username"], top["roles"], top["outcome"]) == ("switchOff", "admin", "voice-liveness", "rina.k", ["Super administrator"], "success")
    # 18:30 UTC on 1 March is already 2 March in Jakarta.
    db.execute("INSERT INTO activity_log (at, username, area, action, outcome, code) VALUES ('2026-03-01 18:30+00', 'x', 'account', 'signIn', 'failed', 'unavailable')")
    n = lambda **q: rina.get("/activity", params=q).json()["total"]
    assert n(**{"from": "2026-03-02", "to": "2026-03-02"}) == 1 and n(**{"from": "2026-03-01", "to": "2026-03-01"}) == 0
    assert n(outcome="failed") == 1 and n(area="admin") == 1 and n(search="RINA") == 3 and n(search="nobody") == 0
    assert rina.get("/activity", params={"from": "soon"}).status_code == 422


def test_going_through_the_whole_log_while_it_grows(join, db):
    rina = join("rina.k")
    row = "INSERT INTO activity_log (at, username, area, action, outcome, code) SELECT now() - n / 2 * interval '1 minute', 'x', 'face', 'run', 'success', 'ok' FROM generate_series(%s::int, %s::int) n"
    db.execute(row, [1, 25])  # Two at a time share a moment.
    everything = [x["id"] for x in rina.get("/activity", params={"area": "face", "pageSize": 100}).json()["items"]]
    seen, after = [], {}
    for _ in range(5):
        r = rina.get("/activity", params={"area": "face", "pageSize": 10, **after}).json()
        seen += [x["id"] for x in r["items"]]
        if len(r["items"]) >= r["total"]:
            break
        after = {"after": seen[-1]}
        db.execute(row, [0, 0])  # Someone does something in the meantime.
    assert seen == everything and len(set(seen)) == 25
    assert rina.get("/activity", params={"after": "x"}).status_code == 422 and rina.get("/activity", params={"after": 10**9}).json()["total"] == 0


def test_the_server_account_cannot_rewrite_the_log(join, db):
    from conftest import APP
    join("rina.k")
    for sql in ("DELETE FROM bishop.activity_log", "UPDATE bishop.activity_log SET username = 'x'", "DROP TABLE bishop.activity_log"):
        with psycopg.connect(APP) as conn, pytest.raises(psycopg.errors.InsufficientPrivilege):
            conn.execute(sql)
    with pytest.raises(psycopg.errors.RaiseException):  # Even the owner is stopped from doing it by accident.
        db.execute("DELETE FROM activity_log")


def test_import(db, tmp_path, capsys):
    import json
    import os
    from conftest import OWNER
    os.environ["BISHOP_DATABASE_URL"] = OWNER
    f = tmp_path / "old.json"
    data = {"roles": [{"name": "Voice", "services": ["voice-liveness"]}, {"name": "User"}], "switchedOff": ["image-enhancer"],
            "users": [{"username": "old.one", "displayName": "Old One", "createdAt": "2024-05-01T00:00:00+07:00", "roles": ["voice", "User"]}, {"username": "Sari.W", "displayName": "Sari W", "roles": ["Voice"]}]}
    f.write_text(json.dumps(data))
    setup.import_users(str(f)), setup.import_users(str(f))
    assert db.execute("SELECT count(*) FROM users").fetchone()[0] == 5
    assert db.execute("SELECT array_agg(r.name ORDER BY r.name) FROM user_roles JOIN roles r ON r.id = role_id JOIN users u ON u.id = user_id WHERE username = 'sari.w'").fetchone()[0] == ["User", "Voice"]
    assert db.execute("SELECT array_agg(id) FROM services WHERE NOT enabled").fetchone()[0] == ["image-enhancer"]
    data["users"].append({"username": "late", "roles": ["Missing"]})
    f.write_text(json.dumps(data))
    with pytest.raises(SystemExit, match="Missing"):
        setup.import_users(str(f))
    assert db.execute("SELECT count(*) FROM users WHERE username = 'late'").fetchone()[0] == 0


def test_own_last_checks(join, db):
    sari, budi = join("sari.w"), join("budi.s")
    assert sari.get("/session/recent").json() == []
    assert join().get("/session/recent").status_code == 401
    row = "INSERT INTO activity_log (at, username, area, action, service_id, subject, outcome, code, seconds) VALUES (now() + %s * interval '1 second', %s, 'face', %s, %s, %s, %s, 'ok', 1)"
    for n, who, action, service, subject, outcome in [
        (-900000, "sari.w", "run", "face-matching", None, "success"),  # Before this account existed: someone else once had the name.
        (1, "Sari.W", "run", "face-matching", None, "success"), (2, "sari.w", "batch", "spoof-detection", "9/10", "partial"), (3, "budi.s", "run", "face-detection", None, "success"),
        (4, "sari.w", "enroll", "face-search-inhouse", "P-1", "success"), (5, "sari.w", "run", "a-service-that-is-gone", None, "success"), (6, "sari.w", "pairs", "face-matching", "66/66", "success"),
    ]:
        db.execute(row, [n, who, action, service, subject, outcome])
    mine = sari.get("/session/recent").json()
    assert [(x["serviceId"], x["action"], x["subject"], x["outcome"]) for x in mine] == [("face-matching", "pairs", "66/66", "success"), ("spoof-detection", "batch", "9/10", "partial"), ("face-matching", "run", None, "success")]
    assert set(mine[0]) == {"id", "at", "action", "serviceId", "subject", "outcome"}
    assert [x["serviceId"] for x in budi.get("/session/recent").json()] == ["face-detection"]
    for n in range(10, 20):
        db.execute(row, [n, "sari.w", "run", "face-detection", None, "success"])
    assert len(sari.get("/session/recent").json()) == 5


def test_own_checks_stay_after_a_new_username(join, db):
    rina, sari = join("rina.k"), join("sari.w")
    uid = db.execute("SELECT id FROM users WHERE username = 'sari.w'").fetchone()[0]
    db.execute("INSERT INTO user_services (user_id, service_id) VALUES (%s, 'face-detection')", [uid])
    assert sari.run("face-detection", photo(1))
    before = sari.get("/session/recent").json()
    assert len(before) == 1 and sari.get("/session/most-used").json() == ["face-detection"]
    u = next(x for x in rina.get("/users", params={"search": "sari"}).json()["items"] if x["username"] == "sari.w")
    assert rina.put(f"/users/{u['id']}", json={"username": "sari.wulandari", "displayName": u["displayName"], "status": "active", "roleIds": u["roleIds"], "extraServices": u["extraServices"]}).status_code < 300
    assert sari.get("/session").json()["username"] == "sari.wulandari"
    assert sari.get("/session/recent").json() == before and sari.get("/session/most-used").json() == ["face-detection"]
    # Whoever gets the old name next doesn't get what was done under it.
    db.execute("INSERT INTO users (username, display_name, created_at) VALUES ('sari.w', 'Someone Else', now() - interval '1 day')")
    other = join()
    assert other.sign_in("sari.w").status_code == 200 and other.post("/session/terms").status_code == 200
    assert other.get("/session/recent").json() == [] and other.get("/session/most-used").json() == []


def test_most_used(join, db):
    rina, sari = join("rina.k"), join("sari.w")
    assert sari.get("/session/most-used").json() == []
    assert join().get("/session/most-used").status_code == 401
    db.execute("UPDATE users SET created_at = now() - interval '200 days' WHERE username = 'sari.w'")
    uid = db.execute("SELECT id FROM users WHERE username = 'sari.w'").fetchone()[0]
    for service in ("face-matching", "face-detection", "spoof-detection", "voice-liveness", "image-enhancer"):
        db.execute("INSERT INTO user_services (user_id, service_id) VALUES (%s, %s)", [uid, service])
    row = "INSERT INTO activity_log (at, username, area, action, service_id, outcome, code, seconds) VALUES (now() - %s * interval '1 day', %s, 'face', %s, %s, 'success', 'ok', 1)"
    for days, who, action, service, times in [
        (120, "sari.w", "run", "voice-liveness", 9),  # Long ago.
        (3, "sari.w", "run", "face-matching", 2), (2, "Sari.W", "pairs", "face-matching", 1), (1, "sari.w", "batch", "spoof-detection", 2), (5, "sari.w", "run", "face-detection", 2),
        (1, "sari.w", "run", "signature-extraction", 5),  # Can't open it (any more).
        (1, "sari.w", "requestAccess", "image-enhancer", 5), (1, "budi.s", "run", "image-enhancer", 5),  # Asking isn't using, and neither is what someone else does.
    ]:
        for _ in range(times):
            db.execute(row, [days, who, action, service])
    assert sari.get("/session/most-used").json() == ["face-matching", "spoof-detection", "face-detection"]  # As often as each other: the latest first.
    for service in ("image-cropper", "encoding-converter", "voice-liveness"):
        db.execute(row, [0, "sari.w", "run", service])
    assert len(sari.get("/session/most-used").json()) == 4
    assert rina.put("/services/face-matching", json={"on": False}).status_code < 300
    assert "face-matching" not in sari.get("/session/most-used").json()


SECOND = "INSERT INTO activity_log (at, username, user_id, area, action, service_id, subject, outcome, code, seconds) VALUES (now() - %s * interval '1 minute', %s, %s, 'face', %s, %s, %s, %s, %s, %s)"


def add(db, minutes, who, service="face-matching", action="run", outcome="success", code="ok", seconds=2, user=None, subject=None):
    db.execute(SECOND, [minutes, who, user, action, service, subject, outcome, code, seconds])


def test_usage(join, db):
    budi, day = join("budi.s"), 24 * 60
    db.execute("UPDATE users SET created_at = now() - interval '300 days', department = CASE username WHEN 'sari.w' THEN 'Branches' WHEN 'budi.s' THEN 'Risk' END")
    sari = db.execute("SELECT id FROM users WHERE username = 'sari.w'").fetchone()[0]
    for minutes in (10, 20, 2 * day):
        add(db, minutes, "Sari.W")  # From before the person's number was kept.
    add(db, 30, "sari.old", user=sari, seconds=9)  # The same person, under an earlier username.
    add(db, 40, "budi.s", outcome="failed", code="unavailable", seconds=90)
    add(db, 50, "budi.s", outcome="rejected", code="noFaceB")
    add(db, 55, "budi.s", outcome="rejected", code="cancelled")
    add(db, 60, "tri.h", "spoof-detection", "batch", "partial", "partial", 40, subject="3/4")
    add(db, 70, "sari.w", "image-cropper", seconds=0)
    add(db, 40 * day, "sari.w")
    add(db, 45, "sari.w", "a-service-that-is-gone")
    add(db, 45, "sari.w", "face-matching", "revealId")
    u = budi.get("/usage").json()
    assert (u["n"], u["people"], u["failed"], u["rejected"], u["before"]) == (9, 3, 1, 1, 1)
    assert len(u["days"]) == 30 and sum(d["n"] for d in u["days"]) == 9 and u["days"][-1]["day"] == u["last"] == str(datetime.now(ZoneInfo("Asia/Jakarta")).date())
    assert [(s["serviceId"], s["n"], s["people"], s["failed"], s["rejected"], s["seconds"]) for s in u["services"]] == [("face-matching", 7, 2, 1, 1, 2), ("image-cropper", 1, 1, 0, 0, 0), ("spoof-detection", 1, 1, 0, 0, None)]
    assert [(d["department"], d["n"], d["people"]) for d in u["departments"]] == [("Branches", 5, 1), ("Risk", 3, 1), ("", 1, 1)]
    risk = budi.get("/usage", params={"department": "Risk"}).json()
    assert (risk["n"], [s["serviceId"] for s in risk["services"]], len(risk["departments"])) == (3, ["face-matching"], 3)
    assert budi.get("/usage", params={"department": ""}).json()["n"] == 1
    crop = budi.get("/usage", params={"service": "image-cropper", "days": 7}).json()
    assert (crop["n"], len(crop["days"]), len(crop["services"]), [d["department"] for d in crop["departments"]]) == (1, 7, 3, ["Branches"])
    assert budi.get("/usage", params={"days": 90}).json()["n"] == 10
    for days in (0, 400, "all"):
        assert budi.get("/usage", params={"days": days}).status_code == 422
    assert budi.get("/usage", params={"service": "'; DROP TABLE x"}).json()["n"] == 0


def test_status_from_recent_checks(join, db, monkeypatch):
    sari = join("sari.w")
    assert join().get("/status").status_code == 401 and sari.get("/status").json() == {}
    fail = {"outcome": "failed", "code": "unavailable", "seconds": 90}
    add(db, 3, "budi.s", **fail), add(db, 2, "budi.s", **fail)
    assert sari.get("/status").json() == {}  # Two could be bad luck.
    add(db, 1, "budi.s", **fail)
    add(db, 0.5, "budi.s", outcome="rejected", code="cancelled"), add(db, 0.4, "budi.s", outcome="rejected", code="tooLarge")  # Say nothing about the engine.
    s = sari.get("/status").json()
    assert set(s) == {"face-matching"} and s["face-matching"]["state"] == "down" and set(s["face-matching"]) == {"state", "at"}
    add(db, 0.3, "budi.s", outcome="rejected", code="noFace")  # The engine answered.
    assert sari.get("/status").json() == {}
    for m in (20, 18, 16):
        add(db, m, "budi.s", "face-detection", **fail)  # Too long ago to say anything about now.
    assert sari.get("/status").json() == {}
    for n in range(5):
        add(db, n + 1, "budi.s", "voice-liveness", seconds=20)
    assert sari.get("/status").json() == {}  # Nothing to compare it with.
    for n in range(20):
        add(db, 60 + n, "budi.s", "voice-liveness", seconds=3)
    assert sari.get("/status").json()["voice-liveness"] | {"at": None} == {"state": "slow", "at": None, "seconds": 20, "usual": 3}
    db.execute("UPDATE services SET enabled = false WHERE id = 'voice-liveness'")
    assert sari.get("/status").json() == {}


def test_status_from_the_engines_themselves(join, monkeypatch):
    sari, asked = join("sari.w"), []

    async def health():
        asked.append(1)
        return {"face-matching": False, "spoof-detection": True, "unknown": False}
    monkeypatch.setattr(app.state.engines, "health", health)
    assert sari.get("/status").json() == sari.get("/status").json() == {"face-matching": {"state": "down", "at": None}}
    assert len(asked) == 1  # Not once for each person looking.

    async def broken():
        raise RuntimeError("no answer")
    monkeypatch.setattr(app.state.engines, "health", broken)
    app.state.health.until = 0
    assert sari.get("/status").json() == {}


def test_access_review(join, db):
    rina, day = join("rina.k"), 24 * 60
    ids = dict(db.execute("SELECT username, id FROM users").fetchall())
    db.execute("UPDATE users SET created_at = now() - interval '200 days'")
    db.execute("UPDATE user_roles SET granted_at = NULL")
    db.execute("INSERT INTO role_services SELECT 3, unnest(ARRAY['face-matching', 'spoof-detection'])")
    db.execute("INSERT INTO users (username, display_name, status) VALUES ('gone', 'Gone', 'disabled')")
    db.execute("INSERT INTO user_roles SELECT id, 3 FROM users WHERE username = 'gone'")
    for who, service, ends in (("sari.w", "face-detection", None), ("tri.h", "image-enhancer", TODAY + timedelta(days=3)), ("tri.h", "voice-liveness", TODAY - timedelta(days=1)), ("tri.h", "sensitive-crop", None)):
        db.execute("INSERT INTO user_services (user_id, service_id, expires_on) VALUES (%s, %s, %s)", [ids[who], service, ends])
    db.execute("UPDATE services SET enabled = false WHERE id = 'sensitive-crop'")
    add(db, 5 * day, "sari.w"), add(db, 2 * day, "sari.earlier", user=ids["sari.w"], outcome="failed", code="unavailable")
    add(db, 250 * day, "tri.h", "image-enhancer")  # Someone else had this name before the account existed.
    add(db, 1, "sari.w", "face-detection", "requestAccess"), db.execute("ALTER TABLE activity_log DISABLE TRIGGER activity_log_append_only"), db.execute("UPDATE activity_log SET area = 'account' WHERE action = 'requestAccess'"), db.execute("ALTER TABLE activity_log ENABLE TRIGGER activity_log_append_only")
    r = rina.get("/access-review").json()
    rows = {(x["username"], x["roleName"] or x["serviceId"]): x for x in r["items"]}
    assert ("gone", "User") not in rows and ("tri.h", "voice-liveness") not in rows and ("tri.h", "sensitive-crop") not in rows
    user = rows[("sari.w", "User")]
    # The same moment can be written with or without a last zero.
    assert db.execute("SELECT %s::timestamptz = %s::timestamptz", [user["lastUsed"], next(s["lastUsed"] for s in user["services"] if s["serviceId"] == "face-matching")]).fetchone()[0] is True
    assert [s["serviceId"] for s in user["services"]] == ["face-matching", "spoof-detection"]
    assert user["services"][1]["lastUsed"] is None and user["permissions"] == [] and user["serviceId"] is None and user["since"]
    assert rows[("sari.w", "face-detection")]["lastUsed"] is None and rows[("tri.h", "image-enhancer")]["lastUsed"] is None
    assert rows[("tri.h", "image-enhancer")]["expiresOn"] == str(TODAY + timedelta(days=3))
    assert rows[("budi.s", "Administrator")]["permissions"] == ["review-requests", "view-activity"]
    assert r["items"][-1]["username"] == "sari.w" and r["recordsSince"]
    remove = lambda *items: rina.post("/access-review/remove", json={"items": items})
    extra, role = {"userId": ids["sari.w"], "serviceId": "face-detection"}, {"userId": ids["tri.h"], "roleId": 3}
    assert remove(extra, role).json() == {"removed": 2} and remove(extra, role).json() == {"removed": 0}
    left = {(x["username"], x["roleName"] or x["serviceId"]) for x in rina.get("/access-review").json()["items"]}
    assert ("sari.w", "face-detection") not in left and ("tri.h", "User") not in left and ("sari.w", "User") in left
    assert db.execute("SELECT service_id, subject, username FROM activity_log WHERE action = 'removeAccess' ORDER BY id").fetchall() == [("face-detection", "Sari Wulandari", "rina.k"), (None, "Tri Hartono, User", "rina.k")]
    assert remove({"userId": ids["budi.s"], "roleId": 2}).json() == {"removed": 0}  # A role that can manage Bishop is changed under Users.
    assert remove({"userId": ids["rina.k"], "roleId": 1}).json() == {"removed": 0}
    for bad in ([], [{"userId": 1}], [{"userId": 1, "roleId": 1, "serviceId": "x"}], [{"userId": 1, "roleId": 1, "x": 1}]):
        assert rina.post("/access-review/remove", json={"items": bad}).status_code == 422


def test_what_someone_was_shown_follows_them_to_every_computer(join, db):
    sari, elsewhere, budi = join("sari.w"), join("sari.w"), join("budi.s")
    assert sari.get("/session").json()["seen"] == []
    entries = db.execute("SELECT count(*) FROM activity_log").fetchone()
    assert sari.post("/session/seen", json={"what": ["tour", "service:face-matching", "tour"]}).status_code == 204
    assert sari.post("/session/seen", json={"what": ["tour"]}).status_code == 204  # Once more does no harm.
    assert elsewhere.get("/session").json()["seen"] == ["service:face-matching", "tour"]
    assert budi.get("/session").json()["seen"] == []  # Everyone has their own.
    assert db.execute("SELECT count(*) FROM activity_log").fetchone() == entries  # It says nothing about anyone's work, so the log doesn't have it.


def test_seen_takes_only_short_plain_names(join, db):
    p = join()
    assert p.post("/session/seen", json={"what": ["tour"]}).status_code == 401
    p.sign_in("sari.w")
    assert p.post("/session/seen", json={"what": ["tour"]}).json() == {"code": "forbidden"}  # The terms come first.
    p.post("/session/terms")
    for bad in (["Tour"], ["a b"], [""], ["x" * 81], ["tour\n"], [], ["x"] * 61, "tour"):
        assert p.post("/session/seen", json={"what": bad}).status_code in (400, 422), bad
    assert p.get("/session").json()["seen"] == []
    for n in range(12):  # Nobody can fill the table with it either.
        assert p.post("/session/seen", json={"what": [f"x{n}-{i}" for i in range(60)]}).status_code == 204
    assert db.execute("SELECT count(*) FROM seen").fetchone()[0] < 500
