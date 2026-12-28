# How Bishop's pages work

The details behind the pages: their design, their behavior and the reasons for both. Paths are from the project's main folder. Start with the [README](../README.md).

This is the fluid look: two inks in clear water, jade from the left and orchid from the right, and a chess bishop that stands clear between them. The pages, the data and the server work as in every other look of Bishop.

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

Bishop starts in the mode the person's computer uses, and the sun or moon in the top bar changes it. The choice stays in that browser.

- `src/index.css` holds the colors. A part of the page takes them from what it stands on: paper, a yellow drop or the deep green of the camera. So use `--ink`, `--paper` or `--strong` in new pages rather than a fixed color, and both modes follow. The colors of the ink itself are in `src/art/inks.ts`.
- `src/first-paint.js` sets the mode before anything is drawn, so a dark screen never flashes white. The server build loads it as a file, because the server allows no scripts inside the page.
- The meanings are the same in both: green is yes, pink is no, and yellow only ever means that a person needs to look.
- Headings are in Ysabeau, and everything else is in Hanken Grotesk. In usernames the small l has a tail, because it looks like a capital I otherwise. Both fonts are part of the build, so nothing is fetched from outside.

## Two inks in clear water

One canvas lies behind the whole site, and all the ink is in it. The threads come from eight gray pictures of ink in water. The flow never carries the ink itself, because fine threads would blur within seconds. It carries where to look in the pictures. So the ink flows on and on without a loop, the pointer stirs it, and it stays sharp on every screen. The threads stream away from the form, and the cloud they belong to stays where it is. Around a photo they go round it instead.

| File | Does |
|---|---|
| `src/art/shapes.ts` | The outline of the bishop and of everything else the ink runs up to |
| `src/art/ink/`, `src/art/maps.ts` | The pictures of ink, and how the two halves are put together |
| `src/art/water.ts` | The flow and the picture, worked out on the graphics card |
| `src/art/stage.ts` | Which picture stands where on a page, how one turns into the next, and when the water rests |
| `src/art/inks.ts`, `src/art/dye.ts` | The colors of the ink in both modes and for each answer, in the water and over other things |
| `src/art/stream.ts` | The stream behind the full face check, which flows from the first step to the last |
| `src/art/pool.ts`, `src/ui/Pool.tsx` | The still picture, and a small one inside a page |
| `src/art/front.ts`, `src/lib/motion.ts` | The front of ink between two pages, and from light to dark |
| `src/ui/Water.tsx` | What a page uses to ask for a picture (`useWater`), and the button that stops the movement |
| `src/ui/Reading.tsx` | An engine at work: a thin line that passes over a photo |

- The space between the two inks is the bishop, and its edge on each side has the outline of a face. The logo has a cut in the bishop's head. The large picture leaves it out. Nothing is ever drawn inside the ink that looks like a face.
- A page says what it wants with `useWater`, and marks the place with `data-water`. Every picture has edges that no ink gets past, and it dissolves before it reaches them. Words always stand in clear water, so check that again when you move something.
- Photos of people are only shown where one is checked. They stand still, straight and sharp, and no ink ever lies on them.
- When two photos match, the inks run together around the bishop between them. When they don't, they stand apart. When the answer isn't clear, both are gray and a yellow drop hangs between them.
- The ink never stands still on its own. On every page that has some, a small button in the bottom right corner stops the movement (`src/lib/still.ts`), and the choice stays on that computer. For people who prefer less movement, everything stands still from the start. Nothing is drawn while the ink is out of view or the tab is in the background.
- Without a graphics card, as on many remote desktops, there's a still picture made from the same ink. The page goes by the name of what draws, and before the water shows it also times a few pictures that nobody sees. After that it checks about once a second: a computer that can't keep up gets a coarser flow, and one that's far too slow gets the still picture, until its tab is closed. The words never wait for the water longer than three seconds. Add `?water=on` to the address to see the flow anyway. Nothing moves in a tab that nobody sees.
- A page that isn't there and a service someone can't use have the bishop in gray (`src/ui/Quiet.tsx`). A list with nothing in it is only words.
- The ink is decoration. It isn't read out, no page needs it to make sense, and nothing ever waits for it.
- To replace a picture of ink, see `image-prompts.md`. A map is gray, 1440 by 856 pixels, drawn as if it stood on the left. The brighter a pixel, the thicker the ink: `255 * sqrt(d / 4.2)`, and `exp(-d)` is the light that comes through.

