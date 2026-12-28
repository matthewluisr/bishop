"""Uploads, engines, hidden ID numbers and the people directory."""
import io
import zlib

import pytest
from conftest import photo
from PIL import Image

from bishop import files
from bishop.app import app
from bishop.ports import Answer, CannotUse, Spoof, Unavailable
from bishop.services import CATEGORY

WAV = b"RIFF\x24\0\0\0WAVEfmt " + b"\0" * 40


def last(p):
    return p.get("/activity").json()["items"][0]


def test_each_service_answers_and_is_recorded(join):
    p = join("rina.k")
    kinds = {"face-matching": "verdict", "face-search-inhouse": "candidates", "face-search-external": "candidates", "face-detection": "face", "spoof-detection": "verdict", "face-liveness": "liveness", "voice-liveness": "score",
             "signature-extraction": "image", "nudity-detection": "verdict", "sensitive-crop": "image", "deepfake-detection": "verdict", "image-enhancer": "image", "decision-model": "answers", "signature-simulation": "signed"}
    for service, kind in kinds.items():
        e = p.run(service, WAV if service == "voice-liveness" else photo(), photo(2) if service == "face-matching" else None, calibrations=["a", "b"], category="customers", questions=[{"kind": "yesNo", "text": "Is it sharp?"}])
        assert e["type"] == "done" and e["result"]["kind"] == kind, (service, e)
        row = last(p)
        assert (row["serviceId"], row["action"], row["area"], row["code"]) == (service, "run", CATEGORY[service], "ok")


def test_questions_for_the_decision_model(join, monkeypatch):
    p, seen = join("rina.k"), []
    asked = [{"kind": "yesNo", "text": " Is it sharp? "}, {"kind": "choice", "text": "Where?", "options": ["Indoors", "Outdoors"]}, {"kind": "rating", "text": "How clear?"}, {"kind": "yesNo", "text": "No question"}]
    ask = app.state.engines.ask

    async def spy(photos, questions):
        seen.append((len(photos), [(q.kind, q.text, q.options) for q in questions]))
        return await ask(photos, questions)
    monkeypatch.setattr(app.state.engines, "ask", spy)
    items = p.run("decision-model", photo(), photo(2), questions=asked)["result"]["items"]
    assert seen == [(2, [("yesNo", "Is it sharp?", []), ("choice", "Where?", ["Indoors", "Outdoors"]), ("rating", "How clear?", []), ("yesNo", "No question", [])])]
    assert [[c["name"] for c in x["chances"]] for x in items] == [["yes", "no"], ["Indoors", "Outdoors"], [], []] and [x["rating"] is None for x in items] == [True, True, False, True]
    p.run("decision-model", photo(), questions=asked[:1])
    assert seen[-1][0] == 1 and "sharp" not in str(p.get("/activity").json())  # What was asked isn't recorded.

    refused = lambda q: p.lines("/checks/decision-model", [("a", ("a", photo()))], options={"questions": q})[0]
    choice = lambda *options: [{"kind": "choice", "text": "Where?", "options": options}]
    for bad in ([], asked[:1] * 11, [{"kind": "yesNo", "text": " "}], [{"kind": "yesNo", "text": "x" * 501}], choice("One"), choice("Same", "Same"), choice(*map(str, range(11))), [{"kind": "yesNo", "text": "Why?", "options": ["a", "b"]}], [{"kind": "essay", "text": "Why?"}]):
        assert refused(bad) == 422, bad

    for wrong in ([], [Answer({"yes": 0.9, "no": 0.1})] * 4, [Answer(rating=0.5)] * 4):  # Too few, or the wrong kind.
        async def odd(*_, wrong=wrong):
            return wrong
        monkeypatch.setattr(app.state.engines, "ask", odd)
        assert p.run("decision-model", photo(), questions=asked)["code"] == "unavailable"


def test_scores_below_zero_and_just_past_one(join, monkeypatch):
    p, given = join("rina.k"), []

    async def match(*_):
        return given.pop()
    monkeypatch.setattr(app.state.engines, "match_faces", match)
    shown = lambda score: (given.append(score), p.run("face-matching", photo(), photo(2)))[1]
    assert (shown(-0.12)["result"]["score"], shown(1.0000002)["result"]["score"]) == (0, 1) and shown(-0.12)["result"]["verdict"] == "noMatch"
    assert all(shown(bad).get("code") == "unavailable" for bad in (1.2, -3.0, float("nan"), 87.0))
    given[:] = [-0.2, 0.8, -0.01]
    _, events = p.lines("/checks/face-matching/pairs", [("files", (str(i), photo(i))) for i in range(3)])
    assert sorted(e["score"] for e in events) == [0, 0, 0.8]  # Two strangers don't stop the run.


