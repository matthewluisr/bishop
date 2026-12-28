"""The model registry: uploads in pieces, versions, stages and downloads."""
import io
import json
import os
import re
import zipfile
from pathlib import Path

import pytest

from bishop import models
from bishop.app import app
from bishop.ports import Unavailable

ROOT = Path(os.environ["BISHOP_UPLOAD_DIR"])


@pytest.fixture(autouse=True)
def small_pieces(monkeypatch):
    monkeypatch.setattr(models, "PIECE", 10)


def last(p):
    row = p.get("/activity").json()["items"][0]
    return row["action"], row["subject"], row["outcome"], row["code"]


def start(p, model="face-matcher", note="", **files):
    return p.post("/models/uploads", json={"model": model, "note": note, "files": [{"name": n.replace("_", "."), "size": len(b)} for n, b in files.items()]})


def send(p, upload, *contents):
    for i, data in enumerate(contents):
        for at in range(0, len(data), models.PIECE):
            assert p.put(f"/models/uploads/{upload}/{i}/{at // models.PIECE}", content=data[at:at + models.PIECE]).status_code == 204


def finish(p, upload):
    r = p.post(f"/models/uploads/{upload}/finish")
    return r.status_code, [json.loads(x) for x in r.text.split("\n") if x.strip()]


def versions(p, model="face-matcher"):
    return p.get("/models/versions", params={"model": model}).json()["items"]


def add(p, model="face-matcher", **files):
    files = files or {"m_onnx": b"weights-of-a-model" * 2}
    upload = start(p, model, **files).json()["id"]
    send(p, upload, *files.values())
    return finish(p, upload)[1][-1]


def get_ready(p, model="face-matcher", version="1"):
    r = p.post("/models/downloads", json={"model": model, "version": version})
    return [json.loads(x) for x in r.text.split("\n") if x.strip()][-1] if r.status_code == 200 else r.status_code


def test_same_limits_as_the_pages(join):
    rule = re.search(r"model: \{ extensions: \[(.*?)\], maxGb: (\d+), files: (\d+)", Path(__file__, "../../../src/config.ts").resolve().read_text())
    assert tuple(re.findall(r"'(.*?)'", rule[1])) == models.TYPES and int(rule[2]) * 1024 == app.state.settings.model_mb and int(rule[3]) == models.FILES_MOST


def test_add_move_and_download(join, monkeypatch):
    p, weights = join("rina.k"), bytes(range(256)) * 700
    monkeypatch.setattr(models, "PIECE", 65536)
    r = start(p, " face-matcher ", "First", m_onnx=weights, curve_png=b"png").json()
    assert r["pieceBytes"] == 65536
    send(p, r["id"], weights, b"png")
    assert finish(p, r["id"]) == (200, [{"type": "done", "version": "1"}])
    assert last(p) == ("addModel", "face-matcher, 1", "success", "ok") and not list(ROOT.iterdir())
    assert add(p)["version"] == "2"

    [m] = p.get("/models", params={"search": "FACE"}).json()["items"]
    assert (m["name"], m["versions"], m["live"]) == ("face-matcher", 2, None) and p.get("/models", params={"search": "x"}).json()["total"] == 0
    two, one = versions(p)
    assert one == {"version": "1", "stage": "new", "note": "First Added by Rina Kartikasari.", "moves": ["testing", "live", "retired"], "asked": None}

    move = lambda v, stage, model="face-matcher": p.put("/models/stage", json={"model": model, "version": v, "stage": stage}).status_code
    assert move("1", "live") == 204 and move("2", "live") == 204 and last(p) == ("stageModel", "face-matcher, 2: live", "success", "ok")
    assert [v["stage"] for v in versions(p)] == ["live", "retired"] and p.get("/models").json()["items"][0]["live"] == "2"
    count = p.get("/activity").json()["total"]
    assert move("2", "live") == 204 and p.get("/activity").json()["total"] == count  # Nothing changed, so nothing is logged.
    assert move("9", "live") == 404 and move("1", "live", "nope") == 404 and move("1", "best") == 422

    ready = get_ready(p)["id"]
    r = p.get(f"/models/downloads/{ready}")
    z = zipfile.ZipFile(io.BytesIO(r.content))
    assert z.testzip() is None and {n: z.read(n) for n in z.namelist()} == {"m.onnx": weights, "curve.png": b"png"}
    assert "face-matcher%201.zip" in r.headers["content-disposition"] and last(p) == ("downloadModel", "face-matcher, 1", "success", "ok") and not list(ROOT.iterdir())
    assert p.get(f"/models/downloads/{ready}").status_code == 404 and p.get("/models/downloads/not-an-id").status_code == 404  # It can be fetched once.
    assert get_ready(p, version="9") == 404 and get_ready(p, "nope") == 404 and p.get("/models/versions", params={"model": "nope"}).status_code == 404


