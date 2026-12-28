# The photos in “How face matching works”, “How face search works” and “How spoof detection works”

Nobody in these photos exists. They were made with an image model on 26 December 2026: six people with six photos each (an ID photo, hard sun, a dim evening, glasses in an office, laughing by a window and a poor selfie), and 90 more with one ID photo each.

| File | What it is |
| --- | --- |
| `everyone.webp` | All 36 photos on one sheet, a person on every line |
| `first.webp`, `again.webp` | Person 1: the ID photo, and the laughing one turned by 12° |
| `other.webp` | Person 5: the ID photo. Of all the others, it scores highest against the first |
| `file.webp` | The 96 people on file for the search: the six and the 90 others, twelve on every line |
| `asked.webp` | The six people to look for: the photo by the window |
| `alike.webp` | The two of the 90 who are the most alike |
| `copies.webp` | Person 3 eight times: live, on a phone, in print, on a laptop, on a tablet, as a paper mask, on a screen from close up, and the ID photo |
| `copies-all.webp` | All 36 live photos and 36 copies, a person on every line |

The numbers in `../data.ts` and `../search/data.ts` are measured. Every photo went through LResNet100E-IR, an open ArcFace model from the ONNX Model Zoo (Apache 2.0). Each photo was first turned, resized and cropped to 112 × 112 dots by its five points. The model isn’t part of Bishop, and neither are its scores: Bishop’s own engine has another scale.

- Same person: 0.68 to 0.91. Different people: 0.49 at most.
- The ball is a calculation: a place for each photo so that the angles between them come as close to the measured ones as three directions allow. They’re off by 19° on average, and the nearest neighbor of every photo is still the same person.
- The training is a small calculation in `../training.ts`, with ArcFace’s rule but three numbers per photo instead of 512. It isn’t how the open model itself was trained.

About the search:

- Each of the six was looked for with each of the five photos that aren’t the ID photo. The right person came first in all 30 searches.
- The page itself compares the lists, when it opens. They’re rounded to 255 steps, which changes a score by less than 0.002.
- The closest two strangers score 0.83. People made by one image model look more alike than real people do, so real strangers usually score lower.
- With five photos averaged into one list, the right person scored 0.869 on average instead of 0.836, and higher in 28 of the 30 searches. The photo that was looked for was never one of the five.
- The walk over the map in `../search/walk.ts` is a real calculation too, but on a flat map. Tried 1,000 times each, it looked at about 30 of 3,000 dots and about 46 of 300,000, and missed the closest one in 4 to 9 tries.
- How many people get a wrong name in a long list is calculated as 1 − (1 − f)ⁿ, with f for how often two strangers are mixed up and n for the people on file.

About spoof detection:

- The copies on phones, paper, laptops, tablets and masks were made with an image model from one photo of each person. The close-ups of screens are calculated from the photo: red, green and blue stripes, a camera whose dots don’t line up with them, and a patch of glare.
- The numbers come from DINOv2 ViT-S/14 by Meta AI (Apache 2.0), with photos of 420 × 504 dots. That makes 30 × 36 squares with 384 numbers each. The page keeps the 32 directions in which the squares of all 72 photos differ the most. How alike two squares are hardly changes with that (correlation 0.985).
- The add-on is a logistic regression with 32 weights. A photo’s answer is the average of what its squares say. Judged by an add-on that learned from the other five people, 70 of 72 photos are right: 34 of 36 copies and all 36 live ones.
- With 32 simple measurements for every square instead (color, brightness, edges, sharpness), it’s 57 of 72.
- Seven settings for the learning were tried for each of the two, on these same 72 photos, and the best one was kept. So both results are a little flattering. With DINOv2, the seven gave 59 to 70, with the simple measurements 53 to 57.
- Without paper masks in the training, none of the 6 is caught.
- For poor photos, the six ID photos and the six close-ups were made very dark (16% of the light, with noise) or blurred, and judged by the same add-ons.
- 72 photos from an image model are enough to show how it works, not to say how good an engine is. Copies in daily life are harder.
