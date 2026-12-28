# Pictures to generate

All pictures are already in place, so this is only for replacing one. The ink comes first, then the examples.

The prompts don't mention the product or the company, so they're safe to paste into any image generator. Please don't add either.

## How to use this

1. Generate the picture, and pick the best of about four tries.
2. Put it in place: for the ink as described below, for the examples as in `src/art/examples/README.md`.
3. Build the site again.

## Rules for all of them

- **Only invented people.** Don't use a real person's photo, name or likeness as a starting point, and don't use a colleague.
- **No text, logos, watermarks, uniforms or ID cards** in the picture.
- **Check that the tool allows company use** of what it makes. Some free plans don't.
- **Nothing inside the ink may look like a face.** The only faces on the site are the outline on both sides of the bishop, and that one comes from `src/art/shapes.ts` and not from the picture.

If your tool has a "negative prompt" box, use this for the photos of people:

```
text, letters, watermark, logo, border, frame, uniform, badge, ID card, extra fingers, distorted face, heavy makeup, beauty filter, plastic skin, cartoon, illustration, 3D render
```

---

## The ink

The site has eight pictures of ink in `src/art/ink`: two wings beside the bishop, two clouds, two plumes and two frames. They were put together from the pictures below. Each one is gray, 1440 by 856 pixels, and drawn as if it stood on the left. It covers 240 by 142.7 units of the logo, from -146 to 94 across and from -18 down. The bishop stands in the middle, at 60.

The brighter a pixel, the thicker the ink. If `t` is how much light comes through (1 is clear water), then the thickness is `d = -ln(t)`, and the pixel is `255 * sqrt(d / 4.2)`. So a black and white photo of ink becomes a map by turning it over that way. Let the ink run on behind the outline by a few units, because the site cuts it with the exact line. And let it dissolve before it reaches the edge of the picture, so it's never cut off.

## 1. The left wing

Give a stencil as the first reference: the shape of the cloud in black and gray on white, with the outline of the bishop as its clean right edge. Give a picture of ink you like as the second.
Shape: 3:2, about 2500 pixels wide.

```
A high-speed studio photograph of ink in water, black and white. The first reference picture is a stencil that shows where the ink is and how dense it is: black is dense ink, gray is thin transparent ink, white is perfectly clear water. Keep exactly the same framing and the same places. The clean curve at the right is the edge of an invisible sheet of glass, shaped like one side of a turned wooden chess piece with a small round knob on top and a wide foot: the ink is pressed against it all the way from the knob down to the foot, so its right-hand edge follows that curve exactly, smooth and razor-sharp, in the same place. To the right of the curve there is only pure white. The second reference picture shows the kind of ink, the fine detail and the light that's wanted, not the shape and not its large black area. The ink is a wing: along the curve runs a dark, soft band of ink, only as wide as in the stencil, with fine folds and creases in it. From this band the ink opens out to the left into long silky veils, thin threads and smoky wisps in many layers of transparency, lighter and lighter the further they are from the curve. There is no large solid black area: everywhere away from the curve the ink is translucent and full of fine structure. The wing floats freely in the water. It dissolves completely into pure white well before the left, the upper and the lower edge of the picture, so nothing at all touches these edges. Below the wing a few short fine threads sink and end in small curls inside the picture. Razor-sharp detail in the threads, natural turbulence, no closed loops, no bubbles, no text, no border, no glass visible, no objects, no people. Grayscale only, pure white background.
```

## 2. The right wing

The same two references, and the same prompt with another middle part, so the two inks aren't mirror images of each other. Replace the sentences from "The ink is a wing" to "full of fine structure" with this:

```
The ink is a wing that unfolds like the petals of a large orchid: along the curve runs a dark, soft band of ink, only as wide as in the stencil. From this band a few broad, rolling, translucent sheets open out to the left and fold over each other like silk, darker in their creases and almost transparent in between, lighter and lighter the further they are from the curve. There is no large solid black area: everywhere away from the curve the ink is translucent and full of fine structure.
```

## 3. Loose ink

For the plumes on the sign-in page and the frames around a photo. The clouds are the wings again, run together in the middle.
Shape: 16:9, about 2500 pixels wide.