def test_spoof_results_say_which_way_round_they_are(join, monkeypatch):
    p = join("rina.k")
    for live, chance in ((True, 0.9), (False, 0.1)):
        async def check(*_, live=live, chance=chance):
            return Spoof(live, chance)
        monkeypatch.setattr(app.state.engines, "check_spoof", check)
        r = p.run("spoof-detection", photo())["result"]
        assert r["verdict"] == ("real" if live else "spoof") and r["score"] is None and r["parts"] == [{"key": "live", "value": chance}, {"key": "copy", "value": round(1 - chance, 6)}]
    for given, shown in ((Spoof(True, mask_probability=0.04), ("real", [{"key": "mask", "value": 0.04}])), (Spoof(False, mask_probability=0.8), ("spoof", [{"key": "mask", "value": 0.8}])), (Spoof(True), None), (Spoof(True, 0.9, 0.1), None)):
        async def check(*_, given=given):
            return given
        monkeypatch.setattr(app.state.engines, "check_spoof", check)
        r = p.run("spoof-detection", photo())
        assert (r["result"]["verdict"], r["result"]["parts"]) == shown if shown else r["code"] == "unavailable"


def test_liveness_settings_and_typed_category(join, monkeypatch):
    p, seen = join("rina.k"), []
    check, search = app.state.engines.check_liveness, app.state.engines.search_external

    async def spy(photo, *settings):
        seen.append(settings)
        return await check(photo, *settings)

    async def spy_search(photo, category):
        seen.append(category)
        return await search(photo, category)
    monkeypatch.setattr(app.state.engines, "check_liveness", spy)
    monkeypatch.setattr(app.state.engines, "search_external", spy_search)
    p.lines("/checks/face-liveness/batch", [("files", ("a", photo()))], options={"calibrations": ["a", "c"], "model": "2", "pipeline": "2"})
    p.run("face-liveness", photo(), calibrations=["b"])
    p.run("face-search-external", photo(), category=" staff ")
    assert seen == [("a", "2", "2"), ("c", "2", "2"), ("b", "1", "1"), "staff"]
    assert p.lines("/checks/face-search-external", [("a", ("a", photo()))], options={"category": " "})[0] == 422
    assert p.lines("/checks/face-liveness", [("a", ("a", photo()))], options={"model": "9"})[0] == 422


@pytest.mark.parametrize("score, verdict", [(0.71, "match"), (0.7, "inconclusive"), (0.41, "inconclusive"), (0.4, "noMatch")])
def test_match_bands(join, monkeypatch, score, verdict):
    p = join("rina.k")

    async def match(*_):
        return score
    monkeypatch.setattr(app.state.engines, "match_faces", match)
    assert p.run("face-matching", photo(), photo(2))["result"]["verdict"] == verdict


def test_bad_files(join, monkeypatch):
    p, code = join("rina.k"), lambda *a, **k: p.run(*a, **k)["code"]
    assert code("face-detection", photo(blank=True)) == "noFace"
    assert code("face-matching", photo(), photo(blank=True)) == "noFaceB"
    assert code("signature-extraction", photo(blank=True)) == "noSignature"
    assert code("face-detection", b"%PDF-1.7") == "invalidFile" and code("face-detection", photo(kind="GIF")) == "invalidFile"
    assert code("voice-liveness", photo()) == "invalidFile"
    assert code("face-detection", b"\x89PNG\r\n\x1a\n" + b"0" * (10 * 1024 * 1024)) == "tooLarge"
    assert last(p)["code"] == "tooLarge" and last(p)["outcome"] == "rejected"
    assert p.lines("/checks/face-matching", [("a", ("a", photo()))])[0] == 422
    assert p.lines("/checks/image-cropper", [("a", ("a", photo()))])[0] == 404 and p.lines("/checks/made-up", [("a", ("a", photo()))])[0] == 404
    assert p.lines("/checks/model-registry", [("a", ("a", photo()))])[0] == 404
    assert p.http.post("/api/checks/face-detection", content=b"", headers={"content-length": str(10**9)}).status_code == 413


def test_an_image_that_unpacks_to_something_huge():
    chunk = lambda name, data: len(data).to_bytes(4, "big") + name + data + zlib.crc32(name + data).to_bytes(4, "big")
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", (60000).to_bytes(4, "big") * 2 + b"\x08\x02\0\0\0") + chunk(b"IDAT", zlib.compress(b"\0")) + chunk(b"IEND", b"")
    with pytest.raises(CannotUse) as e:
        files.size_of(png)
    assert e.value.code == "tooLarge"


