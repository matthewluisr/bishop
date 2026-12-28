The files behind **Use an example**, the tour and the demo. Nobody in them exists. The photos, the signatures and the voice were made with AI, and the letter is made up.

| Files | What they are |
|---|---|
| `ayu-1`, `bagus-1`, `citra-1`, `dedi-1`, `lestari-1` | Five people in an ID photo, 600 by 760 pixels |
| `ayu-2`, `ayu-3`, `bagus-2`, `citra-2`, `dedi-2`, `lestari-2` | The same people in an everyday photo |
| `ayu-selfie`, `ayu-on-phone` | A whole photo with the face somewhere in it, and a photo of a phone that shows her. 960 by 760 pixels |
| `copy-laptop`, `copy-print`, `copy-tablet`, `copy-phone` | Photos of a screen or a print, for checking many photos at once. Only in the demo |
| `room` | A photo without a face |
| `signature-1` to `signature-4`, `signature-other` | One person's signature four times, and another person's. 640 by 280 pixels |
| `letter` | A letter with a signature, 960 by 1280 pixels. It says itself that it's only an example |
| `voice.wav` | A computer voice that says so, in Indonesian. Six seconds, 8,000 samples a second |

To replace one, save the new file under the same name and in the same size. If it's a photo with a face, `src/art/samples.ts` or `src/art/album.ts` also says where the face, the eyes, the nose and the mouth are. If it's the letter, `letterSignature` says where the signature is.

**Only use invented people.** Everyone who opens Bishop can see these files.
