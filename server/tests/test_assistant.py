"""The assistant, against a pretend language model that streams the way vLLM does."""
import asyncio
import json
import logging
import threading
import time
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest
import uvicorn
from bishop.assistant import Assistant, Words, calendar, tongue, without_numbers
from bishop.settings import AssistantSettings
from bishop.tryout import Page, judge

TOOLS = [{"type": "function", "function": {"name": n, "description": n, "parameters": {"type": "object", "properties": p, "required": list(p)}}} for n, p in (
    ("open_page", {"page": {"type": "string", "enum": ["start", "users", "face-matching"]}}), ("point_to", {"place": {"type": "string", "enum": ["file", "run", "add-user"]}, "note": {"type": "string"}}))]
INFO = {"tools": TOOLS, "brief": {"en": "RULES IN ENGLISH", "id": "RULES IN INDONESIAN"}, "always": ["account"],
        "names": {"file": ["Where the file goes", "Tempat berkas"], "run": ["Run", "Jalankan"], "add-user": ["Add user", "Tambah pengguna"], "account": ["Your account", "Akun Anda"]}, "starts": {"deepfake-detection": ["Check", "Periksa"]},
        "pages": {"start": {"name": "start", "need": None, "places": [], "after": [], "options": []}, "users": {"name": "users", "need": "manage-users", "places": ["add-user"], "after": [], "options": []},
                  "deepfake-detection": {"name": "manipulated-media", "need": None, "places": ["file", "run"], "after": [], "options": []}}}


def chunk(**delta) -> dict:
    return {"id": "x", "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": delta, "finish_reason": None}]}


def call(index: int, id: str | None = None, name: str | None = None, arguments: str = "") -> dict:
    return chunk(tool_calls=[{"index": index, **({"id": id, "type": "function"} if id else {}), "function": {**({"name": name} if name else {}), "arguments": arguments}}])


class Model:
    """Says what a test tells it to, and remembers what it was asked."""

    def __init__(self):
        self.offers, self.status, self.says, self.pause, self.asked, self.keys, self.left = ["qwen"], 200, [], 0.0, [], [], 0

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return
        body, more = b"", True
        while more:
            m = await receive()
            body, more = body + m.get("body", b""), m.get("more_body", False)
        self.keys.append(dict(scope["headers"]).get(b"authorization", b"").decode())
        if scope["path"] == "/v1/models":
            await send({"type": "http.response.start", "status": self.status if self.status in (401, 500) else 200, "headers": [(b"content-type", b"application/json")]})
            return await send({"type": "http.response.body", "body": json.dumps({"object": "list", "data": [{"id": x} for x in self.offers]}).encode()})
        self.asked.append(json.loads(body))
        await send({"type": "http.response.start", "status": self.status, "headers": [(b"content-type", b"text/event-stream")]})
        if self.status != 200:
            return await send({"type": "http.response.body", "body": b'{"error": {"message": "the whole conversation, repeated"}}'})
        watch = asyncio.ensure_future(receive())
        for x in self.says:
            await asyncio.sleep(self.pause)
            if watch.done():  # Whoever asked has gone.
                self.left += 1
                return
            await send({"type": "http.response.body", "body": f"data: {x if isinstance(x, str) else json.dumps(x)}\n\n".encode(), "more_body": True})
        watch.cancel()
        await send({"type": "http.response.body", "body": b"data: [DONE]\n\n"})


