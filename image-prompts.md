# Pictures to generate

Eight pictures, most useful first. Even the first two are enough to see whether photos suit the site better than drawings.

The prompts don't mention the product or the company, so they're safe to paste into any image generator. Please don't add either.

## How to use this

1. Generate each picture, and pick the best of about four tries.
2. Save it under the file name given below. PNG, JPG and WebP all work.
3. Send the pictures back in this chat, or put them in `src/art/pictures/` and build the site again.

The site uses a picture as soon as it's there, and keeps the drawing for any that are missing. The hiding, blurring and editing effects are added by the site, so generate clean, sharp pictures.

## Rules for all of them

- **Only invented people.** Don't use a real person's photo, name or likeness as a starting point, and don't use a colleague.
- **No text, logos, watermarks, uniforms or ID cards** in the picture.
- **Check that the tool allows company use** of what it makes. Some free plans don't.

If your tool has a "negative prompt" box, use this for every picture:

```
text, letters, watermark, logo, border, frame, uniform, badge, ID card, extra fingers, distorted face, heavy makeup, beauty filter, plastic skin, cartoon, illustration, 3D render
```

---

## 1. `face-1`: the first of two photos of one person

Used for: the Face group on the start page, left half.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic ID-style portrait photo of an invented Indonesian woman in her mid thirties, straight black shoulder-length hair, calm neutral expression, mouth closed, looking straight into the camera. Plain white collared shirt. Head and shoulders, head centered and filling about 45 percent of the picture width, a little space above the hair. Plain, smooth, warm terracotta pink background. Soft, even front lighting, natural skin texture with visible pores, 85mm lens, sharp focus on the eyes.
```

## 2. `face-2`: the same person on another day

Used for: the Face group, right half. It must clearly be the same person as `face-1`.
Shape: portrait, 4:5, at least 1024 × 1280.
**Upload `face-1` as the reference image**, and turn on any "keep the same character" setting.

```
The same woman as in the reference image, photographed on a different day in an office. Same face shape, eyes, nose and lips. She now wears thin black glasses and a dark teal collared shirt, and her hair is tucked behind one ear. Slight, relaxed expression, looking straight into the camera. Head and shoulders, head centered and filling about 45 percent of the picture width. Softly blurred pale blue-gray office background with window light from the left. Realistic photo, natural skin texture, 50mm lens.
```

Check: would you say it's the same person without being told? If not, try again.

## 3. `file-tools`: a clear, sharp photo

Used for: the File tools group. The site blurs one half itself, to show before and after.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic portrait photo of an invented Indonesian man in his late twenties, short neat black hair, light stubble, friendly neutral expression, looking straight into the camera. Navy blue collared shirt. Head and shoulders, head centered and filling about 45 percent of the picture width. Plain, smooth, muted olive green background. Very sharp and detailed, crisp hair strands and fabric texture, soft even lighting, 85mm lens.
```

## 4. `screening`: a photo to hide and to edit

Used for: the Content screening group. The site hides one copy and shifts a strip of the other, to show an edited picture.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic portrait photo of an invented Indonesian woman in her fifties, wearing a plain sand-colored hijab and a dark blouse, warm neutral expression, looking straight into the camera. Head and shoulders, head centered and filling about 45 percent of the picture width. Plain, smooth, pale blue-gray background. Soft even lighting, natural skin texture, 85mm lens, sharp focus.
```

## 5. `document`: a signed page

Used for: the Signature group, left half. The right half keeps the drawn signature.
Shape: portrait, 4:5, at least 1024 × 1280.

```
Realistic photo taken from directly above of a single sheet of cream paper lying on a smooth pale blue-gray desk, slightly tilted. The upper part of the page has faint, unreadable gray lines where printed text would be. Near the bottom is one flowing, invented handwritten signature in dark plum-colored ink that doesn't spell a readable name. Soft daylight from the left, a gentle shadow under the paper, fine paper texture visible. Nothing else on the desk.
```

For this one, take `text, letters` out of the negative prompt, or the signature may disappear.

## 6. `bishop-surface`: what the big bishop is made of

Used for: the surface of the large bishop on the start page and the sign-in page. The site cuts out the shape, so this is **only a surface, not a chess piece**.
Shape: portrait, 2:3, at least 1024 × 1536.

```
Close-up of a smooth, polished, off-white marble surface filling the whole picture, with very faint warm gray and pale plum veins, lit softly from the upper left so it gets slightly darker toward the right edge. Very low contrast, almost white, elegant and calm. No objects, no edges, no patterns, no text.
```

Check: dark text has to be readable on the bottom part, so it must stay nearly white.

## 7. `faces-surface`: the oak the two faces are made of

Used for: the areas on both sides of the bishop, on the start page, the sign-in page and every check page. In dark mode the site darkens the same picture until it looks like walnut, so one picture serves both.
Shape: landscape, 16:9, 2560 × 1440 or larger if your tool allows it.

```
Straight-down photograph of a light oak desk top that fills the whole frame. Natural white oak with a matte oil finish, warm honey color. The grain runs from left to right, fine and even, with small dark pores and a few gentle arches. Soft, even daylight across the whole surface, with no shadows and no bright spots. Nothing on the desk. One continuous board, with no knots, cracks, joints or edges in view. Realistic photo, sharp from corner to corner, low contrast.
```

Check: small dark text has to be readable anywhere on it.

## 8. `window-light`: sunlight falling across the wood (optional)

Used for: the start page and the sign-in page. It isn't a photo of wood. It's a small gray picture of the light alone, which the site lays over the oak: white where the sun falls, very light gray in the shade. It was made from the pair of oak pictures, one with sun and one without. If you replace `faces-surface`, you can keep it.
Shape: landscape, 16:9. It's soft, so 450 pixels wide is enough.

---

## Pictures I would not generate

- **Voice.** A sound wave explains the idea better than a photo of a microphone.
- **Model tools.** Generated "AI" pictures all look alike, and would make the site look like everyone else's.
- **The logo.** It has to stay a precise shape that works at every size.
- **Sample photos for testing the checks.** Real engines may treat generated faces as fakes, so test those with real photos taken with permission.
