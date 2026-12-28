# Bishop server

Python (FastAPI) and PostgreSQL. It signs people in, checks every permission, passes files to the engines and keeps the activity log.
It doesn't keep the files people check. Enrolled photos and model files are passed on to the systems that store them.
What Bishop itself stores is in a `bishop` schema of its own, so existing tables are not touched.

## Try it with made-up engines

You need Python 3.11 or newer and an empty PostgreSQL database (14 or newer, with UTF8 encoding). Run `npm run build:server` in the project folder first, then here:

    python -m venv .venv && . .venv/bin/activate
    pip install -r requirements.txt
    export BISHOP_DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE
    export BISHOP_SECRET_KEY=$(python -m bishop new-key)
    export BISHOP_DIRECTORY=bishop.demo:DemoDirectory BISHOP_ENGINES=bishop.demo:DemoEngines
    export BISHOP_DEMO=yes BISHOP_COOKIE_SECURE=no
    python -m bishop migrate
    python -m bishop add-manager rina.k "Rina Kartikasari"
    uvicorn bishop.app:app --port 8000

Open http://localhost:8000 and sign in as `rina.k` with the password `bishop`. The demo sign-in accepts anyone with that password,
so it refuses to load unless `BISHOP_DEMO=yes`.

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `BISHOP_DATABASE_URL` | required | PostgreSQL address |
| `BISHOP_SECRET_KEY` | required | Locks hidden ID numbers and the keys for signing in by face. Every worker needs the same one. Make it with `python -m bishop new-key` |
| `BISHOP_DIRECTORY` | required | Your sign-in class, as `module:Class` |
| `BISHOP_ENGINES` | required | Your engines class, as `module:Class` |
| `BISHOP_SESSION_MINUTES` | 60 | A session ends this long after sign-in, used or not |
| `BISHOP_ENGINE_CONCURRENCY` | 4 | Engine calls at once, **per worker** |
| `BISHOP_ENGINE_TIMEOUT` | 90 | Seconds before an engine call is given up |
| `BISHOP_UPLOAD_DIR` | a temporary folder | Where model files wait while they upload or download. Every worker must see the same folder |
| `BISHOP_MODEL_MB` | 2048 | The most one model version may hold. Change `limits.model` in `src/config.ts` to match |
| `BISHOP_REGISTRY_TIMEOUT` | 600 | Seconds before storing or fetching a model version is given up |
| `BISHOP_FACE_SIGN_IN` | no | Set to `yes` to let people sign in by face. Read the section below first |
| `BISHOP_FACE_MATCH` | 0.7 | How alike two faces must be, from 0 to 1 |
| `BISHOP_FACE_DAYS` | 14 | How many days a face works after someone last used their password |
| `BISHOP_ASSISTANT_URL` | none | The address of your language model, ending in `/v1`. Without one there's no assistant, and nobody can turn it on. Read the section below first |
| `BISHOP_ASSISTANT_MODEL` | the first one offered | The model's name, as that address calls it |
| `BISHOP_ASSISTANT_KEY` | none | The key for that address, if it needs one |
| `BISHOP_ASSISTANT_OPTIONS` | `{}` | JSON that's sent along with every question, over the defaults at the top of `bishop/assistant.py` |
| `BISHOP_ASSISTANT_CONCURRENCY` | 8 | Questions answered at once, **per worker** |
| `BISHOP_TIME_ZONE` | Asia/Jakarta | Decides when an end date has passed |
| `BISHOP_STATIC_DIR` | ../dist-server | Where the built pages are |
| `BISHOP_COOKIE_SECURE` | yes | Set to `no` only for plain http on your own machine |

## Commands

| Command | Does |
|---|---|
| `python -m bishop migrate` | Creates missing tables, indexes and services. Safe at every deploy |
| `python -m bishop grant <database role>` | Lets the account the server runs as read and write, but not change the log. Run it after every `migrate` |
| `python -m bishop add-manager <username> "<name>"` | Makes someone a Super administrator. Use it for the first person |
| `python -m bishop import-users <file.json>` | Loads people and roles from the old system. For before go-live: running it again puts back the roles in the file |
| `python -m bishop new-key` | Prints a new secret key |
| `python -m bishop try-assistant` | Puts a list of real questions to the language model and says which ones it gets right. It needs no database |