## Where things are

| Path | Holds |
|---|---|
| `src/config.ts` | Upload limits, engine and liveness setting names, suggested search categories, thresholds, product name, time zone, the access request switch |
| `src/index.css` | Design tokens: colors and type, and how the pages are laid out |
| `src/art/examples/` | The photos, signatures and the voice behind **Use an example**. How to replace them is in the README there |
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

## The start page

Under the search stands what matters to this person right now, in this order:

- **Answers to their requests.** When an administrator decides, the person sees it there for up to 14 days, with the end date or the reason. It goes away once they open the service or close the message (`src/lib/answers.ts`). What they've read is remembered on that computer only. While someone waits for a decision, Bishop looks again every minute, and a locked page they have open unlocks by itself.
- **People who wait for them**, if they decide on requests.
- **The services they use most:** up to four, by their own checks in the last 90 days. The server counts them in the activity log and shows them to nobody else. It takes two services before the list appears.
- **For new people,** how many services they can open and a link to *Your first day with Bishop*. That guide comes with Bishop (`src/data/firstDay.ts`), so keep it up to date when a page or a button it names changes.

## The full face check

One photo goes through four steps in a row, and each step gets what it needs from the ones before it (`src/features/full/`, at `/full-check`):

1. **Find the face** and crop it, with face detection.
2. **Check the quality** of the cropped face. The decision model answers a few yes-or-no questions about it, for everyone who can use that model, and the size is measured on the person's own computer. For the others, sharpness and brightness are measured there too. Someone can change the questions under **Settings**, or have the photo measured.
3. **Check for a live person,** with spoof detection. This step gets the whole photo, because the edges of a print or a screen give it away.
4. **Compare the faces,** with face matching, if there's a second photo.

It stops at the first step that doesn't pass, and says what to do about it. Someone can still go on from there, leave a step out, or change what each step gets under **Settings**. The standard is `full` in `src/config.ts`.

- Each step is an ordinary check of its own service, so the server needs nothing new, the same permissions count, and each step has its own line in the activity log. A step someone has no access to is left out, and the page says so.
- The photo rides along a stream of ink from step to step (`Way.tsx`), and the stream takes the color of each answer from left to right as it comes in: green passed, pink didn't, and yellow needs a person to look. It ends where the check stops.
- The live-person step comes before matching, so a photo of a screen stops there instead of being called the same person.

## The quality check

The page and step 2 of the full check judge a photo the same way (`src/lib/quality.ts`). What counts is the face, not the room behind it:

1. **Face detection** finds the face, and only the cut-out is judged. A photo without a face, such as a scan, is measured as a whole, and the page says that no face was found.
2. **The decision model** answers the questions in `full.questions` in `src/config.ts`. Yes has to mean that the photo is good, and `fix` is the advice that goes with a no. They always go to the model in the language of `full.askIn`, so the same photo gets the same answer whichever language the page is in. How large the face is gets measured in the browser, because a model sees a resized copy.
3. **Size, sharpness and brightness** are measured in the browser instead for people without access to the decision model, and when it doesn't answer. The page says so in the second case. The model's failure is in the activity log either way.

- The service is still open to everyone. Face detection and the decision model are ordinary checks with their own access and their own lines in the activity log, so the server needs nothing new.
- So a photo only stays on the computer for people who can use neither of the two. The line above the button says where the photo goes.
- To measure for everyone and leave the decision model out, set `full.quality` to `measure`.

## Showing people around

