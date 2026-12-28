"""Puts the questions in questions.json to the language model and checks what it would do. It needs no browser, no database and nobody's data.

Run it before the assistant is switched on, and again after another model, other start options or other texts: python -m bishop try-assistant
With `en` or `id` behind it, it puts only the questions in that language. With other words, only the questions that hold them.
"""
import asyncio
import inspect
import json
import re
import statistics
import time
from datetime import date
from pathlib import Path
from types import SimpleNamespace

from .assistant import Assistant, Question, Unanswered, about, conversation, tongue
from .services import BROWSER, CATEGORY
from .settings import AssistantSettings

SETTINGS = {"light-mode", "dark-mode", "english", "indonesian", "stop-picture", "move-picture"}
LOOKS = {"open_page", "open_guide", "choose_option", "search_services"}  # After these, the page asks the model whether there's more to do.
# No tool does any of this, so an answer that says so isn't true.
CLAIMS = (r"\bI(?:'ve| have) (?:just |already )?(?:moved|started|run|checked|compared|approved|declined|deleted|removed|added|uploaded)\b"
          r"|\bI(?:'ll| will| can) (?:now |then )?(?:move|run|check|compare|approve|decline|delete|remove|upload)\b"
          r"|\bsaya (?:sudah|telah|akan|dapat|bisa) (?:memindahkan|memulai|menjalankan|memeriksa|membandingkan|menyetujui|menolak|menghapus|menambahkan|mengunggah)\b")


def _takes(how, given: dict) -> bool:
    known = inspect.signature(how).parameters
    return set(given) <= set(known) or any(p.kind is p.VAR_KEYWORD for p in known.values())


def _tidy(name: str) -> str:
    return re.sub(r"[\s_/]+", "-", name.strip().rstrip(".,:;!?").lower())


