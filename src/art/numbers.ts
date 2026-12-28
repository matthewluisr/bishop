/*
 * Pictures made of digits. Every cell of a grid holds a value from 0 to 1: 0 is thin and pale, 9 is heavy.
 * That's also how an engine gets a picture: as a table of numbers. Nothing here knows about the page; see `ui/Numbers.tsx` for that.
 */
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

/** How many cells there are, how large one is in canvas pixels, and how many canvas pixels make one on the page. */
export interface Grid { cols: number; rows: number; cw: number; ch: number; scale: number; /** Where the picture itself stands, in cells, when something goes on around it. */ spot?: Spot; /** Where the bishop stands: how low its foot is and how tall it is, as parts of the spot. */ stand?: { foot: number; tall: number } }
interface Spot { x: number; y: number; w: number; h: number }
export const spotOf = (g: Grid): Spot => g.spot ?? { x: 0, y: 0, w: g.cols, h: g.rows }
/** How heavy each cell's digit is, its color, and how many cells wide and high the digit is. A large one is spread over all of its cells. */
export interface Cells { ink: Float32Array; rgb: Float32Array; size: Uint8Array }
export const blank = (n: number): Cells => ({ ink: new Float32Array(n), rgb: new Float32Array(n * 3), size: new Uint8Array(n).fill(1) })

/** Goes past the cells of a grid. `u` and `v` say where each one is in the picture itself, from 0 to 1. Around it they go on in both directions. */
export function each(g: Grid, f: (q: number, u: number, v: number, i: number, j: number) => void) {
  const { x, y, w, h } = spotOf(g)
  for (let j = 0, q = 0; j < g.rows; j++) for (let i = 0, v = (j + 0.5 - y) / h; i < g.cols; i++) f(q++, (i + 0.5 - x) / w, v, i, j)
}

/** A steady bit of chance for every cell, so neighbors with the same value don't all show the same digit. */
const chance = Float32Array.from({ length: 1 << 15 }, (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647 })())
export const luck = (i: number) => chance[i & 32767]

/** How high a digit's cell is, for its width. */
export const TALL = 1.4
const DIGITS = '0123456789', LEVELS = 16, FONT = '"Azeret Mono"'
export let here = false
/** The digits need their typeface. */
export const ready = Promise.all([200, 500, 860].map(w => document.fonts.load(`${w} 12px ${FONT}`))).then(() => { sheets.clear(); here = true })

