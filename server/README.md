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
| `BISHOP_SECRET_KEY` | required | Locks hidden ID numbers and the photos for signing in by face. Every worker needs the same one. Make it with `python -m bishop new-key` |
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

The import file:

    {
      "roles": [{"name": "Voice desk", "description": "", "services": ["voice-liveness"], "permissions": []}],
      "users": [{"username": "a.person", "displayName": "A Person", "createdAt": "2025-01-31T08:00:00+07:00", "lastSignInAt": null, "roles": ["Voice desk"]}],
      "switchedOff": ["image-enhancer"]
    }

Services are the names in `bishop/services.py`. Permissions are `manage-users`, `review-requests` and `view-activity`.

## Signing in by face

It uses the same face engines as the checks, engine 1, so the connector needs nothing new. It's off by default. Before you set `BISHOP_FACE_SIGN_IN=yes`:

- **Ask whoever is responsible for privacy.** Bishop would keep a photo of each person's face, and a face is specific personal data under Indonesia's personal data protection law.
- **Try the match limit and the spoof check with your own staff and cameras.** With both at their starting values, nobody has measured how often a stranger gets in or a colleague is turned away. A spoof check on one photo can be fooled, so treat this as a convenience and not as extra security.
- **Serve Bishop over https.** Browsers don't allow the camera otherwise. If there's a proxy that sets its own `Permissions-Policy` header, it has to allow `camera=(self)`.

How it's kept safe:

- It never uses the in-house face search list. Whoever can add people to that list could otherwise add their own face under someone else's name, and sign in as them.
- Someone turns it on after signing in with their password, and gives that password again with the photo. The spoof check has to see a live person.
- It works only on the computer and in the browser where it was turned on. Up to 5 people can share one computer.
- A photo is compared only with the people who turned it on at that computer. It takes the password again after 5 faces in a row that don't match, and after 14 days.
- People with `manage-users` always need their password.
- The photo is encrypted with `BISHOP_SECRET_KEY` in the table `face_sign_ins`. It's deleted when the person turns this off, when their account is turned off, or after 90 days without their password. A new secret key means everyone has to turn it on again.
- The person is told only that they weren't recognized. The activity log also says if the photo didn't show a live person.
- Setting it back to `no` stops it at once but keeps the photos. To delete them, run `DELETE FROM bishop.face_sign_ins`.

If your computers have Windows Hello or a fingerprint reader, passkeys are a safer way to do the same: the face never leaves the computer. That isn't built here.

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
- Decide about signing in by face, and leave it off until then.
- Allow request bodies up to 210 MB in that proxy, or lower the limits in `src/config.ts`. A large upload still has to arrive before the network's own cut-off.
- Give the container a writable temporary folder. Uploads over 1 MB wait there while a check runs and are deleted afterwards.
- Give `BISHOP_UPLOAD_DIR` room for a few model uploads and downloads at once, at up to 2 GB each. An upload doesn't start if there isn't enough space.

## Good to know

- The activity log is kept in full, with nothing deleted. Look at this when the number of users grows or the table gets large. The server's own account can't delete entries, so a clean-up would be a separate job run by the owner of the schema.