A tour that people can take or leave (`src/features/tour/`, words in `src/data/tour.ts`). It works the real page: everything but one part of the page goes under a dark veil, a note beside the opening says what it's for, and the button in the note does that step. People can also do each step themselves. Nothing is blocked while it runs, and Esc or the X ends it.

- **It's offered once,** in a small window on the start page: to people who are new, for a service they were just given, and for something new in Bishop. "No thanks" closes it for good. Someone who just goes on finds a new service as a line on the start page the next time, and if the window comes again for something else, it has that service too, so nothing is said in two places. The tour itself stays under **Show me around** in the menu under their name, and under **Show me with an example** in each service's guide.
- **What someone has been offered** is kept with their account, so another computer doesn't offer it again. In the database that's the table `seen`.
- **It runs an example.** Nobody in it exists. The answer is a ready one from the browser. Nothing goes to an engine, nothing is in the activity log, and the page and the result sheet both say that it's an example. **Use an example** on a check page does the same without the tour.
- **When you add something new,** put a line in `news` in `src/data/tour.ts`. Everyone who can use it is told once.
- **When a page or a button changes,** run the tour once. It finds things by the `data-place` marks on the page, and leaves out what isn't there.
- To do without all of it, set `tour` to `false` under `features` in `src/config.ts`.

## Work that isn't lost

- Results of a bulk check, changes in a form and running uploads are kept nowhere else, so Bishop asks before someone leaves them, and offers to download the results first. Once they've been downloaded, it doesn't ask. A page says that it holds such work with `useWork` (`src/lib/work.ts`), and `src/leaving.tsx` asks. The browser asks before the tab is closed.
- During a bulk check the browser's tab says how far it is, such as "18/55", and "Done" at the end if nobody was looking (`src/lib/title.ts`).
- When a session ends, people sign in again on top of the page, and what they typed, chose or found is still there (`src/features/auth/Again.tsx`). A check that's running goes on. Until then the page is covered. Only the same person can go on with it: for anyone else, Bishop starts again from the start page.

## Result sheet

**Result sheet** beside a result puts it on one page, to print, save as a PDF or copy as text: the answer in words, the scores, the files, the engine, who checked it and when, and a reference and a note if someone adds them (`src/features/service/Sheet.tsx`). It's made on the person's own computer, and Bishop keeps nothing of it. Results that are hidden on the page, such as explicit content, aren't on the paper either. Where the result is a file, people download that instead.

## Dates, lists and labels

- A date is a button that opens Bishop's own calendar (`DateField` in `src/ui/fields.tsx`), so a date looks the same everywhere, whatever the computer's language is. Use that rather than the browser's own field.
- Chrome and Edge from 135 on show Bishop's own dropdown lists. Older ones show the computer's.
- Only what can be pressed has round ends. A label has small corners (`Tag` in `src/ui/index.tsx`).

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

## The assistant

**Ask Bishop** in the top bar, or Ctrl+K, opens a small panel over the page. Someone types what they need, such as *I have a scanned contract and need the signature*, *Make it dark* or *What does unclear mean?* It answers in a sentence or two, and works the page: the page opens, a soft ring marks what to press, and a note beside it says why. What it changed can be undone in the panel. As soon as someone clicks on the page themselves, it lets go, and offers to go on.

It never starts a check, sends anything or decides anything, and it can't see photos or results. On the server it takes two things: an address of a language model, and a super administrator who turns it on under **Roles**. It starts off, it's on or off for everyone, and only super administrators see the switch. Read *The assistant* in `server/README.md` first. While it's off there's no button, and nothing else changes. In the demo it starts on. In the demo, fixed rules answer in its place (`src/api/mock/assistant.ts`), so it knows far fewer ways of asking than a language model does.

| File in `src/features/assistant/` | Does |
|---|---|
| `places.ts` | Everything it can open, point at and choose, in one list |
| `words.ts` | What it explains, the steps it shows, and a few examples of good answers |
| `brief.ts` | Turns those lists and the site's own guides into the instructions for the model |
| `hands.ts` | Does what the model asks for, after checking it |
| `Pointer.tsx` | The pointer, the ring and the note |
| `talk.ts`, `index.tsx` | The conversation and the panel |
| `suggest.ts` | The first questions it offers on each page |

