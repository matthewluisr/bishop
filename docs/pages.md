# How Bishop's pages work

The details behind the pages: their design, their behavior and the reasons for both. Paths are from the project's main folder. Start with the [README](../README.md).

This is the look that was chosen to go live, in which the pictures are made of signs and digits. The oak and walnut version stays a project of its own, as it was at 0.10.1.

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

- `src/index.css` holds the colors. A part of the page takes them from what it stands on: paper, a yellow box or black. So use `--ink`, `--paper` or `--strong` in new pages rather than a fixed color, and both modes follow.
- `src/first-paint.js` sets the mode before anything is drawn, so a dark screen never flashes white. The server build loads it as a file, because the server allows no scripts inside the page.
- The meanings are the same in both: blue is yes, orange is no, and yellow only ever means that a person needs to look.
- Everything people read is in Hanken Grotesk. What comes out of an engine is in Azeret Mono: scores, and the digits in the pictures. Usernames are in it too, because a capital I and a small l look alike in the other one. Both are part of the build, so nothing is fetched from outside.

## Pictures made of signs and digits

An engine gets a photo as a table of numbers. So what's being checked is drawn in digits, in the colors of the photo: 0 is thin and pale, 9 is heavy. Everything around it is a field of signs, `. : - + * ◦ •`, which gathers around its outline and thins out in slow waves. Every picture is made that way: one outline, with signs outside it and digits inside.

| File | Does |
|---|---|
| `src/art/numbers.ts` | Turns a photo or a drawing into digits, and draws signs on a canvas |
| `src/art/field.ts` | The field: its signs, its colors, its waves, and how far every place is from the outline |
| `src/art/scenes.ts` | The picture for each group on the start page: its outline and its digits |
| `src/art/plate.ts`, `src/ui/Numbers.tsx` | A picture on a page or in a card: its size, the change from one to the next, and what happens where someone points |
| `src/ui/Half.tsx` | The faces beside a photo that's being checked |
| `src/ui/Reading.tsx` | An engine at work |

- The space between the two faces is the bishop. The logo has a cut in the bishop's head. The large picture leaves it out.
- On the start page and the sign-in page the picture covers the whole page. The words stand on see-through paper on top of it (`.glass` in `src/index.css`). `--veil` sets how much the paper covers. At 79% the text stays readable over even the strongest sign, so check the contrast again before lowering it.
- The field is blue on the left and orange on the right, and the two run into each other where the faces meet. While only one face is there, on the sign-in page, it's all blue.
- The picture on those two pages changes slowly, in soft patches that wander about. That's decoration, not an engine at work: running digits on a check are quick and lie on the file being checked. A small button in the bottom right corner stops the movement (`src/lib/still.ts`), and the choice stays on that computer. A computer that can't keep up gets fewer steps, and in the end none.
- A page that isn't there, a service someone can't use or that's turned off, and a list with nothing in it have the same picture in gray, and it stands still (`src/ui/Quiet.tsx`). Color comes with the services themselves.
- Every sign and digit is copied from a sheet that's drawn once, and only what's different is drawn again. A large screen gets larger ones, not more of them, so it stays quick without a graphics card.
- The pictures are decoration. They aren't read out, and no page needs them to make sense.

## Where things are

| Path | Holds |
|---|---|
| `src/config.ts` | Upload limits, engine and liveness setting names, suggested search categories, thresholds, product name, time zone, the access request switch |
| `src/index.css` | Design tokens: colors, type, and the two faces |
| `src/art/pictures/`, `src/art/cutouts/` | The three photos on the start page, and the same people cut out of their backgrounds. How to replace them is in `src/art/pictures/README.md` |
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
- The photos stand in one line in the field of signs (`Way.tsx`), and the field takes the color of each answer from left to right as it comes in: blue passed, orange didn't, and yellow needs a person to look.
- The live-person step comes before matching, so a photo of a screen stops there instead of being called the same person.

## The quality check

The page and step 2 of the full check judge a photo the same way (`src/lib/quality.ts`). What counts is the face, not the room behind it:

1. **Face detection** finds the face, and only the cut-out is judged. A photo without a face, such as a scan, is measured as a whole, and the page says that no face was found.
2. **The decision model** answers the questions in `full.questions` in `src/config.ts`. Yes has to mean that the photo is good, and `fix` is the advice that goes with a no. They always go to the model in the language of `full.askIn`, so the same photo gets the same answer whichever language the page is in. How large the face is gets measured in the browser, because a model sees a resized copy.
3. **Size, sharpness and brightness** are measured in the browser instead for people without access to the decision model, and when it doesn't answer. The page says so in the second case. The model's failure is in the activity log either way.

- The service is still open to everyone. Face detection and the decision model are ordinary checks with their own access and their own lines in the activity log, so the server needs nothing new.
- So a photo only stays on the computer for people who can use neither of the two. The line above the button says where the photo goes.
- To measure for everyone and leave the decision model out, set `full.quality` to `measure`.

## How it works

Pages that show what a model does, in six steps with one picture that changes along with them, and then something to try (`src/features/how/`, words in `src/data/how.ts`):

- `/how/face-matching`: what happens between two photos and a score, and where to draw the line.
- `/how/face-search`: how one photo finds a person among everyone on file, why a long list isn't searched one by one, and why it goes wrong more often the longer the list gets.
- `/how/spoof-detection`: how a live person is told from a copy held up to the camera. The small add-on on this page really learns in the browser (`live/learn.ts`), so people can leave out kinds of copies and see what slips through.

They open from the documentation of the service and from **How to read this result**. A service gets such a link as soon as it has a line in `explained` in `src/data/how.ts`. A new page needs its words there, a picture that extends `Scene` (`scene.ts`) and its steps in `Story` (`Story.tsx`).

The people in them are invented, and the numbers are measured with two open models, an ArcFace one and DINOv2, not with Bishop's own engines. The pages say so. How they were measured is in `src/features/how/people/README.md`. Nothing on these pages asks an engine or the server for anything.

## Showing people around

A tour that people can take or leave (`src/features/tour/`, words in `src/data/tour.ts`). It works the real page: everything but one part of the page goes behind a thin veil of signs, a note beside the opening says what it's for, and the button in the note does that step. People can also do each step themselves. Nothing is blocked while it runs, and Esc or the X ends it.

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

The movement follows the mark: two faces meet. The large opening plays once after signing in: the second face arrives over a page with nothing but the picture, and then the box with the words comes in, the headline letter by letter. A click or a key skips it. While someone scrolls, the picture stays in one piece and changes, from the foot up, into the one for the group they're at: its outline turns into the next one. Pointing at a group's name shows its picture right away. When two photos are compared, the faces stop as far apart as the photos are unlike. It's CSS plus `src/lib/motion.ts`, with no animation library. `--pace` in `src/index.css` sets the speed of all of it.

- Nothing waits for an animation. Results and buttons work at once. The one exception is a change of page, which ignores clicks for a fifth of a second while one page blends into the next.
- Signing in and out blend more slowly, in just under half a second. After signing in, by password or by face, Bishop greets the person by name for just over a second ("Welcome, Sari"), in digits that settle into letters. A click or a key goes straight on. Change `HOLD` in `src/features/auth/welcome.ts` to make it longer or shorter.
- What passes under the top bar goes out of focus there (`.topbar::after` in `src/index.css`). On the start page and the sign-in page the bar is see-through, and the field fades into it. People who have asked for less motion get a line under the bar instead.
- A window that closes fades out together with the dimmed page behind it, while the page is already in use. Inside a window, use `inWindow` when a change makes it taller or shorter.
- Running digits on a check mean one thing: an engine is working right now (`src/ui/Reading.tsx`). They start once the file has reached the engine and stop when it answers. On photos a band of them moves toward the answer and shows the photo in digits, on documents it reads down the page, on recordings it follows the sound, and in bulk checks it's at the end of the progress bar. A photo that's hidden stays hidden: its digits are made up. Tools that run in the browser don't use them.
- The two faces beside a photo turn blue for yes and orange for no. When the answer isn't clear they stay gray, and the space between them turns yellow.
- In a list or a menu, one plate glides to whatever someone points at (`src/ui/Follow.tsx`). A service's icon and name move from the start page to the top of its own page.
- A score never counts up, because a half-counted score is a wrong one. Only its bar moves.
- Entrances play once each time the site is opened, since people do many checks a day.
- People who have asked their computer for less motion get none. The digits stand still for them. Browsers without page transitions change page at once.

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
