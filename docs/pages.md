# How Bishop's pages work

The details behind the pages: their design, their behavior and the reasons for both. Paths are from the project's main folder. Start with the [README](../README.md).

There are two builds of the same pages.

| Build | Command | What it is |
|---|---|---|
| Demo | `npm run build` | `dist/index.html`, one file on sample data. Opens without a server and sends nothing anywhere. |
| Server | `npm run build:server` | `dist-server/`, for the server in `server/`. Holds no sample data. |

Run `npm install` first. For live reloading, use `npm run dev` (demo) or `npm run dev:server` (needs the server on port 8000).

## Demo accounts

The password is `bishop` for all of them.

| Username | Role | Shows |
|---|---|---|
| `sari.w` | Analyst | Some services, and asking for more |
| `budi.s` | Administrator | Every service, access requests, the activity log and usage |
| `rina.k` | Super administrator | Everything, including users, the access review, roles, service switches and writing documentation |
| `tri.h` | None yet | A first sign-in with only the file tools |
| `dodi.r` | Not set up | A correct password without a Bishop account |
| `dewi.a` | Turned off | An account that has been disabled |

The **Demo** button chooses the next result, switches account, resets the data and opens the design system page.

## Light and dark

Oak is the light mode and walnut is the dark one. Bishop starts in whichever the person's computer uses, and the sun or moon in the top bar changes it. The choice stays in that browser.

- `src/index.css` holds the colors. A part of the page takes them from what it stands on: paper, a yellow box, dark wood or one of the faces. So use `--ink`, `--paper` or `--strong` in new pages rather than a fixed color, and both modes follow.
- `src/first-paint.js` sets the mode before anything is drawn, so a dark screen never flashes white. The server build loads it as a file, because the server allows no scripts inside the page.
- The meanings are the same in both: blue is yes, orange is no, and yellow only ever means that a person needs to look.
- Headings are in Ysabeau Office, and everything else, with the name Bishop, is in Hanken Grotesk. Both are part of the build, so nothing is fetched from outside. User names appear in the heading typeface in lists, because a capital I and a small l look alike in the other one.

## Where things are

| Path | Holds |
|---|---|
| `src/config.ts` | Upload limits, engine and liveness setting names, suggested search categories, thresholds, product name, time zone, the access request switch |
| `src/index.css` | Design tokens: colors, type, and the two faces |
| `src/art/pictures/` | Pictures on the start page and the faces. Replace one by giving the new file the same name. A missing one is drawn instead. Prompts and shapes are in `image-prompts.md` |
| `src/data/keywords.ts` | Extra words people can search for, in both languages. Small words such as "is this a" are ignored (`src/features/catalog/find.tsx`) |
| `src/ui/` | Reusable components and the logo (`Brand.tsx`) |
| `brand/` | The logo as files, for documents and slides. Use the `small` ones below about 48 pixels. If you change it, change `Brand.tsx` and the tab icon in `index.html` too |
| `src/features/` | One folder per area: sign-in, start page, services, admin, docs |
| `src/i18n/dict.ts` | Every visible string, English and Indonesian side by side |
| `src/data/` | Service names, descriptions, what each service is for (`purposes.ts`), how to read its result (`guides.ts`), and the team and contact on the About page |
| `src/api/types.ts` | The contract between the pages and the data |
| `src/api/http.ts` | That contract, answered by the server |
| `src/api/mock/` | That contract, answered with sample data (demo only) |
| `server/` | The server. See `server/README.md` |

## Reading many scores at once

The pages that check many photos show how the scores are spread out, which results are close calls, and, once someone adds the
right answers, how many mistakes each threshold would make. It all happens in the browser (`src/lib/scores.ts` and
`src/features/service/Insights.tsx`): no extra requests, and neither the answers nor the counts are saved. Right answers can be read from
file names (`ayu-1`, `ayu-2`), from one folder per person or type in a ZIP, or marked by hand. Moving the handle never changes a real setting.

When every pair in a set is compared, a pair counts as unclear between `pairUnclear` in `src/config.ts` (0.40) and the match threshold, as it does for two photos. Set it to the value your face engine uses.

## Undoing a decision on access

Whoever approved or declined a request can undo it from the same card for ten minutes. The request goes back in the queue, the access it gave is taken away, and both steps stay in the activity log. After that, or if someone else decided, access is changed under Users.

## Using a result in another check

