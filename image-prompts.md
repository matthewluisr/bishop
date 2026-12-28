# Pictures to generate

The start page uses three photos. They're already in place, so this is only for replacing one.

The prompts don't mention the product or the company, so they're safe to paste into any image generator. Please don't add either.

## How to use this

1. Generate the picture, and pick the best of about four tries.
2. Put it in place as `src/art/pictures/README.md` describes. It also needs a copy without its background.
3. Build the site again.

## Rules for all of them

- **Only invented people.** Don't use a real person's photo, name or likeness as a starting point, and don't use a colleague.
- **No text, logos, watermarks, uniforms or ID cards** in the picture.
- **Check that the tool allows company use** of what it makes. Some free plans don't.

If your tool has a "negative prompt" box, use this for every picture:

```
text, letters, watermark, logo, border, frame, uniform, badge, ID card, extra fingers, distorted face, heavy makeup, beauty filter, plastic skin, cartoon, illustration, 3D render
```

---

## 1. `face-1`: a face

Used for: the Face group on the start page, drawn in digits, with the photo behind them.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic ID-style portrait photo of an invented Indonesian woman in her mid thirties, straight black shoulder-length hair, calm neutral expression, mouth closed, looking straight into the camera. Plain white collared shirt. Head and shoulders, head centered and filling about 45 percent of the picture width, a little space above the hair. Plain, smooth, warm terracotta pink background. Soft, even front lighting, natural skin texture with visible pores, 85mm lens, sharp focus on the eyes.
```

## 2. `screening`: a photo to edit

Used for: the Content screening group. The site shifts and marks one part of the face, to show an edited picture.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic portrait photo of an invented Indonesian woman in her fifties, wearing a plain sand-colored hijab and a dark blouse, warm neutral expression, looking straight into the camera. Head and shoulders, head centered and filling about 45 percent of the picture width. Plain, smooth, pale blue-gray background. Soft even lighting, natural skin texture, 85mm lens, sharp focus.
```

## 3. `file-tools`: a clear, sharp photo

Used for: the File tools group. The site draws it from coarse to fine, to show before and after.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic portrait photo of an invented Indonesian man in his late twenties, short neat black hair, light stubble, friendly neutral expression, looking straight into the camera. Navy blue collared shirt. Head and shoulders, head centered and filling about 45 percent of the picture width. Plain, smooth, muted olive green background. Very sharp and detailed, crisp hair strands and fabric texture, soft even lighting, 85mm lens.
```

---

## Pictures I would not generate

- **Voice.** A sound wave explains the idea better than a photo of a microphone.
- **Model tools.** Generated "AI" pictures all look alike, and would make the site look like everyone else's.
- **The logo.** It has to stay a precise shape that works at every size.
- **Sample photos for testing the checks.** Real engines may treat generated faces as fakes, so test those with real photos taken with permission.
