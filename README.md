# Bishop

An internal web portal for identity checks. Staff sign in, upload a photo, recording or scanned document, and get a clear answer from the AI engines behind it: do two faces match, is this a live person, was this image edited?

Bishop gives the answer. The decision stays with the person.

> **This is the engraved theme (0.13.0-engraved.2), not the main version.** Everything is drawn with fine lines, like the pattern on a banknote or in a passport: the lines run in violet, wine, brick and ochre, part around a turned chess bishop and change with the answer to a check. In dark mode it's the same print under a UV lamp, where glowing lines show up that daylight hides.
>
> It hasn't been tried with real engines, or in Safari or Firefox.

![Bishop's start page](docs/pictures/start.png)

- **For staff:** 18 checks and tools in one place, with an explanation of what each result means and what it doesn't
- **Full face check:** one photo goes through finding and cropping the face, quality, a live-person check and matching, one after the other
- **Help on the page:** a tour that people can take or leave, and **Ask Bishop**, an assistant that explains things and opens the right page. The assistant is off until a super administrator turns it on
- **For administrators:** roles, access requests, an access review, usage figures and a full activity log
- **In English and Indonesian**, in light and dark, for desktop and wide screens

## What it can do

| Group | Services |
|---|---|
| Face | Face matching, in-house and external face search, face detection, spoof detection, liveness comparison |
| Voice | Voice liveness |
| Signature | Signature extraction |
| Content screening | Explicit content, sensitive area crop, manipulated media |
| File tools | Enhance, crop, quality check, file to text code |
| Model tools | Decision model test, signature simulation, model registry |

Crop and file to text code run on the person's own computer. The quality check uses face detection and the decision model, for people with access to them, and measures on the person's own computer for everyone else. The others send the file to an engine. **This repository doesn't contain the engines.** Bishop reaches them through a connector that you write (see [Connecting your own systems](#connecting-your-own-systems)).

![A finished full face check](docs/pictures/result.png)

## Try the demo

The demo needs no server or database. It runs on sample data in the browser and sends nothing anywhere.

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run build
```

Then open `dist/index.html` in Chrome or Edge (version 111 or newer). For live reloading while you work, use `npm run dev`.

Sign in with one of these accounts. The password is always `bishop`.

| Username | Role | Shows |
|---|---|---|
| `sari.w` | Analyst | Some services, and asking for access to more |
| `budi.s` | Administrator | Every service, access requests, the activity log and usage |
| `rina.k` | Super administrator | Everything, including users, roles and documentation |
| `tri.h` | None yet | What a new person sees, with the tour |

The people and accounts are made up, and so are the results. Nobody in the photos exists: they were made with AI.

## Run it with the server

You need Python 3.11 or newer and an empty PostgreSQL database (14 or newer, UTF-8). This example uses made-up engines and a demo sign-in, so it's only for your own computer.

```bash
npm run build:server

cd server
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt

export BISHOP_DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE
export BISHOP_SECRET_KEY=$(python -m bishop new-key)
export BISHOP_DIRECTORY=bishop.demo:DemoDirectory
export BISHOP_ENGINES=bishop.demo:DemoEngines
export BISHOP_DEMO=yes BISHOP_COOKIE_SECURE=no

python -m bishop migrate
python -m bishop add-manager rina.k "Rina Kartikasari"
uvicorn bishop.app:app --port 8000
```

Open <http://localhost:8000> and sign in as `rina.k` with the password `bishop`. All settings are in [server/README.md](server/README.md#settings). **Ask Bishop** needs the address of a language model: see [The assistant](server/README.md#the-assistant).

## How it fits together

```mermaid
flowchart LR
  B[Browser<br>React pages] --> S[Bishop server<br>FastAPI]
  S --> P[(PostgreSQL<br>users, roles, log)]
  S --> C[Your connector]
  C --> D[Company sign-in]
  C --> E[AI engines]
```

- **Pages:** React 19, TypeScript, Vite and Tailwind CSS. Fonts and pictures are part of the build, so nothing is fetched from outside.
- **Server:** Python and FastAPI. It checks every permission, passes files to the engines and writes the activity log.
- **Database:** PostgreSQL, in a schema of its own called `bishop`.

| Path | Holds |
|---|---|
| `src/features/` | The pages, one folder per area |
| `src/ui/`, `src/art/` | Shared components, and everything drawn in lines |
| `src/data/`, `src/i18n/` | Services, guides and every visible text in both languages |
| `src/api/` | The contract between pages and data, with a server version and a demo version |
| `src/config.ts` | Upload limits, thresholds and names |
| `server/bishop/` | The server and its database tables (`schema.sql`) |
| `server/tests/` | The server's tests |
| `brand/` | The logo as files |

## Connecting your own systems

Bishop needs two Python classes from you: one that signs people in, and one that calls the engines. [`server/bishop/ports.py`](server/bishop/ports.py) defines both, and [`server/bishop/demo.py`](server/bishop/demo.py) is a working example.

Keep addresses, keys and passwords in environment variables, never in this repository.

## Privacy and security

- Faces, voices and signatures are personal data, and many countries have extra rules for them. Check what applies to you, and test your engines well, before Bishop is used on real people.
- Bishop doesn't keep the files people check. It passes photos enrolled for face search, and model files, to the systems that store them.
- Access is read from the database on every request, so a change works at once.
- The activity log records who did what and when, never what a check found. The server's own database account can't change or delete entries.
- ID numbers are hidden until someone opens one, and that is logged first.
- Signing in by face is optional and off by default. Read [Signing in by face](server/README.md#signing-in-by-face) before you switch it on.

## Tests

```bash
npx tsc --noEmit

cd server
pip install -r requirements-dev.txt
BISHOP_TEST_DATABASE_URL=postgresql://postgres@localhost/bishop_test python -m pytest
```

Use a separate, empty database with `test` in its name. **The tests delete the `bishop` schema in it.** There are no automated tests for the pages in this repository.

## Going live

[server/README.md](server/README.md) covers [OpenShift](server/README.md#running-it-on-openshift) and has a [checklist](server/README.md#before-going-live). [docs/pages.md](docs/pages.md#before-going-live) lists what still has to be confirmed on the pages, such as the result guides and thresholds.

## Branches

| Branch | Holds |
|---|---|
| `main` | The main look, with pictures made of digits (0.13.2) |
| `pixel-theme` | Another look on 0.13.0: everything in squares |
| `fluid-theme` | Another look on 0.13.0: jade and orchid ink in water |
| `3d-theme` | Another look on 0.13.0: a marble chessboard on which the bishop moves from page to page |
| `engraved-theme` | **This branch.** Another look on 0.13.0: engraved lines, as on a banknote |
| `wood-theme` | An earlier look, 0.10.1: a marble bishop on oak, and on walnut in dark mode |
| `assistant-prototype` | The first trial of **Ask Bishop**, on 0.12.0 |

`main` is the version to start from. The four other looks on 0.13.0 have its bug fixes and its quality check, but not the pages that explain how the models work. `wood-theme` and `assistant-prototype` are earlier versions, kept as they were.

## More to read

- [docs/pages.md](docs/pages.md): how the pages work, the design and the reasons behind it
- [server/README.md](server/README.md): settings, commands, rules and deployment
- [image-prompts.md](image-prompts.md): prompts for the pictures and the example photos

## License

[MIT](LICENSE). The fonts and packages that the build downloads keep their own licenses.