```
A high-speed studio photograph of a plume of black ink in a tank of perfectly clear water against a pure white background, black and white. The ink enters at the right edge, dense and finely folded, and drifts to the left in long silky veils, thin threads and soft smoky wisps in many layers of transparency, from nearly black creases to the palest gray wash, and dissolves completely into clear white water at the left third of the picture. Razor-sharp detail in the threads, natural turbulence, no bubbles, no container, no text, no border. Grayscale only.
```

---

## The examples

The tour and the button **Use an example** have pictures of their own, in `src/art/examples`. They're in place too. Nobody in them exists: they were made with AI on 25 December 2026, with the prompts below, and the same rules apply to them. `src/art/examples/README.md` says how to replace one.

## 4. The ID photos

Six people on one sheet, so everyone has the same light and the same size of head. Five of them are in use.
Shape: 5:4, about 4000 pixels wide.

```
A contact sheet of six separate passport-style photographs in an exact grid of 3 columns and 2 rows, all cells the same size, separated by thin straight white gaps. Six different, completely invented Indonesian adults who do not resemble any real or famous person.

Every photograph: head and shoulders, centered, face straight to the camera, head upright, neutral relaxed expression, mouth closed, eyes open and looking into the lens, the same head size and eye height in every cell, a little space above the hair. Even soft studio light from the front left with a gentle shadow on the other cheek, plain painted background in one color. A real photograph taken with an 85 mm lens: natural skin with pores, fine hairs and small irregularities, no retouching, no make-up look.

Top row, left to right:
1. Woman, about 32, straight black hair down to the shoulders, white blouse with a collar, plain warm red background.
2. Man, about 36, short black hair, slight stubble, white shirt with a collar, plain medium blue background.
3. Woman, about 45, dark teal headscarf (hijab) covering hair and neck, white blouse, plain warm red background.
Bottom row, left to right:
4. Man, about 63, short gray hair, thin metal glasses without reflections, dark brown shirt with a collar, plain medium blue background.
5. Woman, about 27, dark brown hair in a chin-length bob, navy jacket over a white top, plain warm red background.
6. Man, about 29, round face, short wavy black hair, gray sweater over a white collar, plain medium blue background.

No text, no numbers, no labels, no logos, no badges, no frames apart from the white gaps.
```

## 5. The same people on an ordinary day

Give the first sheet as the reference, so they stay the same people.
Shape: 5:4, about 2000 pixels wide.

```
The reference is a contact sheet of six invented people: top row 1, 2, 3 and bottom row 4, 5, 6, from left to right.

Make a new contact sheet with the same layout: an exact grid of 3 columns and 2 rows, all cells the same size, separated by thin straight white gaps. Every cell is an everyday photo taken by a friend with an ordinary camera: head and shoulders, natural light, a real place with a softly blurred background, looking into the camera. The faces must clearly stay the same people as in the reference: the same bone structure, eyes, nose, mouth, skin and age. Natural skin with pores, no retouching.

Top row, left to right:
1. Person 1, the woman with long black hair: now with thin round glasses and her hair tied back loosely, teal shirt, in a bright café by a window, light from the right, head slightly tilted, a faint smile with closed mouth.
2. Person 2, the man with stubble: navy polo shirt, outdoors in the shade of trees, relaxed.
3. Person 3, the woman with the headscarf: now a mauve headscarf, in a garden in soft morning light, a slight smile.
Bottom row, left to right:
4. Person 4, the older man: now without glasses, a light shirt, at home in front of a bookshelf, window light from the left.
5. Person 5, the woman with the bob: now with black-framed glasses, rust-orange sweater, in a city street on an overcast day.
6. Person 1 again, the same woman as in cell 1: without glasses, hair down, burgundy blouse, in an office corridor in cool daylight.

The same head size in every cell. The face takes up about a third of the cell's height and sits in the upper middle.
No text, no numbers, no labels, no logos, no watermarks.
```

## 6. A whole photo with a face in it

The reference is the first person from the first sheet.
Shape: 5:4, about 1000 pixels wide.

```
The invented woman from the reference photo takes a selfie at home, at arm's length, with the front camera of her phone. She wears a plain light gray T-shirt, her hair is down. Her head and shoulders are a little to the right of the middle, and her face is about a quarter of the picture's width, looking into the camera with a calm expression. Behind her is a bright living room: a window with daylight on the left, a wooden shelf with a few books and a plant on the right. The upper part of the arm that holds the phone reaches toward the lower edge. A real phone photo: slight wide-angle perspective, natural skin with pores, soft daylight, a bit of noise, no retouching. She must clearly be the same person as in the reference. Only one face in the whole picture.
No text, no numbers, no labels, no logos, no watermarks.
```