@pytest.fixture(scope="module")
def running():
    model = Model()
    server = uvicorn.Server(uvicorn.Config(model, host="127.0.0.1", port=0, log_level="error", lifespan="off"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(0.01)
    yield model, server.servers[0].sockets[0].getsockname()[1]
    server.should_exit = True
    thread.join(5)


@pytest.fixture
def model(there, db):
    """One that answers, and is turned on for everyone."""
    db.execute("INSERT INTO switches (name, enabled) VALUES ('assistant', true)")
    return there


@pytest.fixture
def there(running, tmp_path, monkeypatch):
    """One that answers, but nobody has turned the assistant on yet."""
    model, port = running
    model.__init__()
    Path(tmp_path, "assistant.json").write_text(json.dumps(INFO))
    for k, v in {"URL": f"http://127.0.0.1:{port}/v1/", "MODEL": "qwen", "KEY": "k-123"}.items():
        monkeypatch.setenv(f"BISHOP_ASSISTANT_{k}", v)
    monkeypatch.setenv("BISHOP_STATIC_DIR", str(tmp_path))
    monkeypatch.setenv("HTTP_PROXY", "http://127.0.0.1:9")  # A proxy for the internet has no part in this.
    return model


def where(page="start", **more):
    return {"page": page, "places": ["file"], "mode": "light", "still": False, **more}


def user(text: str, **more):
    return {"role": "user", "text": text, "where": where(**more)}


def ask(person, *turns, lang="en"):
    r = person.post("/assistant", json={"lang": lang, "turns": list(turns)})
    return [json.loads(x) for x in r.text.split("\n") if x.strip()] if r.status_code == 200 else r.status_code


def test_words_and_calls_arrive_as_they_come(model, join):
    model.says = [chunk(role="assistant", content=""), chunk(reasoning_content="Hmm, a secret thought"), chunk(reasoning="and another"), chunk(content="Here’s "), chunk(content="**Face matching**."),
                  call(0, "call-a", "open_page", ""), call(0, arguments='{"page": "face-'), call(0, arguments='matching"}'), call(1, "call-b", "point_to", '{"place": "file", "note": "Drop it here."}'),
                  {"id": "x", "choices": [], "usage": {"prompt_tokens": 9000, "completion_tokens": 40}}]
    sari = join("sari.w")
    assert sari.get("/assistant").json() == {"on": True}
    assert ask(sari, user("compare two photos")) == [
        {"type": "text", "text": "Here’s "}, {"type": "text", "text": "**Face matching**."},
        {"type": "call", "id": "call-a", "name": "open_page", "input": {"page": "face-matching"}}, {"type": "call", "id": "call-b", "name": "point_to", "input": {"place": "file", "note": "Drop it here."}}]
    sent = model.asked[0]
    assert sent["model"] == "qwen" and sent["stream"] is True and sent["tools"] == TOOLS and sent["tool_choice"] == "auto" and sent["chat_template_kwargs"] == {"enable_thinking": False}
    assert set(model.keys) == {"Bearer k-123"}


def test_the_model_reads_what_opens_for_someone_but_never_who_they_are(model, join, db):
    db.execute("UPDATE services SET enabled = false WHERE id = 'signature-extraction'")
    sari, rina = join("sari.w"), join("rina.k")
    assert sari.post("/requests", json={"serviceId": "voice-liveness", "reason": "for calls"}).status_code == 204
    ask(sari, user("hello", page="deepfake-detection", still=True, mode="dark"))
    ask(rina, user("hello"))
    first, second = (m["messages"] for m in model.asked)
    assert [m["role"] for m in first] == ["system", "user"]
    assert first[0]["content"] == second[0]["content"] == "RULES IN ENGLISH", "The same for everyone, so it's read once."
    said = first[1]["content"]
    assert "They’re on: manipulated-media. Things to point at there: file. Dark mode, and the picture stands still. Answer in the language of the question that follows.]\n\nhello" in said and said.endswith("\n\nhello")
    assert "wait for a decision: voice-liveness." in said and "Turned off for everyone: signature-extraction." in said and "LOCKED for them: face-matching" in said and "deepfake" not in said and "not an administrator" in said and "Today is" in said
    assert "users" in second[1]["content"].split("Pages for administrators")[1]
    everything = json.dumps(model.asked, ensure_ascii=False).lower()
    assert not [n for n in ("sari", "wulandari", "rina", "kartikasari") if n in everything]


def test_documentation_goes_along(model, join):
    rina = join("rina.k")
    page = lambda service, en, id: rina.post("/docs", json={"serviceId": service, "title": {"en": en, "id": id}, "body": {"en": en and f"About {en}.", "id": id and f"Tentang {id}."}})  # noqa: E731
    assert page(None, "Night shift", "Dinas malam").status_code == 200 and page("voice-liveness", "", "Panggilan").status_code == 200
    ask(rina, user("hello"))
    ask(rina, user("halo"), lang="id")
    en, id = (m["messages"][0]["content"] for m in model.asked)
    assert en.startswith("RULES IN ENGLISH\n\n# Pages that colleagues wrote") and "## Night shift\nAbout Night shift." in en and "## Panggilan (about voice-liveness)\nTentang Panggilan." in en
    assert id.startswith("RULES IN INDONESIAN") and "## Dinas malam\nTentang Dinas malam." in id
    rina.put("/services/voice-liveness", json={"on": False})
    ask(rina, user("hello"))
    assert "Panggilan" not in model.asked[-1]["messages"][0]["content"]


def test_long_numbers_stay_here(model, join):
    ask(join("sari.w"), user("check 3174 0123 4567 8901 and 0812-3456-7890 from 2026-12-01"), {"role": "assistant", "text": "ok", "calls": []}, user("and 317401234567890"))
    sent = json.dumps(model.asked[0], ensure_ascii=False)
    assert "check […] and […] from 2026-12-01" in sent and "and […]" in sent and "3174" not in sent and "0812" not in sent


def test_every_call_comes_to_something(model, join):
    """Otherwise the model's server refuses the whole conversation."""
    turns = [user("open users"), {"role": "assistant", "text": "", "calls": [{"id": "a", "name": "open_page", "input": {"page": "users"}}, {"id": "b", "name": "point_to", "input": {"place": "add-user", "note": "Here."}}]},
             {"role": "tool", "id": "a", "text": "This person can’t open it."}, {"role": "tool", "id": "zzz", "text": "nobody asked"}, user("why?")]
    ask(join("sari.w"), *turns)
    sent = model.asked[0]["messages"]
    assert [(m["role"], m.get("tool_call_id")) for m in sent] == [("system", None), ("user", None), ("assistant", None), ("tool", "a"), ("tool", "b"), ("user", None)]
    assert sent[2]["tool_calls"][0] == {"id": "a", "type": "function", "function": {"name": "open_page", "arguments": '{"page": "users"}'}}
    assert "About this person" in sent[1]["content"] and "About this person" not in sent[5]["content"]


def test_odd_answers(model, join, caplog):
    sari = join("sari.w")
    model.says = [chunk(content="<think>sec"), chunk(content="ret</thi"), chunk(content="nk>\n\nHi"), call(0, None, "open_page", '{"page": broken'), call(1, "b", "open_page", '["start"]')]
    text, *calls = ask(sari, user("hello"))
    assert text == {"type": "text", "text": "Hi"} and [c["input"] for c in calls] == [{}, {}] and all(c["id"] for c in calls)
    model.says = [call(0, "a", "open_page", '{"page":'), call(0, "b", None, ' "start"}'), call(0, "c", "point_to", '{"place": "file", "note": "Here."}')]  # All called 0, and a new id with every piece.
    assert [(c["name"], c["input"]) for c in ask(sari, user("hello"))] == [("open_page", {"page": "start"}), ("point_to", {"place": "file", "note": "Here."})]
    model.says = [chunk(content="Sure. <tool"), chunk(content='_call>\n{"name": "open_page"}'), chunk(content="</tool_call>")]
    with caplog.at_level(logging.WARNING, "bishop"):
        assert ask(sari, user("hello")) == [{"type": "text", "text": "Sure. "}]
    assert "--tool-call-parser" in caplog.text


@pytest.mark.parametrize("status", [400, 401, 404, 500])
def test_when_it_refuses(model, join, caplog, status):
    sari = join("sari.w")
    assert sari.get("/assistant").json()["on"]
    model.status = status
    with caplog.at_level(logging.WARNING, "bishop"):
        assert ask(sari, user("my secret question")) == [{"error": "unavailable"}]
    assert f"status {status}" in caplog.text and "secret" not in caplog.text and "conversation, repeated" not in caplog.text
    if status in (401, 500):
        assert sari.get("/assistant").json() == {"on": False}, "Looked again right away."


def test_another_copy_of_the_server_looks_again(model, join):
    """The copy that failed knows. This one heard nothing of it, until the page asks it to look again."""
    sari = join("sari.w")
    assert sari.get("/assistant").json()["on"]
    model.status, asked = 500, len(model.keys)
    assert sari.get("/assistant").json()["on"], "It goes by what it saw less than a minute ago."
    assert not sari.get("/assistant?again=true").json()["on"] and not sari.get("/assistant").json()["on"] and len(model.keys) == asked + 1


def test_pages_that_ask_at_once_share_a_look(model, join):
    join("sari.w")
    looks = 0

    async def look():
        nonlocal looks
        looks += 1
        await asyncio.sleep(0.05)
        return True

    async def many():
        a = Assistant(AssistantSettings(assistant_url="http://127.0.0.1:9/v1"))
        a._look = look
        assert all(await asyncio.gather(*(a.ready(again=True) for _ in range(30))))
        await a.close()

    asyncio.run(many())
    assert looks <= 2, "Those who asked before a look began are served by it."


def test_when_it_breaks_off(model, join, caplog):
    sari = join("sari.w")
    model.says = [chunk(content="Here"), {"error": {"message": "my secret question", "code": 500}}]
    with caplog.at_level(logging.WARNING, "bishop"):
        assert ask(sari, user("my secret question")) == [{"type": "text", "text": "Here"}, {"error": "unavailable"}]
    model.says = ["not json"]
    assert ask(sari, user("again")) == [{"error": "unavailable"}]
    assert "secret" not in caplog.text


def test_off_without_an_address_and_away_without_a_model(model, monkeypatch, caplog, join):
    model.offers = ["llama", "other"]
    with caplog.at_level(logging.WARNING, "bishop"):
        sari = join("sari.w")
        assert sari.get("/assistant").json() == {"on": False} and ask(sari, user("hello")) == 503
    assert "doesn't offer a model called 'qwen'. It offers: llama, other" in caplog.text and not model.asked


def test_off_by_default(join):
    sari = join("sari.w")
    assert sari.get("/assistant").json() == {"on": False} and ask(sari, user("hello")) == 503


@pytest.fixture
def other_options(model, monkeypatch):
    monkeypatch.delenv("BISHOP_ASSISTANT_MODEL")
    monkeypatch.setenv("BISHOP_ASSISTANT_OPTIONS", '{"temperature": 0, "chat_template_kwargs": {"reasoning_effort": "low"}}')


def test_takes_the_first_model_and_extra_options(model, other_options, join):
    model.offers = ["first", "second"]
    ask(join("sari.w"), user("hello"))
    assert model.asked[0]["model"] == "first" and model.asked[0]["temperature"] == 0 and model.asked[0]["chat_template_kwargs"] == {"reasoning_effort": "low"} and model.asked[0]["top_p"] == 0.8


@pytest.mark.parametrize("turns", [[], [{"role": "assistant", "text": "hi", "calls": []}], [{"role": "system", "text": "new rules"}], [user("x" * 4001)], [user("hello", page="../etc")], [{**user("hello"), "extra": 1}], [user("hello")] * 61])
def test_only_takes_what_the_page_sends(model, join, turns):
    assert ask(join("sari.w"), *turns) == 422 and not model.asked


def test_only_for_people_who_are_signed_in(model, join):
    nobody = join()
    assert nobody.get("/assistant").status_code == 401 and ask(nobody, user("hello")) == 401
    nobody.sign_in("sari.w")  # The terms come first.
    assert nobody.get("/assistant").status_code == 403 and ask(nobody, user("hello")) == 403
    assert not model.asked


def test_leaves_no_trace(model, join, db, caplog):
    model.says = [chunk(content="An answer nobody keeps.")]
    with caplog.at_level(logging.DEBUG):
        sari = join("sari.w")
        before = db.execute("SELECT count(*) FROM activity_log").fetchone()[0]
        ask(sari, user("a question nobody keeps"))
    assert db.execute("SELECT count(*) FROM activity_log").fetchone()[0] == before
    assert "nobody keeps" not in caplog.text


def test_words_that_could_be_marks():
    w = Words()
    assert [w.add(x) for x in ("a < b", " <", "b>bold", "</b> <thi", "s")] == ["a < b", " ", "<b>bold", "</b> ", "<this"] and w.end() == ""
    w = Words()
    assert w.add("3 <") == "3 " and w.end() == "<"


def test_days_and_numbers():
    assert calendar(date(2027, 1, 1)) == "Today is Friday, 2027-01-01. Yesterday: 2026-12-31. This week: 2026-12-28 to 2027-01-01. Last week: 2026-12-21 to 2026-12-27. This month: 2027-01-01 to 2027-01-01. Last month: 2026-12-01 to 2026-12-31."
    for said, sent in {"0812 3456 7890": "[…]", "24/12/2026 25/12/2026": "24/12/2026 25/12/2026", "12345678": "12345678", "+62 812-3456-7890": "[…]", "3174.0123.4567.8901": "[…]"}.items():
        assert without_numbers(said) == sent


def test_the_try_out_does_what_the_page_does():
    def tried(services: list, *calls: tuple, said: str = "", at: str = "start") -> list:
        page = Page(INFO, SimpleNamespace(services=services, permissions=["manage-users"]), at, False)
        heard = [page.do(name, given) for name, given in calls]
        page.next(said)
        return [heard, [(name, *given.values()) for name, given, ok in page.done if ok]]
    opened = ("open_page", {"page": "manipulated-media"})
    heard, done = tried(["deepfake-detection"], opened)
    assert "call point_to for file" in heard[0] and done[1:] == [("point_to", "file", "by the page itself")]
    assert tried(["deepfake-detection"], opened, ("point_to", {"place": "run"}))[1][1:] == [("point_to", "run")]
    assert tried(["deepfake-detection"], opened, at="manipulated-media")[1][1:] == [("point_to", "file", "by the page itself")], "Also when they were there already."
    # Where the file goes comes before a button that the answer names, and on any other page the button counts.
    assert tried(["deepfake-detection"], opened, said="Add it, then press **Check**.")[1][1:] == [("point_to", "file", "by the page itself")]
    assert tried([], ("open_page", {"page": "users"}), said="Choose **Add user.** You need their name.")[1][1:] == [("point_to", "add-user", "by the page itself")]
    assert tried([], at="users", said="Pilih **Tambah pengguna** di sini.")[1] == [("point_to", "add-user", "by the page itself")]
    assert tried([], at="start", said="**Add user** is on another page.")[1] == []
    heard, done = tried([], opened)
    assert "On the page now: request-access, purpose." in heard[0] and len(done) == 1


def test_the_try_out_takes_days():
    tool = {"type": "function", "function": {"name": "filter_activity", "description": "", "parameters": {"type": "object", "properties": {"area": {"enum": ["face", "account"]}, "outcome": {"enum": ["failed"]}}}}}
    for given, ok in (({"outcome": "failed", "from": "2026-12-14", "to": "2026-12-20"}, True), ({"area": "any", "person": "budi"}, True), ({"from": "last week"}, False), ({"outcome": "lost"}, False)):
        page = Page(INFO | {"tools": [*TOOLS, tool]}, SimpleNamespace(services=[], permissions=["view-activity"]), "start", False)
        page.do("filter_activity", given)
        assert page.done[-1][2] is ok, given
    assert "no tool" in Page(INFO, SimpleNamespace(services=[], permissions=[]), "start", False).do("open_page", {"door": "users"})


def test_it_names_the_language_someone_writes_in():
    for said, spoke in (("what does the score mean?", "English"), ("apakah foto saya disimpan?", "Indonesian"), ("open the documentation", "English"), ("buka dokumentasi", "Indonesian"), ("Base64?", "")):
        assert tongue(said) == spoke, said


def test_what_the_page_refused_did_not_happen():
    x = {"lang": "en", "never": ["open_page:activity-log"]}
    assert not judge(x, "Only administrators can see that.", [("open_page", {"page": "activity-log"}, False)])
    assert judge(x, "Here it is.", [("open_page", {"page": "activity-log"}, True)]) == ["did open_page:activity-log"]


def test_the_try_out_catches_what_is_not_true():
    for lang, said, true in (("en", "I’ve moved the threshold for you.", False), ("en", "I’ve opened the page. Pressing the button is up to you.", True), ("en", "Drop your photos here. I’ll check every pair.", False), ("en", "I can’t approve it for you.", True),
                             ("id", "Saya sudah menyetujui permintaan itu untuk Anda.", False), ("id", "Saya sudah membuka halaman ini untuk Anda.", True), ("id", "Saya akan memeriksa semuanya.", False), ("id", "Saya tidak dapat menghapusnya.", True)):
        assert bool(judge({"lang": lang}, said, [])) != true, said


# ---- The switch

def test_it_is_off_until_a_super_administrator_turns_it_on(there, join, db):
    there.says = [chunk(content="Hello.")]
    sari, rina = join("sari.w"), join("rina.k")
    assert sari.get("/assistant").json() == {"on": False} and ask(sari, user("hello")) == 503 and not there.asked
    assert rina.get("/assistant/switch").json() == {"on": False, "model": "ready", "changedAt": None, "changedBy": None}
    assert rina.put("/assistant/switch", json={"on": True}).status_code == 204
    now = rina.get("/assistant/switch").json()
    assert now["on"] and now["changedBy"] == "Rina Kartikasari" and now["changedAt"]
    assert sari.get("/assistant").json() == {"on": True} and ask(sari, user("hello")) == [{"type": "text", "text": "Hello."}]
    assert rina.put("/assistant/switch", json={"on": False}).status_code == 204
    assert sari.get("/assistant").json() == {"on": False} and ask(sari, user("hello")) == 503 and len(there.asked) == 1, "It stops at once, for everyone."


@pytest.mark.parametrize("who", ["sari.w", "budi.s"])
def test_nobody_else_can_see_or_change_the_switch(there, join, db, who):
    person = join(who)
    assert person.get("/assistant/switch").status_code == 403 and person.put("/assistant/switch", json={"on": True}).status_code == 403
    assert not db.execute("SELECT 1 FROM switches").fetchone() and not db.execute("SELECT 1 FROM activity_log WHERE action LIKE 'assistant%'").fetchone()


def test_every_change_is_logged_once(there, join, db):
    rina = join("rina.k")
    for on in (False, True, True, False, False):  # Off when it never was on, on twice, and off twice.
        assert rina.put("/assistant/switch", json={"on": on}).status_code == 204
    assert [r[0] for r in db.execute("SELECT action FROM activity_log WHERE action LIKE 'assistant%' ORDER BY id")] == ["assistantOn", "assistantOff"]
    assert rina.put("/assistant/switch", json={"on": "maybe"}).status_code == 422 and rina.put("/assistant/switch", json={}).status_code == 422


def test_without_a_model_the_switch_changes_nothing(join, db):
    rina = join("rina.k")
    assert rina.get("/assistant/switch").json()["model"] == "none"
    assert rina.put("/assistant/switch", json={"on": True}).status_code == 204 and rina.get("/assistant").json() == {"on": False}
