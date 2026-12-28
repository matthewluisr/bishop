/*
 * The board. The whole screen is divided into squares of one size, `--s`, and whatever changes, changes by squares that turn over.
 * Outlines are cut in quarter squares, so they can be read. Nothing slides and nothing goes out of focus.
 */

/** The four colors of the wall and what's behind it. They're in `index.css` too, for everything that isn't a picture. */
export const BLUE = '#183fa8', BLACK = '#141414', SKY = '#7bd2fa', NAVY = '#102d77', PALE = '#3358b0', WHITE = '#ffffff'

const root = document.documentElement, own = (name: string, or: number) => parseFloat(root.style.getPropertyValue(name)) || or
/** The side of a square in pixels, and the column where the picture on the start page begins. `first-paint.js` works them out. */
export const side = () => own('--s', 44)
export const middle = () => own('--x0', 16)

/** A number from 0 to 1 that looks like chance and is always the same for the same square. */
export function luck(i: number, j: number, salt = 0) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(salt, 1442695041)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export const clamp = (v: number, from = 0, to = 1) => Math.min(to, Math.max(from, v))
export const step = (from: number, to: number, v: number) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k) }

export type Paint = (x: CanvasRenderingContext2D) => void
export function canvas(w: number, h: number, paint?: Paint, read = false) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); if (paint) paint(c.getContext('2d', { willReadFrequently: read })!); return c }

/** Which cells a shape covers for at least half. One unit is one cell. */
export function cells(cols: number, rows: number, paint: Paint, least = 0.5) {
  if (!(cols > 0 && rows > 0)) return new Uint8Array() // Hidden, or not laid out yet.
  const d = canvas(cols, rows, paint, true).getContext('2d')!.getImageData(0, 0, cols, rows).data, on = new Uint8Array(cols * rows)
  for (let q = 0; q < on.length; q++) on[q] = d[q * 4 + 3] >= least * 255 ? 1 : 0
  return on
}

const AWAY = 1e4
/** How far every cell is from the outline of a shape, in cells: more than 0 is outside, less than 0 is inside. (Felzenszwalb and Huttenlocher) */
export function away(on: Uint8Array, cols: number, rows: number) {
  const n = Math.max(cols, rows), at = new Int32Array(n), edge = new Float64Array(n + 1), line = new Float64Array(n)
  const nearest = (what: 0 | 1) => {
    const f = Float64Array.from(on, v => (v === what ? 0 : AWAY ** 2))
    const pass = (from: number, next: number, n: number) => {
      at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity; line[0] = f[from]
      for (let q = 1, k = 0, s = 0; q < n; q++) { line[q] = f[from + q * next]; do { const r = at[k]; s = (line[q] - line[r] + q * q - r * r) / (q - r) / 2 } while (s <= edge[k] && --k > -1); at[++k] = q; edge[k] = s; edge[k + 1] = Infinity }
      for (let q = 0, k = 0; q < n; q++) { while (edge[k + 1] < q) k++; f[from + q * next] = line[at[k]] + (q - at[k]) ** 2 }
    }
    for (let i = 0; i < cols; i++) pass(i, cols, rows)
    for (let j = 0; j < rows; j++) pass(j * cols, 1, cols)
    return f
  }
  const out = nearest(1), into = nearest(0)
  return Float32Array.from(out, (v, q) => Math.min(AWAY, Math.sqrt(v)) - Math.min(AWAY, Math.sqrt(into[q])))
}

/**
 * The space between the two faces of the logo is a chess bishop. On the logo's grid of 120 units, with a foot that goes on below it.
 * Nose, lips and chin are drawn stronger than in the smooth logo, because the squares would swallow them.
 */
