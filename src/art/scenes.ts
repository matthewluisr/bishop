import type { CategoryId } from '../data/services'
import { main, Outline, tone } from './field'
import { blank, blue, clamp, each, gray, luck, orange, photo, read, sketch, spotOf, step, type Cells, type Grid, type Paint } from './numbers'
import { signature as signed } from './signature'

/** What the large picture can show: the two faces, or one of the groups. */
export type Scene = 'faces' | CategoryId
/** Its outline, which the field gathers around, and the digits inside that. The space between the two faces has none. */
export interface Picture { outline: Outline; digits?: Cells }

const urls = Object.fromEntries(Object.entries(import.meta.glob<string>('./cutouts/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]))
const cutouts: Record<string, HTMLImageElement> = {}
/** The people, cut out of their backgrounds. Loaded once. */
export const peopleReady = Promise.all(Object.entries(urls).map(async ([name, url]) => { const i = new Image(); i.src = url; await i.decode().then(() => { cutouts[name] = i }, () => {}) }))
export const peopleHere = () => Object.keys(cutouts).length === Object.keys(urls).length

/** The space between the two faces of the logo: a chess bishop. On a full page its foot goes on to the edge. */
export const BISHOP = 'M91.2 120C91.2 111.6 85.99 106.55 81 106.2C75.01 105.78 70.71 101.6 70.8 96.4C70.85 93.6 73.45 92.59 73.2 90.2C72.95 87.81 69.15 87.2 69 84.4C68.86 81.7 70.44 80 72.3 79.6C70.22 79.89 68.33 78.4 68.4 76.5C68.51 73.4 72.89 72.48 72.6 70.4C72.29 68.22 70.91 66.84 68.7 65.9C66.21 64.85 65.18 62.46 66.1 60.8C69.78 54.15 77.2 49.6 77.2 40.6C77.2 27.2 67.05 22.55 60 17.8C52.95 22.55 42.8 27.2 42.8 40.6C42.8 49.6 50.22 54.15 53.9 60.8C54.82 62.46 53.79 64.85 51.3 65.9C49.09 66.84 47.71 68.22 47.4 70.4C47.11 72.48 51.49 73.4 51.6 76.5C51.67 78.4 49.78 79.89 47.7 79.6C49.56 80 51.14 81.7 51 84.4C50.85 87.2 47.05 87.81 46.8 90.2C46.55 92.59 49.15 93.6 49.2 96.4C49.29 101.6 44.99 105.78 39 106.2C34.01 106.55 28.8 111.6 28.8 120V480H91.2Z'
const BALL = 5.6, piece = (x: CanvasRenderingContext2D, ball = BALL) => { x.save(); x.scale(1 / 120, 1 / 120); x.fill(new Path2D(BISHOP)); x.beginPath(); x.arc(60, 8.8, ball, 0, 7); x.fill(); x.restore() }
export const bishop: Paint = x => piece(x)

/** The bishop where it stands on a page or a card. Its ball gets the nearest size that whole signs can make round. */
const standing = (g: Grid): Paint => x => {
  if (!g.stand) { bishop(x); return }
  const { foot, tall } = g.stand, unit = (tall * spotOf(g).w) / 120, r = BALL * unit, n = Math.max(2, Math.round(r)), round = n < 3 ? clamp(r, 1.64, 2.06) : clamp(r, Math.hypot(n - 0.5, 1.5) + 0.05, Math.hypot(n + 0.5, 0.5) - 0.07)
  x.translate(0.5 - tall / 2, foot - tall); x.scale(tall, tall); piece(x, round / unit)
}

const css = (c: number[], a = 1) => `rgb(${c.map(Math.round).join(' ')} / ${a})`, sideOf = (night: boolean) => (night ? 'dark' : 'light')
/** A person: a square from the top of the photo, as wide as the photo. The rest of the photo goes on below it, and what's lowest in it as far as it has to. */
const person = (name: string): Paint => x => { const i = cutouts[name], { naturalWidth: w, naturalHeight: h } = i, top = h * 0.02, tall = (h - top) / w; x.drawImage(i, 0, top, w, h - top, 0, 0, 1, tall); x.drawImage(i, 0, h - 2, w, 1, 0, tall - 0.004, 1, 3); x.globalCompositeOperation = 'destination-in'; x.fill(new Path2D('M0 9V1.2C0 1 .08 .8 .2 .78V-1H.8V.78C.92 .8 1 1 1 1.2V9Z')); x.globalCompositeOperation = 'source-over' }
/** In light from both sides: near the outline, a person takes on some of the color that's next to them. */
function people(g: Grid, inner: Grid, night: boolean, paint: Paint): Required<Picture> {
  const outline = new Outline(g, paint), digits = photo(inner, paint, night, 0.55), { x, y } = spotOf(g)
  each(inner, (q, u, _, i, j) => {
    const deep = -outline.at(x + (i + 0.5) / 2, y + ((j + 0.5) * inner.ch) / g.cw), k = 0.55 * Math.exp(-((Math.max(0, deep) / 4) ** 1.4)), c = tone(night, u)
    if (k > 0.02) for (let m = 0; m < 3; m++) digits.rgb[q * 3 + m] += (c[m] - digits.rgb[q * 3 + m]) * k
  })
  return { outline, digits }
}

/** A recording, in bars: a person on the left, all of it a little uneven, and a machine on the right, where it repeats. */
function voice(g: Grid, inner: Grid, night: boolean): Picture {
  const wave = (x: number) => { const p = x - Math.floor(x / 1.15) * 1.15; return (0.22 + 0.5 * Math.abs(Math.sin(x * 61.3) * Math.cos(x * 23.7)) + 0.28 * Math.abs(Math.sin(x * 137 + 1))) * (0.16 + Math.exp(-(((p - 0.27) / 0.13) ** 2)) + 0.62 * Math.exp(-(((p - 0.62) / 0.1) ** 2)) + 0.8 * Math.exp(-(((p - 0.9) / 0.07) ** 2))) }
  const beat = [0.12, 0.3, 0.52, 0.74, 0.52, 0.3], n = Math.round(inner.cols / 4), bar = 2 / inner.cols, tall = Array.from({ length: n }, (_, k) => Math.max(0.03, Math.min(0.9, k < n / 2 ? wave((k + 0.5) / (n / 2)) * 1.12 : beat[k % beat.length]))), side = sideOf(night)
  const digits = blank(inner.cols * inner.rows)
  each(inner, (q, u, v, i) => {
    const k = i >> 2, far = Math.abs(v - 0.5) * 2, h = tall[k]
    if ((i & 3) === 0 || (i & 3) === 3 || far > h) return
    digits.ink[q] = 0.45 + 0.55 * step(0, 0.7, 1 - far / h); digits.rgb.set(main(k < n / 2 ? blue : orange, side), q * 3)
  })
  return { digits, outline: new Outline(g, x => { x.lineCap = 'round'; x.lineWidth = bar + 0.05; tall.forEach((h, k) => { const u = (k + 0.5) / n; x.beginPath(); x.moveTo(u, 0.5 - h / 2); x.lineTo(u, 0.5 + h / 2); x.stroke() }) }) }
}

/** A letter typed in digits, with the signature lifted out of it: larger than it was, and it no longer keeps to the page. */
function signature(g: Grid, inner: Grid, night: boolean): Picture {
  const side = sideOf(night), { cols } = inner, high = spotOf(inner).h, name = (x: CanvasRenderingContext2D, wide: number) => { x.save(); x.lineCap = x.lineJoin = 'round'; x.translate(-0.012, 0.425); x.scale(0.00335, 0.00345); x.lineWidth = wide; x.stroke(new Path2D(signed)); x.restore() }
  const digits = sketch(inner, x => { x.strokeStyle = css(main(blue, side)); name(x, 7) }), clear = read(inner, x => name(x, 20))
  /** A row of words, in digits of `k` cells. */
  const row = (v: number, to: number, k: number, color: number[], ink: number, words = true) => {
    const j = Math.round((v * high) / k) * k
    for (let i = Math.round((0.2 * cols) / 6) * 6, left = 6; i < to * cols; i += k) {
      if (words && left-- <= 0) { left = 2 + Math.floor(luck(i * 31 + j * 7) * 7); continue }
      const own = ink + (luck(i * 3 + j * 11) - 0.5) * 0.4
      for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const q = (j + b) * cols + i + a; if (!clear[q * 4 + 3]) { digits.ink[q] = own; digits.size[q] = k; digits.rgb.set(color, q * 3) } }
    }
  }
  const pen = main(gray, side)
  row(0.09, 0.46, 3, gray[side](night ? 0.2 : 0.8), 0.8)
  for (const [v, to] of [[0.19, 0.8], [0.235, 0.77], [0.28, 0.8], [0.325, 0.74], [0.37, 0.5]]) row(v, to, 2, pen, 0.5)
  row(0.9, 0.8, 1, main(orange, side), 0.8, false)
  return { digits, outline: new Outline(g, x => { x.beginPath(); x.roundRect(0.13, 0.02, 0.74, 0.96, 0.02); x.fill(); name(x, 20) }) }
}

/** A portrait in which one part was changed: it doesn't line up with the rest, and it's marked. */
function screening(g: Grid, inner: Grid, night: boolean): Picture {
  const [l, r, t, b] = [0.5, 0.86, 0.3, 0.52], whole = person('screening'), out = people(g, inner, night, x => { whole(x); x.save(); x.beginPath(); x.rect(l, t, r - l, b - t); x.clip(); x.clearRect(l, t, r - l, b - t); x.translate(0.055, 0); whole(x); x.restore() }), hot = orange[sideOf(night)], { ink, rgb } = out.digits
  each(inner, (q, u, v) => { if (u > l && u < r && v > t && v < b) rgb.set(hot(night ? 0.85 - ink[q] * 0.6 : 0.12 + ink[q] * 0.7), q * 3) })
  return out
}

/** From coarse to fine: the same portrait, sharper with every step to the right. */
function files(g: Grid, inner: Grid, night: boolean): Picture {
  const out = people(g, inner, night, person('file-tools')), { ink, rgb, size } = out.digits, { cols, rows } = inner, steps: [number, number][] = [[0.37, 6], [0.48, 3], [0.58, 2]]
  let from = 0
  for (const [to, k] of steps) {
    const end = Math.round((to * cols) / 6) * 6
    for (let j = 0; j < rows; j += k) for (let i = from; i < end; i += k) {
      const sum = [0, 0, 0, 0], all = (f: (q: number) => void) => { for (let b = j; b < Math.min(rows, j + k); b++) for (let a = i; a < i + k; a++) f(b * cols + a) }
      let n = 0; all(q => { if (ink[q]) { n++; sum[3] += ink[q]; for (let m = 0; m < 3; m++) sum[m] += rgb[q * 3 + m] } })
      if (n) all(q => { size[q] = k; ink[q] = sum[3] / n; for (let m = 0; m < 3; m++) rgb[q * 3 + m] = sum[m] / n })
    }
    from = end
  }
  return out
}

/** A model: layer on layer, or one version on top of the other. */
function models(g: Grid, inner: Grid, night: boolean): Picture {
  const w = 0.45, h = 0.16, at = (k: number) => 0.205 + k * 0.196, digits = blank(inner.cols * inner.rows)
  each(inner, (q, u, v) => {
    for (let k = 0; k < 4; k++) { // The first sheet that covers a cell is the one on top.
      const x = (u - 0.5) / w, y = (v - at(k)) / h, a = (y + x + 1) / 2, b = (y - x + 1) / 2, inside = Math.min(a, 1 - a, b, 1 - b)
      if (inside < -0.055) continue
      if (inside < 0) break // A gap around each sheet, so it lies clear of the one below it.
      digits.ink[q] = clamp(0.3 + 0.7 * (0.5 + 0.5 * Math.sin(a * 5.2 + k * 1.7) * Math.cos(b * 4.1 - k))); digits.rgb.set(tone(night, a), q * 3); break
    }
  })
  return { digits, outline: new Outline(g, x => { for (let k = 0; k < 4; k++) { const v = at(k), s = 1.13; x.beginPath(); x.moveTo(0.5, v - h * s); x.lineTo(0.5 + w * s, v); x.lineTo(0.5, v + h * s); x.lineTo(0.5 - w * s, v); x.fill() } }) }
}

/** The photo behind a picture, if there is one. */
export const photoOf: Partial<Record<Scene, string>> = { face: 'face-1', screening: 'screening', image: 'file-tools' }
/** Whether a picture can be drawn already. The people have to load first. */
export const drawable = (scene: Scene) => !photoOf[scene] || !!cutouts[photoOf[scene]]

/** Works out a picture: its outline for the grid of the field, and its digits for a finer one that covers only the picture. */
export function picture(scene: Scene, g: Grid, inner: Grid, night: boolean): Picture {
  if (!drawable(scene)) return { outline: new Outline(g) }
  switch (scene) {
    case 'face': return people(g, inner, night, person('face-1'))
    case 'voice': return voice(g, inner, night)
    case 'signature': return signature(g, inner, night)
    case 'screening': return screening(g, inner, night)
    case 'image': return files(g, inner, night)
    case 'models': return models(g, inner, night)
    default: return { outline: new Outline(g, standing(g)) }
  }
}