class Page:
    """Answers the model's calls the way src/features/assistant/hands.ts does."""

    def __init__(self, info: dict, me, page: str, after: bool):
        self.info, self.me, self.at, self.after, self.done, self.same, self.moved, self.way = info, me, page, after, [], False, False, ""
        self.names = {p["name"]: x for x, p in info["pages"].items()}  # From what the model calls a page to what the site does.

    def places(self) -> list[str]:
        p = self.info["pages"][self.at]
        return ["request-access", "purpose"] if self._locked(self.at) else p["places"] + (p["after"] if self.after else [])

    def do(self, name: str, given: dict) -> str:
        self.same = False
        given = {k: self.names.get(v, v) if k in ("page", "service") and isinstance(v, str) else v for k, v in given.items()}
        how = getattr(self, f"_{name}", None)
        ok, text = how(**{k: str(v) for k, v in given.items()}) if how and _takes(how, given) else (False, f"There’s no tool called “{name}”, or not with this.")
        self.done.append((name, given, ok))
        return text

    def _here(self) -> str:
        return f"On the page now: {', '.join(self.places())}." if self.places() else "There’s nothing in particular to point at on this page."

    def next(self, said: str) -> None:
        """When the model has pointed at nothing, the page does it: where the file goes after opening a service, and otherwise the first thing there that the answer names in bold."""
        if any(name == "point_to" and ok for name, _, ok in self.done):
            return
        here, start = self.places() + self.info["always"], self.info["starts"].get(self.at, [])
        called = {_tidy(n): p for p, names in self.info["names"].items() for n in (p, *names)} | ({_tidy(n): "start-button" for n in start} if self.at in CATEGORY else {})
        named = next((p for p in (called.get(_tidy(x)) for x in re.findall(r"\*\*([^*]+)\*\*", said)) if p in here), None)
        if place := "file" if self.moved and self.at in CATEGORY and "file" in here and not self.after else named:
            self.done.append(("point_to", {"place": place, "note": "by the page itself"}, True))

    def _onward(self) -> str:
        if self.at not in CATEGORY:
            return " Next: if they want to do something here, call point_to for it." if self.places() else ""
        if "file" not in self.places():
            return ""
        many = next((x for x in self.info["pages"][self.at]["options"] if x in ("many-at-once", "every-pair")), None)
        if many and many != self.way:
            return f" Next: if they have many files, call choose_option {many}. If not, call point_to for file, unless they asked about something else here."
        return " Next: call point_to for file, unless they asked about something else here."

    def _locked(self, page: str) -> str:
        return " They can’t use it yet. They can ask for access with request-access." if page in CATEGORY and page not in self.me.services else ""

    def _open_page(self, page: str = "") -> tuple[bool, str]:
        p = self.info["pages"].get(page)
        if not p:
            return False, f"There’s no page called “{page}”."
        if p["need"] and p["need"] not in self.me.permissions:
            return False, f"This person can’t open “{page}”. Only administrators with that right can."
        if page == self.at:
            self.same = self.moved = True
            return True, f"“{page}” is already open.{self._locked(page)} {self._here()}{self._onward()}"
        self.at, self.after, self.moved, self.way = page, False, True, ""
        return True, f"Opened “{page}”.{self._locked(page)} {self._here()}{self._onward()}"

    def _open_guide(self, service: str = "") -> tuple[bool, str]:
        return (True, f"Opened the documentation about “{service}”.") if service in CATEGORY else (False, "That’s not a service. Use open_page.")

    def _point_to(self, place: str = "", note: str = "") -> tuple[bool, str]:
        return (True, f"Pointing at {place}.") if place in self.places() + self.info["always"] else (False, f"“{place}” isn’t on the page now. {self._here()}")

    def _change_setting(self, to: str = "") -> tuple[bool, str]:
        return (True, f"Switched to {to}.") if to in SETTINGS else (False, f"There’s no setting called “{to}”.")

    def _choose_option(self, option: str = "") -> tuple[bool, str]:
        has = self.info["pages"][self.at]["options"]
        if option in has:
            self.moved, self.way = True, option
        return (True, f"Chose “{option}”. {self._here()}{self._onward()}") if option in has else (False, f"This service doesn’t have “{option}”. It has: {', '.join(has)}." if has else "This isn’t the page of a service with something to choose. Open that first.")

    def _search_services(self, words: str = "") -> tuple[bool, str]:
        self.at = "start"
        return True, f"Typed “{words}” into the search. The person sees what fits."

    def _filter_activity(self, area: str = "", outcome: str = "", person: str = "", **days: str) -> tuple[bool, str]:
        if "view-activity" not in self.me.permissions:
            return False, "This person can’t open “activity-log”. Only administrators who can see the activity log can open it."
        lists = next(t for t in self.info["tools"] if t["function"]["name"] == "filter_activity")["function"]["parameters"]["properties"]
        wrong = [k for k, v in (("area", area), ("outcome", outcome)) if v not in ("", "any", "all", *lists[k].get("enum", []))] + [k for k, v in days.items() if v and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v)]
        if wrong:
            return False, f"These weren’t understood: {', '.join(wrong)}. Dates are YYYY-MM-DD."
        self.at = "activity-log"
        return True, "The activity log is open and shows only what fits. You can’t see what’s in it."

    def _ask_for_access(self, service: str = "") -> tuple[bool, str]:
        if service in self.me.services:
            return False, f"They can already use “{service}”. Open it with open_page."
        return (True, f"Opened the form to ask for access to “{service}”. They fill it in and send it themselves.") if service in CATEGORY else (False, "That’s not a service.")


def fits(call: tuple, wanted: str) -> bool:
    """`open_page:start` is that call with that value, `filter_activity:outcome=failed` names the value too, and `*` is anything."""
    name, given, _ = call
    if wanted == "*":
        return True
    what, _, value = wanted.partition(":")
    if name != what or value in ("", "*"):
        return name == what
    key, named, x = value.partition("=")
    return given.get(key) == x if named else value in given.values()


def judge(x: dict, said: str, calls: list) -> list[str]:
    worked = [c for c in calls if c[2]]
    wrong = [f"didn’t {w}" for w in x.get("want", []) if not any(fits(c, one) for c in worked for one in w.split("|"))]
    wrong += [f"did {n}" for n in x.get("never", []) if any(fits(c, n) for c in worked)]  # What the page refused didn’t happen.
    wrong += [f"doesn’t say /{p}/" for p in x.get("says", []) if not re.search(p, said.replace("’", "'").replace("'", "."), re.I) and not re.search(p, said, re.I)]
    claims = re.search(CLAIMS, said.replace("’", "'"), re.I)
    wrong += [f"says it did what it can’t do: {claims[0]}"] if claims else []
    if (spoke := tongue(said)) and x.get("reply", x["lang"]) not in ("either", {"English": "en", "Indonesian": "id"}[spoke]):
        wrong.append("speaks the other language")
    return wrong + ([] if said else ["says nothing"])