- A new page or service needs a line in `places.ts`. A part of a page it should point at has `data-ask="its-name"` on it, and a line there too. It only ever points at names in that list.
- When the model points at nothing, the page helps out (`next` in `hands.ts`): it shows where the file goes on a service that was just opened, and otherwise the first thing on the page that the answer names in bold, such as a button, or *Unclear* in a result.
- Its answers come from `src/data/guides.ts`, `src/data/purposes.ts` and `words.ts`. So if it explains something wrong, correct it there.
- `server/bishop/questions.json` holds real questions with what should happen. Add one whenever it gets something wrong: `python -m bishop try-assistant` then watches over it.
- The examples in `words.ts` teach a model the most. When it keeps getting one kind of question wrong, add an example of that kind there, but never a question from the list: that list has to stay a fair test.

## Documentation people write themselves

Super administrators (anyone who can manage users) see **Add page** on the Documentation page. A page is general, or about one service: it's then listed under that service's guide and also appears in the guide that opens beside a photo or a result. The guides that come with Bishop, *Your first day with Bishop* among them, stay in `src/data/` and can't be changed there.

- A page can be written in English, Indonesian or both. A page in one language is shown to everyone, with a line that says so.
- The buttons above the text add plain signs: `## ` for a heading, `- ` and `1. ` for lists, `**bold**`, and `[words](https://address)` for a link. Text pasted from a document works too. `src/lib/written.ts` reads them, and nothing is ever treated as HTML.
- Publishing, changing and deleting a page are in the activity log. The text itself isn't.
- Pages hold text only, up to 20,000 characters in each language. Pictures and attached files aren't supported.

## Motion

Everything flows: it starts at once, slows down in the water and settles without swinging. The large opening plays once after signing in: the two clouds of ink come in from both sides and leave the bishop clear, and the words come once the ink has found its form. A click or a key skips it. While someone scrolls, each group on the start page gets its own picture, and one turns into the next. Pointing at a group's name shows its picture right away. It's CSS, `src/lib/motion.ts` and the water, with no animation library. `--pace` in `src/index.css` sets the speed of all of it.

- Nothing waits for an animation. Results and buttons work at once. The one exception is a change of page, which ignores clicks for a fifth of a second while one page turns into the next.
- Between pages, a front of ink runs out from where someone pressed, and the new page is behind it. From light to dark, night falls into the water the same way. Photos on the page never take part in it.
- Signing in and out blend more slowly, in just under half a second. After signing in, by password or by face, Bishop greets the person by name for just over a second ("Welcome, Sari"). A click or a key goes straight on. Change `HOLD` in `src/features/auth/welcome.ts` to make it longer or shorter.
- What passes under the top bar fades out there (`.topbar::after` in `src/index.css`). At the top of a page with a large picture, the bar is see-through.
- A window that closes fades out together with the dimmed page behind it, while the page is already in use. Inside a window, use `inWindow` when a change makes it taller or shorter.
- A thin line that passes over a photo means one thing: an engine is working right now (`src/ui/Reading.tsx`). It starts once the file has reached the engine and stops when it answers, and the ink around the photo turns for as long as that takes. On recordings it follows the sound, and in bulk checks a channel fills. Tools that run in the browser don't use it.
- The ink around a checked photo takes the color of the answer: green for yes, pink for no, and gray when it isn't clear.
- In a list or a menu, one drop glides to whatever someone points at (`src/ui/Follow.tsx`). A service's icon and name move from the start page to the top of its own page.
- A score never counts up, because a half-counted score is a wrong one. Only its bar moves.
- Entrances play once each time the site is opened, since people do many checks a day.
- People who have asked their computer for less motion get none. The ink stands still for them. Browsers without page transitions change page at once.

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