def test_putting_a_version_in_use_can_need_approval(join, monkeypatch):
    p, engines, asked = join("rina.k"), app.state.engines, []
    add(p); add(p)
    monkeypatch.setattr(type(engines), "live_needs_approval", True)
    monkeypatch.setattr(type(engines), "moves", {"new": ("testing",), "testing": ("new", "live"), "live": ("retired",), "retired": ()})

    async def request(model, version, stage, reason):
        asked.append((version, stage, reason))
    move = lambda v, stage, reason="": p.put("/models/stage", json={"model": "face-matcher", "version": v, "stage": stage, "reason": reason})
    assert move("2", "live").json() == {"code": "forbidden"} and move("2", "testing").status_code == 204
    monkeypatch.setattr(engines, "set_stage", request)
    assert move("2", "live").json() == {"code": "invalidText"} and move("2", "live", " too short ").json() == {"code": "invalidText"} and move("2", "live", "x" * 501).status_code == 422 and not asked
    assert move("2", "live", " Better in low light. ").status_code == 204 and asked == [("2", "live", "Better in low light. (Asked by Rina Kartikasari, rina.k, in Bishop)")] and last(p) == ("stageModel", "face-matcher, 2: requested", "success", "ok")
    r = p.get("/models/versions", params={"model": "face-matcher"}).json()
    assert r["needsApproval"] and r["items"][0]["stage"] == "testing" and r["items"][0]["asked"]["by"] == "Rina Kartikasari" and r["items"][1]["moves"] == ["testing"] and r["items"][1]["asked"] is None
    assert move("2", "live", "It was refused last time.").status_code == 204 and len(asked) == 2  # Asking again is allowed, since it may have been refused.
    engines.models["face-matcher"][0].stage = "live"
    assert p.get("/models/versions", params={"model": "face-matcher"}).json()["items"][0]["asked"] is None  # Approved, so there's nothing left to ask.


def test_downloads_belong_to_one_person(join, db):
    db.execute("INSERT INTO user_roles SELECT u.id, r.role_id FROM users u, user_roles r JOIN users m ON m.id = r.user_id WHERE u.username = 'tri.h' AND m.username = 'rina.k' ON CONFLICT DO NOTHING")
    rina, tri = join("rina.k"), join("tri.h")
    add(rina)
    first = get_ready(rina)["id"]
    assert tri.get(f"/models/downloads/{first}").status_code == 404 and get_ready(join("sari.w")) == 403 and join("sari.w").get(f"/models/downloads/{first}").status_code == 403
    second = get_ready(rina)["id"]  # Clears the one that was never fetched.
    assert [x.name for x in ROOT.iterdir()] == [f"{second}.ready"]
    os.utime(ROOT / f"{second}.ready", (1, 1))
    third = get_ready(tri)["id"]
    assert [x.name for x in ROOT.iterdir()] == [f"{third}.ready"]
    tri.get(f"/models/downloads/{third}")


def test_what_an_upload_refuses(join):
    p, refused = join("rina.k"), lambda r: (r.status_code, r.json().get("code"))
    assert refused(start(p, m_exe=b"1"))[1] == "invalidFile" and refused(start(p, m_onnx=b"1", M_onnx=b"2"))[1] == "invalidFile"
    big = {"model": "m", "files": [{"name": "m.onnx", "size": 2048 * 1024 * 1024 + 1}]}
    assert refused(p.post("/models/uploads", json=big)) == (413, "tooLarge")
    for bad in ({"model": "a/b"}, {"model": " "}, {"model": "a\\b"}, {"files": []}, {"files": [{"name": "../m.onnx", "size": 1}]}, {"files": [{"name": "m.onnx", "size": 0}]}):
        assert p.post("/models/uploads", json={"model": "m", "files": [{"name": "m.onnx", "size": 1}]} | bad).status_code == 422, bad

    upload, data = start(p, m_onnx=b"0123456789abcde").json()["id"], b"0123456789abcde"
    put = lambda path, content: refused(p.put(f"/models/uploads/{path}", content=content)) if content is not None else None
    assert put(f"{upload}/0/1", data[10:])[1] == "invalidFile"  # Out of order.
    assert put(f"{upload}/0/0", b"short")[1] == "invalidFile" and put(f"{upload}/0/2", b"more")[1] == "invalidFile" and put(f"{upload}/0/-1", data[:10])[1] == "invalidFile"
    assert put(f"{upload}/1/0", b"x")[0] == 404 and put("not-an-id/0/0", b"x")[0] == 404
    send(p, upload, data[:10])
    assert finish(p, upload)[0] != 200  # A piece is still missing.
    send(p, upload, data)  # Sending the first piece twice does no harm.
    assert finish(p, upload)[1][-1]["version"] == "1" and finish(p, upload)[0] == 404
    assert zipfile.ZipFile(io.BytesIO(p.get(f"/models/downloads/{get_ready(p)['id']}").content)).read("m.onnx") == data