The import file:

    {
      "roles": [{"name": "Voice desk", "description": "", "services": ["voice-liveness"], "permissions": []}],
      "users": [{"username": "a.person", "displayName": "A Person", "createdAt": "2025-01-31T08:00:00+07:00", "lastSignInAt": null, "roles": ["Voice desk"]}],
      "switchedOff": ["image-enhancer"]
    }

Services are the names in `bishop/services.py`. Permissions are `manage-users`, `review-requests` and `view-activity`.

## Signing in by face

It uses the same face engines as the checks, engine 1, so the connector needs nothing new. It's off by default. Before you set `BISHOP_FACE_SIGN_IN=yes`:

- **Ask whoever is responsible for privacy.** Bishop would keep a locked photo of each person's face in their own browser, and photos pass through the server and the engines at each sign-in. A face is specific personal data under Indonesia's personal data protection law.
- **Try the match limit and the spoof check with your own staff and cameras.** With both at their starting values, nobody has measured how often a stranger gets in or a colleague is turned away. A spoof check on one photo can be fooled, so treat this as a convenience and not as extra security.
- **Serve Bishop over https.** Browsers don't allow the camera otherwise. If there's a proxy that sets its own `Permissions-Policy` header, it has to allow `camera=(self)`.

How it's kept safe:

- It never uses the in-house face search list. Whoever can add people to that list could otherwise add their own face under someone else's name, and sign in as them.
- Someone turns it on after signing in with their password, and gives that password again with the photo. The spoof check has to see a live person.
- It works only on the computer and in the browser where it was turned on. Up to 5 people can share one computer.
- A photo is compared only with the people who turned it on at that computer. It takes the password again after 5 faces in a row that don't match, and after 14 days.
- People with `manage-users` always need their password.
- **The database holds no photos.** The server locks the photo with a key made for that person on that computer, and hands it to their browser, which keeps it in IndexedDB. The table `face_computers` holds only the key, itself locked with `BISHOP_SECRET_KEY`. Opening a photo takes all three.
- The browser sends the locked photo along with the new one at each sign-in. The server opens it, compares the two and keeps neither. The browser never decides, because it could be made to say yes, and a photo that was changed or swapped can't be opened.
- The key is deleted when the person turns this off, when their account is turned off, or after 90 days without a password sign-in. From then on nobody can open the photo, and the browser deletes it the next time Bishop's sign-in page opens there.
- Someone turns it on again after a new secret key, or after their browser's data was cleared. If your computers clear that at every sign-out, this feature isn't much use on them.
- The person is told only that they weren't recognized. The activity log also says if the photo didn't show a live person.
- Setting it back to `no` stops it at once but keeps the keys. To delete them, run `DELETE FROM bishop.face_sign_ins`.
- Versions before 0.12.0 kept the encrypted photos in the database. `migrate` deletes those. Backups made before then can still hold them.

If your computers have Windows Hello or a fingerprint reader, passkeys are a safer way to do the same: the face never leaves the computer. That isn't built here.

## The assistant

People ask in their own words, in a small panel over the page. The assistant answers in a sentence or two and works the page for them: it opens a service, points at the button they need, switches to dark mode or fills in a filter. The answers come from your own language model, at any address that speaks the OpenAI chat format and can call tools, such as vLLM. It takes two things to have it:

1. An address for the model, in `BISHOP_ASSISTANT_URL`. Whoever runs the server sets it.
2. The switch, under **Roles** in Bishop itself. Only super administrators, the people who may manage users and roles, see it and can change it. The server checks that too. It starts off, it's off or on for everyone, and it needs no restart. Every change is in the activity log. It's kept in the table `switches`: coming from 0.12.0, `migrate` makes that table. Run `grant` after it.

What it can do is a fixed list: open a page or a guide, point at something, change light, dark, language or the moving picture, choose a way of working or an engine, type in the search, fill in the filters of the activity log, and open the form to ask for access. Bishop's own page does each of these, on that person's screen and with that person's rights, after checking it against the list. Nothing on the list starts a check, sends or approves a request, or adds, changes or deletes anything. As soon as the person clicks something themselves, it leaves the page alone.

What the model gets to read:

- The instructions and the list, which the build makes from the site's own texts and writes to `dist-server/assistant.json`. So a changed guide is right here too after the next `npm run build:server`.
- The pages colleagues wrote under documentation, for services that are switched on. Up to 200,000 characters.
- What someone types, which page they're on, and which services and pages open for them.

What it never gets: photos, recordings, results, scores, file names, or who's asking. Numbers of nine digits or more are taken out by the page, and again by the server. Anything else that someone types does reach the model, and the panel asks them to leave out personal data.

Bishop doesn't store or log a conversation. It's only on that person's page, and a reload or signing out ends it. **See that the model's own server doesn't keep it either.** In vLLM, leave `--enable-log-requests` and `--enable-log-outputs` off.

**Starting the model.** For Qwen4 35B A3B, vLLM needs `--enable-auto-tool-choice --tool-call-parser qwen4 --reasoning-parser qwen4`. Without the first two, calls arrive as text and nothing happens on the page. The server's log then says so. The instructions take about 11,000 tokens, so `--max-model-len 65536` is plenty, and leaves more memory for answering several people at once. They're the same for everyone and come first, so keep prefix caching on: the model then reads them once instead of with every question. Another model works too, with its own parser. Bishop asks for short answers without long thinking (`enable_thinking: false`). A model that calls this something else needs its own value in `BISHOP_ASSISTANT_OPTIONS`.

**Before you switch it on**, put the list of questions to it, with the same settings:

    export BISHOP_ASSISTANT_URL=https://HOST/v1 BISHOP_ASSISTANT_MODEL=NAME
    python -m bishop try-assistant

There are 82, in English and Indonesian, as an analyst, an administrator and someone new would ask them (`bishop/questions.json`). For each one it prints what the model did and said, and what was wrong with it. Read a few answers yourself as well: it checks actions, a few words, the language, and whether an answer claims something the assistant can’t do. It doesn’t check whether a sentence is well put. A ✗ marks a call that the page refused. Where it says *by the page itself*, the model pointed at nothing, so the page showed where the file goes, or something that the answer names. Then try it by hand with two or three colleagues. Do the same after any change of model, start options or texts.

**When the model is away**, the button leaves the top bar within two minutes, and comes back by itself. Everything else works as before. The server's log says why, and never what anyone asked: the status the address answered with, a name it doesn't offer, or a certificate it doesn't trust. For a certificate from your own authority, set `SSL_CERT_FILE` to that authority's file. The address is asked directly and never through a proxy. On OpenShift, the pods have to be allowed to reach it.

## Running it on OpenShift

Bishop keeps nothing in a pod that another pod needs, so any pod can answer any request. No sticky sessions are needed.

- **User:** it runs as the random user OpenShift assigns, with no extra rights. Make the files in the image readable for group 0. Start it with `uvicorn bishop.app:app --host 0.0.0.0 --port 8080 --no-access-log`.
- **Route:** end TLS at the route (`edge`, or `reencrypt` if traffic inside the cluster has to be encrypted too), and set `insecureEdgeTerminationPolicy: Redirect`. Set the annotation `haproxy.router.openshift.io/timeout` to `300s`. The usual 30 seconds is too short for signing in by face when an engine is slow, because that sends nothing until it's done.
- **Address:** choose the final one before people start. Cookies and the locked photos belong to it, so after a change people turn on signing in by face again.
- **Secrets:** `BISHOP_DATABASE_URL` and `BISHOP_SECRET_KEY` go in a Secret, the same for every pod.
- **Set-up:** run `migrate` and `grant` as a Job with the schema owner's account, before the new version starts. The pods use the other account.
- **Folders:** mount an `emptyDir` on `/tmp` if the root file system is read-only. With more than one pod, `BISHOP_UPLOAD_DIR` needs a volume that all of them can write to (`ReadWriteMany`). With one pod, an `emptyDir` with enough room will do.
- **Probes:** use `GET /api/health` for readiness. It asks the database, so use a plain TCP check for liveness. Otherwise a short database problem restarts every pod.
- **Updates:** use the `Recreate` strategy, at a quiet moment. While old and new pods run side by side, a page from one can ask the other for files it doesn't have.
- **Limits per pod:** `BISHOP_ENGINE_CONCURRENCY` counts for each worker in each pod, so divide what the engines can take. Wrong passwords are counted in the database, but guesses sent at the same moment to different pods can add one try per extra pod.

## When a service is reported as having a problem