const PIECE = 'M28.8 120C29.17 118.73 29.47 114.3 31 112.4C32.53 110.5 35.42 109.53 38 108.6C40.58 107.67 44.33 107.7 46.5 106.8C48.67 105.9 50.62 104.33 51 103.2C51.38 102.07 50 100.93 48.8 100C47.6 99.07 44.6 98.57 43.8 97.6C43 96.63 43.3 95.17 44 94.2C44.7 93.23 46.7 92.6 48 91.8C49.3 91 51.27 90.27 51.8 89.4C52.33 88.53 51.97 87.37 51.2 86.6C50.43 85.83 47.8 85.5 47.2 84.8C46.6 84.1 46.77 83.13 47.6 82.4C48.43 81.67 51.4 81.2 52.2 80.4C53 79.6 52.93 78.43 52.4 77.6C51.87 76.77 50.43 76.17 49 75.4C47.57 74.63 44.53 73.97 43.8 73C43.07 72.03 43.5 70.63 44.6 69.6C45.7 68.57 48.7 67.73 50.4 66.8C52.1 65.87 54.1 65.13 54.8 64C55.5 62.87 55.48 61.58 54.6 60C53.72 58.42 51.27 56.5 49.5 54.5C47.73 52.5 45.25 50.42 44 48C42.75 45.58 41.92 42.83 42 40C42.08 37.17 42.83 33.67 44.5 31C46.17 28.33 49.42 26.07 52 24C54.58 21.93 58.67 19.5 60 18.6C61.33 19.5 65.42 21.93 68 24C70.58 26.07 73.83 28.33 75.5 31C77.17 33.67 77.92 37.17 78 40C78.08 42.83 77.25 45.58 76 48C74.75 50.42 72.27 52.5 70.5 54.5C68.73 56.5 66.28 58.42 65.4 60C64.52 61.58 64.5 62.87 65.2 64C65.9 65.13 67.9 65.87 69.6 66.8C71.3 67.73 74.3 68.57 75.4 69.6C76.5 70.63 76.93 72.03 76.2 73C75.47 73.97 72.43 74.63 71 75.4C69.57 76.17 68.13 76.77 67.6 77.6C67.07 78.43 67 79.6 67.8 80.4C68.6 81.2 71.57 81.67 72.4 82.4C73.23 83.13 73.4 84.1 72.8 84.8C72.2 85.5 69.57 85.83 68.8 86.6C68.03 87.37 67.67 88.53 68.2 89.4C68.73 90.27 70.7 91 72 91.8C73.3 92.6 75.3 93.23 76 94.2C76.7 95.17 77 96.63 76.2 97.6C75.4 98.57 72.4 99.07 71.2 100C70 100.93 68.62 102.07 69 103.2C69.38 104.33 71.33 105.9 73.5 106.8C75.67 107.7 79.42 107.67 82 108.6C84.58 109.53 87.47 110.5 89 112.4C90.53 114.3 90.83 118.73 91.2 120V900H28.8Z'
/** Everything to the right of the left-hand face, when that one is on its own. */
const BESIDE = 'M900 900H28.8V120C29.17 118.73 29.47 114.3 31 112.4C32.53 110.5 35.42 109.53 38 108.6C40.58 107.67 44.33 107.7 46.5 106.8C48.67 105.9 50.62 104.33 51 103.2C51.38 102.07 50 100.93 48.8 100C47.6 99.07 44.6 98.57 43.8 97.6C43 96.63 43.3 95.17 44 94.2C44.7 93.23 46.7 92.6 48 91.8C49.3 91 51.27 90.27 51.8 89.4C52.33 88.53 51.97 87.37 51.2 86.6C50.43 85.83 47.8 85.5 47.2 84.8C46.6 84.1 46.77 83.13 47.6 82.4C48.43 81.67 51.4 81.2 52.2 80.4C53 79.6 52.93 78.43 52.4 77.6C51.87 76.77 50.43 76.17 49 75.4C47.57 74.63 44.53 73.97 43.8 73C43.07 72.03 43.5 70.63 44.6 69.6C45.7 68.57 48.7 67.73 50.4 66.8C52.1 65.87 54.1 65.13 54.8 64C55.5 62.87 55.48 61.58 54.6 60C53.72 58.42 51.27 56.5 49.5 54.5C47.73 52.5 45.25 50.42 44 48C42.75 45.58 41.92 42.83 42 40C42.08 37.17 42.83 33.67 44.5 31C46.17 28.33 49.42 26.07 52 24C54.58 21.93 58.67 19.5 60 18.6V-900H900Z'
/** The left-hand face itself, and everything to the left of it. */
const FACE = 'M-900 900H28.8V120C29.17 118.73 29.47 114.3 31 112.4C32.53 110.5 35.42 109.53 38 108.6C40.58 107.67 44.33 107.7 46.5 106.8C48.67 105.9 50.62 104.33 51 103.2C51.38 102.07 50 100.93 48.8 100C47.6 99.07 44.6 98.57 43.8 97.6C43 96.63 43.3 95.17 44 94.2C44.7 93.23 46.7 92.6 48 91.8C49.3 91 51.27 90.27 51.8 89.4C52.33 88.53 51.97 87.37 51.2 86.6C50.43 85.83 47.8 85.5 47.2 84.8C46.6 84.1 46.77 83.13 47.6 82.4C48.43 81.67 51.4 81.2 52.2 80.4C53 79.6 52.93 78.43 52.4 77.6C51.87 76.77 50.43 76.17 49 75.4C47.57 74.63 44.53 73.97 43.8 73C43.07 72.03 43.5 70.63 44.6 69.6C45.7 68.57 48.7 67.73 50.4 66.8C52.1 65.87 54.1 65.13 54.8 64C55.5 62.87 55.48 61.58 54.6 60C53.72 58.42 51.27 56.5 49.5 54.5C47.73 52.5 45.25 50.42 44 48C42.75 45.58 41.92 42.83 42 40C42.08 37.17 42.83 33.67 44.5 31C46.17 28.33 49.42 26.07 52 24C54.58 21.93 58.67 19.5 60 18.6V-900H-900Z'
/** Draws the bishop. `x` is its middle, `y` the top of the logo's grid and `unit` one unit of it, all in the units of the canvas. */
export const bishop = (x: number, y: number, unit: number, ball = true): Paint => c => { c.save(); c.translate(x - 60 * unit, y); c.scale(unit, unit); c.fill(new Path2D(PIECE)); if (ball) { c.beginPath(); c.arc(60, 8.8, 5.6, 0, 7); c.fill() } c.restore() }
export const beside = (x: number, y: number, unit: number): Paint => c => { c.save(); c.translate(x - 60 * unit, y); c.scale(unit, unit); c.fill(new Path2D(BESIDE)); c.restore() }
/** Draws one face, with everything behind it. `x` is the line in the middle of the logo, which its forehead touches. */
export const face = (x: number, y: number, unit: number, right = false): Paint => c => { c.save(); c.translate(x, y); c.scale(right ? -unit : unit, unit); c.translate(-60, 0); c.fill(new Path2D(FACE)); c.restore() }