## 7. A photo of a phone

For showing what a copy looks like. The reference is the first person in her everyday photo.
Shape: 5:4, about 1000 pixels wide.

```
A photo taken from above: a black smartphone lies upright on a light wooden desk, turned by a few degrees, beside a sheet of blank white paper and a pen. The phone fills most of the picture's height. Its screen shows, edge to edge, a portrait photo of the invented woman from the reference: head and shoulders, against a blurred café background, in a teal shirt. It's obvious that this is a photo of a screen: a soft reflection of a window lies across the glass, there's a faint moiré pattern, and the screen glows a little bluish. Her face on the screen is clearly visible, about a quarter of the picture's width. She must clearly be the same person as in the reference. Only one face in the whole picture. No icons, no buttons and no status bar on the screen, no brand on the phone.
No text, no numbers, no labels, no logos, no watermarks.
```

## 8. Photos of screens and prints

For checking many photos at once. The reference is the first sheet.
Shape: 5:4, about 2000 pixels wide.

```
The reference is a contact sheet of six invented people: top row 1, 2, 3 and bottom row 4, 5, 6, from left to right.

Make a new contact sheet: an exact grid of 3 columns and 2 rows, all cells the same size, separated by thin straight white gaps. Every cell is a photo of a COPY of a person's picture, the kind of thing someone holds up to a camera instead of their own face. Every cell must clearly look like a photo of a screen or of a print, taken with an ordinary phone in ordinary indoor light. The faces must clearly be the same people as in the reference.

Top row, left to right:
1. Person 2 on the screen of an open laptop on a desk, photographed from the front, with a visible screen edge, a faint moiré pattern and a soft reflection.
2. Person 4 as a color print on office paper, held up by one hand at the lower edge, the paper slightly bent, with its white margin visible.
3. Person 5 on a tablet that's held up with one hand, with the dark frame of the tablet visible, a little glare from a lamp across the screen.
Bottom row, left to right:
4. Person 3 as a glossy photo print pinned to a cork board, with a bright glare in one corner.
5. Person 1 on a phone that's held up close to the camera, the phone's edges and two fingertips visible, the screen slightly too bright and bluish.
6. Person 6 on a computer monitor, photographed slightly from the side, with fine horizontal screen lines.

In every cell, the copied face is large, upright, straight to the camera, in the middle of the upper half, and takes up about a third of the cell's height.
No text, no numbers, no labels, no logos, no watermarks, no icons or bars on the screens, no brand on any device.
```

## 9. Signatures

One hand twice, and another hand. The other two tries are the first two, tilted and stretched a little.
Shape: 21:9, about 1500 pixels wide.

```
A scan of four handwritten signatures on plain white paper, in an exact grid of 2 columns and 2 rows, one signature centered in each quarter, with wide empty margins between them. Dark blue ink from a ballpoint pen, real pen pressure: thicker on the downstrokes, thin on the fast strokes. The signatures are quick and can't be read as a name.

Top left: a flowing signature with one large loop at the start, a few small waves and a long stroke running under it to the right.
Top right: the same person's signature written a second time, with the small natural differences between two attempts.
Bottom left: the signature of a different person, clearly another hand: upright, angular, with two tall strokes and a short cross stroke.
Bottom right: the first signature again, but copied slowly by someone else: the shape is similar, the line is shaky and hesitant, with an even pressure.

Clean white background without shadows, without lines, without frames, without a paper texture.
No text, no numbers, no labels, no logos, no watermarks.
```

## 10. A room without anyone in it

For showing what happens when there is no face.
Shape: 4:5, about 1000 pixels high.

```
A photo of an empty meeting room without any people: a window with daylight and white curtains, one wooden chair, a small table with a potted plant, a light gray wall, a wooden floor. Calm, natural light, taken with an ordinary phone. No people, no faces, no portraits or pictures on the walls, no text.
```

---

## Pictures I would not generate

- **The groups on the start page.** Their pictures are the same ink running up to simple shapes, such as a sound wave or an empty frame.
- **The logo.** It has to stay a precise shape that works at every size.
- **Photos for testing the engines.** Real engines may treat generated faces as fakes, so test those with real photos taken with permission. The examples never reach an engine.