def test_uploads_belong_to_one_person(join, db):
    db.execute("INSERT INTO user_roles SELECT u.id, r.role_id FROM users u, user_roles r JOIN users m ON m.id = r.user_id WHERE u.username = 'tri.h' AND m.username = 'rina.k' ON CONFLICT DO NOTHING")
    rina, tri, sari = join("rina.k"), join("tri.h"), join("sari.w")
    upload = start(rina, m_onnx=b"12345").json()["id"]
    assert tri.put(f"/models/uploads/{upload}/0/0", content=b"12345").status_code == 404 and tri.delete(f"/models/uploads/{upload}").status_code == 404 and finish(tri, upload)[0] == 404
    for method, path in (("get", ""), ("get", "/versions?model=m"), ("get", "/downloads/x"), ("delete", f"/uploads/{upload}"), ("post", f"/uploads/{upload}/finish")):
        assert getattr(sari, method)(f"/models{path}").status_code == 403, path
    assert sari.put("/models/stage", json={"model": "m", "version": "1", "stage": "live"}).status_code == 403 and start(sari, m_onnx=b"1").status_code == 403 and sari.put(f"/models/uploads/{upload}/0/0", content=b"12345").status_code == 403
    send(rina, upload, b"12345")
    assert rina.delete(f"/models/uploads/{upload}").status_code == 204 and last(rina) == ("addModel", "face-matcher", "rejected", "cancelled") and not list(ROOT.iterdir())


def test_abandoned_uploads_are_cleared(join, db):
    db.execute("INSERT INTO user_roles SELECT u.id, r.role_id FROM users u, user_roles r JOIN users m ON m.id = r.user_id WHERE u.username = 'tri.h' AND m.username = 'rina.k' ON CONFLICT DO NOTHING")
    rina, tri = join("rina.k"), join("tri.h")
    first = start(rina, m_onnx=b"1" * 15).json()["id"]
    os.utime(ROOT / first, (1, 1))
    assert rina.put(f"/models/uploads/{first}/0/0", content=b"1" * 10).status_code == 204  # A slow upload that's still going stays.
    second = start(tri, m_onnx=b"1").json()["id"]
    assert {x.name for x in ROOT.iterdir()} == {first, second}
    os.utime(ROOT / first, (1, 1))
    third = start(tri, m_onnx=b"1").json()["id"]
    assert {x.name for x in ROOT.iterdir()} == {third}
    tri.delete(f"/models/uploads/{third}")


def test_registry_trouble(join, monkeypatch):
    p, engines = join("rina.k"), app.state.engines
    add(p)

    async def down(*_, **__):
        raise Unavailable
    async def nothing(*_):
        pass

    async def halfway(model, version, folder):
        (folder / "m.onnx").write_bytes(b"half")
        raise Unavailable
    with monkeypatch.context() as m:
        m.setattr(engines, "add_version", down)
        assert add(p) == {"error": "unavailable"} and last(p) == ("addModel", "face-matcher", "failed", "unavailable") and not list(ROOT.iterdir())
        for trouble in (nothing, halfway):
            m.setattr(engines, "fetch_version", trouble)
            assert get_ready(p) == {"error": "unavailable"} and not list(ROOT.iterdir())
        m.setattr(engines, "list_versions", down)
        assert p.get("/models").json()["items"] == [{"name": "face-matcher", "description": "", "versions": None, "live": None}]
        m.setattr(engines, "list_models", down)
        assert p.get("/models").json() == {"code": "unavailable"}
    monkeypatch.setattr(models.shutil, "disk_usage", lambda _: type("Disk", (), {"free": 3})())
    assert start(p, m_onnx=b"12345").json() == {"code": "unavailable"}