/** Fills every cell that's on, `size` pixels wide. */
export function fill(x: CanvasRenderingContext2D, on: Uint8Array, cols: number, size: number) {
  for (let i = 0; i < on.length; ) { if (!on[i]) { i++; continue } let n = 1; while ((i + n) % cols && on[i + n]) n++; x.fillRect((i % cols) * size, ((i / cols) | 0) * size, n * size, size); i += n }
}

/** A picture that turns into the next one, square by square. Squares in which nothing changes stay as they are. */
export class Board {
  private x: CanvasRenderingContext2D; private w = 0; private h = 0; private scale = 1; private s = 44; private frame = 0
  constructor(private el: HTMLCanvasElement) { this.x = el.getContext('2d')! }
  /** Takes on a size, in pixels of the page. Says whether that's a new one: then the picture has to be drawn again. */
  fit(w: number, h: number, s = side()) {
    const scale = Math.min(devicePixelRatio || 1, 2)
    if (this.w === w && this.h === h && this.s === s && this.scale === scale) return false
    Object.assign(this, { w, h, s, scale }); this.el.width = Math.round(w * scale); this.el.height = Math.round(h * scale); Object.assign(this.el.style, { width: `${this.el.width / scale}px`, height: `${this.el.height / scale}px` })
    return true
  }
  private make(p: Paint) { return canvas(this.el.width, this.el.height, x => { x.scale(this.scale, this.scale); p(x) }) }
  /** At once. */
  set(p: Paint) { cancelAnimationFrame(this.frame); this.x.clearRect(0, 0, this.el.width, this.el.height); this.x.drawImage(this.make(p), 0, 0) }
  /** One square after another. `when` says when a square has its turn, from 0 to 1, and some of them show another color on the way. */
  turn(p: Paint, when: (across: number, down: number, chance: number) => number, ms = 460, between = 0.26) {
    cancelAnimationFrame(this.frame)
    const { x, el, s, scale } = this, next = this.make(p), cols = Math.ceil(this.w / s), rows = Math.ceil(this.h / s), u = s * scale, F = 8
    const small = (c: HTMLCanvasElement) => canvas(cols * F, rows * F, y => { y.imageSmoothingEnabled = false; y.drawImage(c, 0, 0, (el.width / u) * F, (el.height / u) * F) }, true).getContext('2d')!.getImageData(0, 0, cols * F, rows * F).data
    const a = small(el), b = small(next), list: { c: number; r: number; at: number; by: string }[] = [], start = performance.now()
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let same = true
      for (let j = 0; j < F && same; j++) for (let i = ((r * F + j) * cols + c) * F * 4, e = i + F * 4; i < e; i++) if (a[i] !== b[i]) { same = false; break }
      if (!same) list.push({ c, r, at: start + clamp(when((c + 0.5) / cols, (r + 0.5) / rows, luck(c, r, 91))) * ms, by: luck(c, r, 92) < between ? (luck(c, r, 93) < 0.6 ? SKY : BLUE) : '' })
    }
    const step = (now: number) => {
      let left = 0
      for (const q of list) {
        if (q.at < 0) continue
        if (now < q.at) { left++; continue }
        const l = Math.round(q.c * u), t = Math.round(q.r * u), w = Math.round((q.c + 1) * u) - l, h = Math.round((q.r + 1) * u) - t
        x.clearRect(l, t, w, h)
        if (q.by) { x.fillStyle = q.by; x.fillRect(l, t, w, h); q.by = ''; q.at = now + 70; left++ } else { x.drawImage(next, l, t, w, h, l, t, w, h); q.at = -1 }
      }
      if (left) this.frame = requestAnimationFrame(step)
    }
    this.frame = requestAnimationFrame(step)
  }
  stop() { cancelAnimationFrame(this.frame) }
}