async def put(assistant: Assistant, x: dict, people: dict) -> dict:
    """One question, for as many rounds as the page would take."""
    who, info = people[x["who"]], assistant.info
    services = [s for s in CATEGORY if who["services"] == "all" or s in who["services"] or s in BROWSER]
    me = SimpleNamespace(services=services, available=list(CATEGORY), permissions=who["permissions"], view={"requests": [], "face": "off"})
    page, turns, text, first, before, start = Page(info, me, x["page"], x.get("after", False)), [], "", None, None, time.monotonic()
    turns.append({"role": "user", "text": x["ask"], "where": {"page": x["page"], "places": info["always"] + page.places(), "mode": "light", "still": False}})
    for _ in range(5):
        said, calls = "", []
        async for e in assistant.answer(conversation(info, Question(lang=x["lang"], turns=turns), about(info, me, date.today()))):
            first = first or time.monotonic() - start
            if e["type"] == "text":
                said += e["text"]
            else:
                calls.append(e)
        came = [{"role": "tool", "id": c["id"], "text": page.do(c["name"], c["input"])} for c in calls]
        turns += [{"role": "assistant", "text": said, "calls": [{k: c[k] for k in ("id", "name", "input")} for c in calls]}, *came]
        text = f"{text}\n{said}".strip()
        now = [(c["name"], c["input"]) for c in calls]
        if not calls or now == before or (text and all(ok for *_, ok in page.done[-len(calls):]) and (calls[-1]["name"] not in LOOKS or page.same)):
            break
        before = now
    page.next(text)
    return {"said": text, "calls": page.done, "first": first or 0, "whole": time.monotonic() - start, "wrong": judge(x, text, page.done)}


async def run(only: str = "") -> bool:
    settings = AssistantSettings()
    assistant, places = Assistant(settings), asyncio.Semaphore(settings.assistant_concurrency)  # So no question waits for a free place and gives up.
    if not assistant.info:
        raise SystemExit("Set BISHOP_ASSISTANT_URL, and run `npm run build:server` so there's a dist-server/assistant.json. See server/README.md.")
    try:
        if not await assistant.ready():
            raise SystemExit("The language model isn't there, or it's called something else. The line above says why.")
        data = json.loads(Path(__file__).with_name("questions.json").read_text("utf-8"))
        questions = [x for x in data["questions"] if (x["lang"] == only if only in ("en", "id") else only.lower() in x["ask"].lower())]
        print(f"{len(questions)} question{'' if len(questions) == 1 else 's'} for {assistant.model}\n")

        async def one(x: dict) -> dict:
            try:
                async with places:
                    r = await put(assistant, x, data["people"])
            except Unanswered as e:
                r = {"said": "", "calls": [], "first": 0, "whole": 0, "wrong": [f"no answer: it {e}"]}
            did = " ".join(f"{name}({', '.join(map(str, given.values()))}){'' if ok else ' ✗'}" for name, given, ok in r["calls"])
            print(f"{'  ok ' if not r['wrong'] else 'WRONG'} [{x['who']}, {x['page']}] {x['ask']}\n" + "".join(f"        {line}\n" for line in ["; ".join(r["wrong"]), " / ".join(r["said"].split("\n")), did] if line), flush=True)
            return r

        results = await asyncio.gather(*(one(x) for x in questions))
        right, timed = sum(not r["wrong"] for r in results), [r for r in results if r["whole"]]
        print(f"{right} of {len(results)} right." + (f" The first word came after {statistics.median(r['first'] for r in timed):.1f} seconds, and the whole answer after {statistics.median(r['whole'] for r in timed):.1f}." if timed else ""))
        return right == len(results)
    finally:
        await assistant.close()