def test_engine_trouble(join, monkeypatch, caplog):
    p = join("rina.k")

    async def broken(*_):
        raise Unavailable("no answer")
    monkeypatch.setattr(app.state.engines, "check_spoof", broken)
    assert p.run("spoof-detection", photo()) == {"type": "failed", "code": "unavailable"}
    assert (last(p)["outcome"], last(p)["code"]) == ("failed", "unavailable")

    async def not_an_image(*_):
        return b"<html>Bad gateway</html>"
    monkeypatch.setattr(app.state.engines, "enhance", not_an_image)
    assert p.run("image-enhancer", photo())["code"] == "unavailable"  # The engine's fault, not the person's file.
    monkeypatch.setattr(app.state.engines, "match_faces", broken)
    _, events = p.lines("/checks/face-matching/pairs", [("files", (str(i), photo(i))) for i in range(3)])
    assert events == [{"error": "unavailable"}]


def test_no_record_means_no_result(join, db):
    p = join("rina.k")
    db.execute("REVOKE INSERT ON activity_log FROM bishop_test_app")
    try:
        assert p.run("face-detection", photo()) == {"type": "failed", "code": "unavailable"}
    finally:
        db.execute("GRANT INSERT ON activity_log TO bishop_test_app")


def test_batch(join):
    p = join("rina.k")
    status, events = p.lines("/checks/spoof-detection/batch", [("files", (str(i), photo(i, blank=i == 2))) for i in range(5)], options={"engine": "2"})
    done = {e["index"]: e for e in events if e["status"] != "working"}
    assert status == 200 and [done[i]["status"] for i in range(5)] == ["done", "done", "failed", "done", "done"] and done[2]["code"] == "noFace"
    assert {x["key"] for x in done[0]["result"]["parts"]} == {"live", "copy"}
    assert (last(p)["action"], last(p)["subject"], last(p)["outcome"], last(p)["code"]) == ("batch", "4/5", "partial", "partial")
    assert p.lines("/checks/face-matching/batch", [("files", ("a", photo()))])[0] == 404
    assert p.lines("/checks/spoof-detection/batch", [("files", (str(i), photo())) for i in range(51)])[0] == 422


def test_pairs(join):
    p = join("rina.k")
    pictures = [photo(1), photo(2), photo(blank=True), photo(1), b"not a photo"]
    _, events = p.lines("/checks/face-matching/pairs", [("files", (str(i), x)) for i, x in enumerate(pictures)])
    assert {e["a"]: e["code"] for e in events if "code" in e} == {2: "noFace", 4: "invalidFile"} and len(events) == 5
    scores = {(e["a"], e["b"]): e["score"] for e in events if "b" in e}
    assert set(scores) == {(0, 1), (0, 3), (1, 3)} and scores[0, 3] == 0.98
    assert (last(p)["action"], last(p)["subject"], last(p)["outcome"]) == ("pairs", "3/10", "partial")
    assert p.lines("/checks/face-matching/pairs", [("files", ("a", photo()))])[0] == 422


def test_pairs_when_the_engine_does_not_say_which_photo(join, monkeypatch):
    p = join("rina.k")

    async def vague(a, b, engine):
        if photo(blank=True) in (a, b):
            raise CannotUse("noFacePair")
        return 0.5
    monkeypatch.setattr(app.state.engines, "match_faces", vague)
    _, events = p.lines("/checks/face-matching/pairs", [("files", (str(i), photo(i, blank=i == 1))) for i in range(3)])
    assert sorted(events, key=str) == sorted([{"a": 1, "code": "noFace"}, {"a": 0, "b": 2, "score": 0.5}], key=str)


def test_id_numbers_open_only_through_a_recorded_request(join):
    rina, budi = join("rina.k"), join("budi.s")
    items = rina.run("face-search-external", photo(), category="customers")["result"]["items"]
    hidden = items[0]["nationalId"]
    assert "9999" not in str({k: v for k, v in items[0].items() if k != "photo"}).replace(hidden["sealed"], "") and len(hidden["ending"]) == 3
    ask = lambda p, sealed, service="face-search-external": p.post(f"/checks/{service}/reveal", json={"ref": "anything", "sealed": sealed})
    assert ask(budi, hidden["sealed"]).json() == {"code": "forbidden"}
    assert ask(rina, hidden["sealed"], "face-matching").json() == {"code": "forbidden"} and ask(rina, "nonsense").json() == {"code": "forbidden"}
    assert last(rina)["action"] != "revealId"
    number = ask(rina, hidden["sealed"]).json()["nationalId"]
    assert len(number) == 16 and number.endswith(hidden["ending"])
    assert (last(rina)["action"], last(rina)["subject"]) == ("revealId", items[0]["ref"]) and number not in str(rina.get("/activity").json())