A photo or a result can go straight to another check, without saving it first. The window lists the checks that person can use and that take a picture, and nothing is checked until they start it there. The picture waits in memory only (`src/lib/carry.ts`), so a reload loses it.

A picture that was cropped or enhanced can't go to spoof detection, liveness comparison or manipulated media. Those judge the original photo, and a changed one could get a wrong answer.

## When an engine has a problem

A notice appears on the service's page, in the lists and on the usage page, before anyone uploads a file. It never blocks the service. `server/README.md` says when it appears.

## Usage and access review

- **Usage** (under Activity log, for people who can see the log) counts checks, people, engine failures and unusable files, by service and department. A bulk check counts once. A failure is an engine that gave no answer. A photo without a face is an unusable file, not a failure.
- **Access review** (under Users, for people who manage users) lists every role and extra service someone has, with the last time they used it. It starts with what went unused for 90 days. Roles that let someone manage Bishop can't be removed there, because the log can't show whether they're needed.

## Signing in by face

Optional, and only after someone turns it on from the menu under their name. They agree, take a photo and give their password. From then on, that computer offers **Sign in with your face**. The demo shows all of it, but it doesn't really check a face or keep the photo. On the server it's off until you switch it on: read *Signing in by face* in `server/README.md` first.

## Documentation people write themselves

Super administrators (anyone who can manage users) see **Add page** on the Documentation page. A page is general, or about one service: it's then listed under that service's guide and also appears in the guide that opens beside a photo or a result. The guides that come with Bishop stay in `src/data/`.

- A page can be written in English, Indonesian or both. A page in one language is shown to everyone, with a line that says so.
- The buttons above the text add plain signs: `## ` for a heading, `- ` and `1. ` for lists, `**bold**`, and `[words](https://address)` for a link. Text pasted from a document works too. `src/lib/written.ts` reads them, and nothing is ever treated as HTML.
- Publishing, changing and deleting a page are in the activity log. The text itself isn't.
- Pages hold text only, up to 20,000 characters in each language. Pictures and attached files aren't supported.

## Motion

The movement follows the mark: two faces meet. The large opening plays once after signing in. When two photos are compared, the faces stop as far apart as the photos are unlike. It's CSS plus `src/lib/motion.ts`, with no animation library. `--pace` in `src/index.css` sets the speed of all of it.

- Nothing waits for an animation. Results and buttons work at once. The one exception is a change of page, which ignores clicks for a fifth of a second while one page blends into the next.
- Signing in and out blend more slowly, in just under half a second. After signing in, by password or by face, Bishop greets the person by name for one second ("Welcome, Sari"). A click or a key goes straight on. Change `HOLD` in `src/features/auth/welcome.ts` to make it longer or shorter.
- A window that closes fades out together with the dimmed page behind it, while the page is already in use. Inside a window, use `inWindow` when a change makes it taller or shorter.
- Moving dots mean one thing: an engine is working right now (`src/ui/Dots.tsx`). They start once the file has reached the engine and stop when it answers. They're printed in the two answer colors, which drift apart while the answer isn't known and turn white where they line up. On photos the light moves toward the answer, on documents it reads down the page, on recordings it follows the sound, and in bulk checks it's the progress bar. Tools that run in the browser don't use them.
- A score never counts up, because a half-counted score is a wrong one. Only its bar moves.
- Entrances play once each time the site is opened, since people do many checks a day.
- People who have asked their computer for less motion get none. The dots stand still for them. Browsers without page transitions change page at once.

## Services that aren't shown

Face attributes, voice verification, voice identification and signature check have screens but no engine yet.
They are marked `later` in `src/data/services.ts` and hidden in both builds. To add one, remove that mark, add the service to
`server/bishop/services.py`, and answer it in `ports.py` and `checks.py`. A test fails if the two lists differ.

## Before going live

- The terms (`termsLead` to `terms4Body` in `dict.ts`) are an example, in both languages. Have them approved by whoever is responsible in your organization.
- Add the team and a contact to `src/data/about.ts`. Until then, the About page leaves those parts out.
- Find out which end of the voice liveness score means a live speaker, with recordings you know, then set `voiceLiveEnd` in `src/config.ts`. Until then the page says it isn't confirmed.
- Confirm the explanations, result guides, thresholds and upload limits with whoever runs the engines.
- Work through the checklist in `server/README.md`.