Everyone signed in can see this for the services they know about. Bishop works it out from the activity log and sends nothing to an engine for it.

- **Not working:** the last three checks within 15 minutes all got no answer. It clears with the next check that does, or after 15 minutes.
- **Slower than usual:** the last five single checks took at least 8 seconds and twice as long as usual, by the middle one. Usual is the last 30 days, and takes 20 checks to work out.
- If your engines can say whether they're up, add `health()` to your engines class (see `ports.py`). Bishop then asks at most once a minute.

## Rules the server keeps

- Access is read from the database on every request, so a change takes effect at once. Turning someone off ends their session.
- A wrong name and a wrong password get the same answer. After 5 wrong passwords in 5 minutes, a name has to wait.
- Extra access has no end date unless one is set, and works through the whole of its last day.
- Everyone who signs in can read the documentation. Only people with `manage-users` can add, change or delete pages. A page is stored as plain text and never shown as HTML. If two people change the same page, the second is told instead of overwriting the first.
- The start page's list of services someone uses most is counted from their own checks in the activity log. Nobody can ask for someone else's.
- The table `seen` keeps what someone has been shown once, such as the offer of a tour, so another computer doesn't show it again. It's names of offers and services only, at most 400 for each person, and nobody else can read them. Coming from 0.12.0, `migrate` makes this table. Run `grant` after it, as always.
- An example, with or without the tour, never reaches the server.
- The full face check is four ordinary checks, one after the other. Each has its own permission, its own place in the queue and its own line in the activity log.
- Usage is for people with `view-activity`, and the access review for people with `manage-users`. The review never takes away a role that carries a permission.
- Nobody can decide their own request, and there is always at least one active person who can manage users.
- ID numbers from the external search reach the page locked, showing three digits. Opening one is logged first, and works only for the person who searched, within an hour.
- A single check is logged before its result is sent. If the log can't be written, there is no result.
- Log entries can't be edited or deleted by the server's own database account.
- Model files go up in 5 MB pieces, and a piece that fails is sent again. Each person has one upload at a time. Cancelled uploads are removed at once, and abandoned ones when someone next starts one, once they're an hour old.
- A download is a whole version. Bishop fetches its files from the registry first, then sends them as one ZIP, once, and removes its copy.
- Putting a version in use is only a request if the registry needs someone else to approve it. Bishop never approves it. Every request comes from Bishop's one account, so the registry can't tell if someone approves their own. Bishop puts the person's name in the reason: approvers have to check it isn't theirs.
- The questions people ask the decision model aren't recorded, only that they asked.
- Model files are never opened or loaded. Some types can run code when they are.
- What people ask the assistant isn't recorded, and neither is that they asked. What it opens is subject to the same checks as a click: it can't get anyone past a right they don't have.

## Tests

    pip install -r requirements-dev.txt
    BISHOP_TEST_DATABASE_URL=postgresql://postgres@localhost/bishop_test python -m pytest

Use a separate, empty database with `test` in its name. **The tests delete the `bishop` schema in it.**

## Before going live

- Check that every engine address is a production one. Switch off any service without one, at the bottom of the Roles page, so nobody meets a page that can't work.
- Run `migrate` as the owner of the schema, and the server as a different database account, set up with `grant`.
- Leave `BISHOP_DEMO` unset and `BISHOP_COOKIE_SECURE` at its default. Serve Bishop over https only.
- Start uvicorn with `--no-access-log`, or searches for people's names end up in the server's own logs.
- Turn off response buffering in the proxy in front of `/api`. Results arrive line by line, and a blank line every 10 seconds keeps the connection open.
- Decide about signing in by face, and leave it off until then. The same goes for the assistant.
- Allow request bodies up to 210 MB in that proxy, or lower the limits in `src/config.ts`. A large upload still has to arrive before the network's own cut-off.
- Give the container a writable temporary folder. Uploads over 1 MB wait there while a check runs and are deleted afterwards.
- Give `BISHOP_UPLOAD_DIR` room for a few model uploads and downloads at once, at up to 2 GB each. An upload doesn't start if there isn't enough space.

## Good to know

- The activity log is kept in full, with nothing deleted. Look at this when the number of users grows or the table gets large. The server's own account can't delete entries, so a clean-up would be a separate job run by the owner of the schema.