def test_browser_tools(join):
    p = join("tri.h")
    report = lambda service, **b: p.post(f"/checks/{service}/local", json={"code": "ok", "seconds": 2} | b).status_code
    assert report("image-cropper") == 204 and report("image-cropper", code="made-up") == 422 and report("face-matching") == 403
    assert last(join("rina.k"))["action"] == "acceptTerms"


def test_people(join):
    p = join("rina.k")
    enrol = lambda pictures, **person: p.lines("/people", [("photos", (str(i), x)) for i, x in enumerate(pictures)], person=person)
    status, events = enrol([photo(1), photo(blank=True)], ref="K-1", description=" Ratna ", tags=["branch-04"])
    assert status == 200 and [e["status"] for e in events] == ["working", "done", "working", "failed"]
    assert (last(p)["action"], last(p)["subject"], last(p)["outcome"]) == ("enrolPerson", "K-1", "partial")
    assert enrol([photo()], ref="K-1") == (409, {"code": "personExists"}) and enrol([], ref="K-2")[0] == 422
    assert enrol([photo()], ref="a/b")[0] == 422 and enrol([photo()], tags=["x" * 65])[0] == 422 and enrol([photo()], tags=["x"] * 21)[0] == 422 and enrol([photo()] * 6)[0] == 422
    enrol([photo(blank=True)], ref="K-3")
    assert [x["ref"] for x in p.get("/people").json()["items"]] == ["K-1"]  # Nobody is kept without a usable photo.
    [k] = p.get("/people", params={"search": "BRANCH"}).json()["items"]
    assert k["description"] == "Ratna" and Image.open(io.BytesIO(p.http.get(k["photos"][0]["url"]).content)).size == (60, 80)
    assert join("sari.w").http.get(k["photos"][0]["url"]).status_code == 403
    hit = p.run("face-search-inhouse", photo(1))["result"]["items"][0]
    assert (hit["ref"], hit["score"], hit["photo"]) == ("K-1", 0.97, k["photos"][0]["url"])
    assert p.delete(f"/people/K-1/photos/{k['photos'][0]['id']}").status_code == 403  # The last photo stays.
    p.lines("/people/K-1/photos", [("photos", ("a", photo(5)))])
    assert p.delete(f"/people/K-1/photos/{k['photos'][0]['id']}").status_code == 204
    assert p.lines("/people/K-1/photos", [("photos", (str(i), photo(i))) for i in range(5)])[0] == 413
    assert p.put("/people/K-1", json={"description": "R", "tags": []}).status_code == 204 and p.put("/people/none", json={}).status_code == 404
    assert p.delete("/people/K-1").status_code == 204 and p.get("/people").json()["total"] == 0 and last(p)["action"] == "deletePerson"


def test_pages_and_headers(join):
    r = join().http.get("/api/health")
    assert r.json() == {"ok": True} and r.headers["cache-control"] == "no-store" and "default-src 'self'" in r.headers["content-security-policy"]
    assert join().http.get("/api/openapi.json").status_code == 404


def test_page_files_are_only_remembered_when_they_are_there(tmp_path, monkeypatch, db):
    from conftest import APP
    from fastapi.testclient import TestClient
    from starlette.routing import Mount
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<p>Bishop</p>"), (tmp_path / "assets" / "index-1.js").write_text("1")
    monkeypatch.setenv("BISHOP_DATABASE_URL", APP), monkeypatch.setenv("BISHOP_STATIC_DIR", str(tmp_path))
    routes = list(app.router.routes)
    app.router.routes[:] = [r for r in routes if not isinstance(r, Mount)]  # A real build, if there is one, would answer first.
    try:
        with TestClient(app) as p:
            there, gone = p.get("/assets/index-1.js"), p.get("/assets/index-0.js")
            again = p.get("/assets/index-1.js", headers={"if-none-match": there.headers["etag"]})
            assert (there.status_code, again.status_code, gone.status_code) == (200, 304, 404)
            assert "immutable" in there.headers["cache-control"] and "immutable" in again.headers["cache-control"]
            assert gone.headers["cache-control"] == "no-cache" and p.get("/").headers["cache-control"] == "no-cache"
    finally:
        app.router.routes[:] = routes  # The pages would answer for every other test from here on.


def test_database_connections_that_were_cut(join, db):
    p = join("sari.w")
    assert db.execute("SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE usename = 'bishop_test_app'").fetchone()[0] > 0
    assert p.get("/session").status_code == 200  # As after a restart: nobody meets a dead connection.
