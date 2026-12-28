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
export const BISHOP = 'M95 120C95 112 91.97 107.9 87.2 107.4C82.43 106.9 78.78 103.38 78.4 99C78.14 96.01 79.5 95.4 79.4 92.4C79.3 89.6 73.9 88.6 73.8 85.6C73.66 81.6 79.2 81.19 79 78.4C78.79 75.41 75.6 73.29 72.4 73.4C70 73.48 67.05 71.57 67.4 69.6C69.66 56.8 83.13 53.9 83 46.4C82.74 31.4 67.97 25.97 60 20.8C52.03 25.97 37.26 31.4 37 46.4C36.87 53.9 50.34 56.8 52.6 69.6C52.95 71.57 50 73.48 47.6 73.4C44.4 73.29 41.21 75.41 41 78.4C40.8 81.19 46.34 81.6 46.2 85.6C46.1 88.6 40.7 89.6 40.6 92.4C40.5 95.4 41.86 96.01 41.6 99C41.22 103.38 37.57 106.9 32.8 107.4C28.03 107.9 25 112 25 120V480H95Z'
export const bishop: Paint = x => { x.save(); x.scale(1 / 120, 1 / 120); x.fill(new Path2D(BISHOP)); x.beginPath(); x.arc(60, 10, 6.8, 0, 7); x.fill(); x.restore() }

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
    default: return { outline: new Outline(g, bishop) }
  }
}