/** Every sign a picture can use, drawn once, one below the other: how solid each of its pixels is. */
export type Sheet = Uint8Array
const sheets = new Map<string, Sheet>()
/** Makes a sheet the first time it's asked for. `one` draws a sign with its corner at 0, 0. `strong` says how solid it gets. */
export function sheetOf(name: string, w: number, h: number, n: number, one: (x: CanvasRenderingContext2D, k: number) => void, strong: (k: number) => number): Sheet {
  const key = `${name} ${w} ${h}`, had = sheets.get(key)
  if (had) return had
  const c = document.createElement('canvas'), x = (c.width = w, c.height = h * n, c.getContext('2d', { willReadFrequently: true })!)
  for (let k = 0; k < n; k++) { x.save(); x.beginPath(); x.rect(0, k * h, w, h); x.clip(); x.translate(0, k * h); one(x, k); x.restore() }
  const p = x.getImageData(0, 0, w, h * n).data, out = new Uint8Array(w * h * n)
  for (let m = 0; m < out.length; m++) out[m] = p[m * 4 + 3] * strong((m / w / h) | 0)
  sheets.set(key, out)
  return out
}
/** The digits: ten in every weight. The palest ones fade away, so nothing ends in a hard edge. */
export const digits = (w: number, h: number) => sheetOf('digits', w, h, LEVELS * 10, (x, k) => {
  x.font = `${Math.round(300 + (((k / 10) | 0) / (LEVELS - 1)) ** 0.7 * 600)} ${h * 1.1}px ${FONT}, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(DIGITS[k % 10], w / 2, h * 0.53)
}, k => { const ink = ((k / 10) | 0) / (LEVELS - 1); return (0.42 + 0.58 * Math.min(1, ink * 1.7)) * Math.min(1, ink / 0.1) })
/** Shakes the digits, for numbers that are on the move. */
export type Stir = (q: number) => number
/** Where a cell's digit is on the sheet. */
export const digit = (q: number, ink: number, stir?: Stir) => Math.round(ink * (LEVELS - 1)) * 10 + clamp(Math.round(ink * 9.4 + (luck(q) - 0.5) * 1.2 + (stir ? stir(q) : 0)), 0, 9)
export const FAINT = 0.035
export const colorOf = (rgb: ArrayLike<number>, m = 0) => (rgb[m + 2] << 16) | (rgb[m + 1] << 8) | rgb[m]

/** Writes one sign, or a part of a large one. `m` is where it starts on the sheet and `wide` how wide the sheet is. */
function stamp(px: Uint32Array, at: number, line: number, w: number, h: number, rgb: number, sheet: Sheet, m: number, wide: number) {
  for (let y = 0; y < h; y++, at += line, m += wide) for (let k = 0; k < w; k++) px[at + k] = (sheet[m + k] << 24) | rgb
}

/**
 * A canvas that remembers what stands in each of its cells. Only what's different is written, so a whole page can change all the time and hardly takes any work.
 * It writes the pixels itself and hands them over as one picture: asking the canvas for thousands of signs one by one takes ten times as long.
 */
export class Slate {
  private picture: ImageData; private px: Uint32Array; private keys: Int32Array; private colors: Uint32Array
  private left = 0; private right = 0; private top = 0; private foot = 0 // What's different and hasn't been handed over, in cells.
  constructor(private x: CanvasRenderingContext2D, readonly cols: number, readonly rows: number, readonly cw: number, readonly ch: number) {
    x.canvas.width = cols * cw; x.canvas.height = rows * ch
    this.picture = new ImageData(cols * cw, rows * ch); this.px = new Uint32Array(this.picture.data.buffer); this.keys = new Int32Array(cols * rows); this.colors = new Uint32Array(cols * rows)
  }
  /** Whether a cell has this in it already. `key` stands for the sign, and 0 for none. */
  has(i: number, j: number, key: number, rgb: number) { const q = j * this.cols + i; return this.keys[q] === key && (!key || this.colors[q] === rgb) }
  /** Puts a sign in a cell. Go row by row. */
  put(i: number, j: number, key: number, rgb: number, sheet?: Sheet, m = 0, wide = this.cw) {
    const { cols, cw, ch } = this, q = j * cols + i, line = cols * cw, at = j * ch * line + i * cw
    this.keys[q] = key; this.colors[q] = rgb
    if (sheet) stamp(this.px, at, line, cw, ch, rgb, sheet, m, wide); else for (let y = 0; y < ch; y++) this.px.fill(0, at + y * line, at + y * line + cw)
    if (this.right && j > this.foot) this.hand()
    if (!this.right) { this.left = i; this.right = i + 1; this.top = j } else { this.left = Math.min(this.left, i); this.right = Math.max(this.right, i + 1) }
    this.foot = j + 1
  }
  /** Hands over what's different since the last time. */
  hand() { const { cw, ch, left, right, top, foot } = this; if (right) this.x.putImageData(this.picture, 0, 0, left * cw, top * ch, (right - left) * cw, (foot - top) * ch); this.right = 0 }
}

/** A few pictures to write in, so moving digits don't leave a new one behind every time. */
const pads: ImageData[] = []
function pad(w: number, h: number) {
  const at = pads.findIndex(p => p.width === w && p.height === h), p = at < 0 ? new ImageData(w, h) : pads.splice(at, 1)[0]
  pads.unshift(p); pads.length = Math.min(pads.length, 6)
  return p
}
/** Draws a whole grid of digits at once, for one that's new every time. */
export function draw(x: CanvasRenderingContext2D, g: Grid, c: Cells, { stir }: { stir?: Stir } = {}) {
  const { cols, cw, ch } = g, w = cols * cw, sheet = digits(cw, ch), picture = pad(w, g.rows * ch), px = new Uint32Array(picture.data.buffer)
  px.fill(0)
  for (let q = 0; q < c.ink.length; q++) if (c.ink[q] >= FAINT) stamp(px, ((q / cols) | 0) * ch * w + (q % cols) * cw, w, cw, ch, colorOf(c.rgb, q * 3), sheet, digit(q, c.ink[q], stir) * cw * ch, cw)
  x.putImageData(picture, 0, 0)
}

/* Color. Steps between two colors are taken in OKLab, so blue doesn't turn gray on its way to black. */
const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
const lab = (h: string) => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16))), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s] }
const rgb = ([L, a, b]: number[]) => { const l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3; return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map(v => gam(clamp(v))) }
export type Ramp = (t: number) => number[]
export function ramp(...stops: [number, string][]): Ramp {
  const list = stops.map(([p, h]) => [p, lab(h)] as const), table = Array.from({ length: 128 }, (_, n) => { const t = n / 127; let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const [a, A] = list[i], [b, B] = list[i + 1], k = clamp((t - a) / (b - a)); return rgb(A.map((v, j) => v + (B[j] - v) * k)) })
  return t => table[Math.round(clamp(t) * 127)]
}
/** The two answer colors as light: blue on the left-hand face, orange on the right-hand one. From light to dark. */
export const blue = { light: ramp([0, '#7d9cff'], [0.42, '#3559e0'], [0.8, '#1a2a86'], [1, '#0f1747']), dark: ramp([0, '#e6ecff'], [0.4, '#9db4ff'], [0.75, '#5f7cf5'], [1, '#4058c8']) }
export const orange = { light: ramp([0, '#ff9a63'], [0.42, '#e8562a'], [0.8, '#97290f'], [1, '#4a1409']), dark: ramp([0, '#ffeadd'], [0.4, '#ffab80'], [0.75, '#ee6a3a'], [1, '#b0451f']) }
/** Before there's an answer. */
export const gray = { light: ramp([0, '#b9bcc2'], [0.42, '#767a81'], [0.8, '#383b40'], [1, '#101113']), dark: ramp([0, '#ffffff'], [0.4, '#c3c6cc'], [0.75, '#7d8189'], [1, '#54575e']) }

/** Digits from anything that can be drawn. `paint` works on a square from 0 to 1. */
export type Paint = (x: CanvasRenderingContext2D) => void
const reader = document.createElement('canvas')
/** Draws something small, with one pixel for each cell or for a part of one, and reads it. */
export function read(g: Grid, paint: Paint, fine = 1) {
  reader.width = g.cols * fine; reader.height = g.rows * fine
  const x = reader.getContext('2d', { willReadFrequently: true })!, { x: left, y: top, w, h } = spotOf(g)
  x.imageSmoothingQuality = 'high'; x.translate(left * fine, top * fine); x.scale(w * fine, h * fine); paint(x)
  return x.getImageData(0, 0, reader.width, reader.height).data
}
/** The mean of what's around each cell, `r` cells far. */
function soften(g: Grid, v: Float32Array, r: number) {
  const out = new Float32Array(v.length), pass = (from: Float32Array, to: Float32Array, n: number, many: number, next: number, line: number) => { for (let a = 0; a < many; a++) { let sum = 0; for (let k = -r; k < n; k++) { if (k + r < n) sum += from[a * line + (k + r) * next]; if (k - r - 1 >= 0) sum -= from[a * line + (k - r - 1) * next]; if (k >= 0) to[a * line + k * next] = sum } } }, half = new Float32Array(v.length)
  for (let n = 0; n < 2; n++) { pass(n ? out : v, half, g.cols, g.rows, 1, g.cols); pass(half, out, g.rows, g.cols, g.cols, 1) }
  return out
}

/** A photo in its own colors. What's see-through in it stays empty. `detail` says how much what's fine in it stands out from what's around it. */
export function photo(g: Grid, paint: Paint, night: boolean, detail = 0): Cells {
  const p = read(g, paint), n = g.cols * g.rows, out = blank(n), light = new Float32Array(n), full = new Float32Array(n)
  for (let q = 0; q < n; q++) { full[q] = p[q * 4 + 3] / 255; light[q] = ((0.3 * p[q * 4] + 0.59 * p[q * 4 + 1] + 0.11 * p[q * 4 + 2]) / 255) * full[q] }
  const r = Math.max(2, Math.round(g.cols / 26)), around = detail ? soften(g, light, r) : light, count = detail ? soften(g, full, r) : full
  for (let q = 0; q < n; q++) {
    if (full[q] < 0.03) continue
    const was = light[q] / full[q], l = clamp(was + (was - around[q] / count[q]) * detail), c = [0, 1, 2].map(k => (p[q * 4 + k] / 255) * (l / Math.max(was, 0.02))), mean = (c[0] + c[1] + c[2]) / 3
    out.ink[q] = clamp(0.26 + (night ? l : 1 - 0.92 * l ** 0.8) * 0.82)
    // A digit covers only a part of its cell, so its color is stronger than in the photo: darker on white, lighter on black.
    for (let k = 0; k < 3; k++) { const z = mean + (c[k] - mean) * (night ? 1.2 : 1.3); out.rgb[q * 3 + k] = 255 * clamp(night ? z * 1.12 + 0.08 : 1 - (1 - z) * 1.5) }
  }
  return out
}
/** A drawing in one color for each part. How solid it is gives the weight. */
export function sketch(g: Grid, paint: Paint): Cells {
  const p = read(g, paint), out = blank(g.cols * g.rows)
  for (let q = 0; q < out.ink.length; q++) { out.ink[q] = p[q * 4 + 3] / 255; for (let k = 0; k < 3; k++) out.rgb[q * 3 + k] = p[q * 4 + k] }
  return out
}
