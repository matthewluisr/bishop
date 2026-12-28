import { shapes } from '../ui/Brand'

/*
 * Forms in relief, as maps. Nothing here is ever drawn as a shape: `press.ts` draws lines that go over the heights, and the forms show because the lines bend and swell there.
 * One unit is a unit of the logo's 120-unit grid. `u` runs from the middle line of the mark to the right, and `v` from its top down.
 */

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

const FROM = -20, SPAN = 160, FINE = 16
/**
 * The outline of the piece comes out of the logo itself, so there's only one line to change: the edge of the face on the left, from the tip of the bishop's head to its foot, as curves that never turn back on their way down. On the far side of it, whoever knows the logo sees a face.
 * A ball floats over the tip, and in the picture the foot goes on past the edge of the page.
 */
const [, line, ...at] = shapes.large.match(/^M(.+? 120)C.+ZM60 ([\d.]+)A([\d.]+).+ZM([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)L/)!, [top, size, a, b, c, d] = at.map(Number)
export const tip = +line.split(/[ C]/)[1], ball = { at: top + size, r: size }
/** Where the cut in its head ends, close to the middle. It runs up from there to the right, halfway between level and upright. The large pictures leave it out. */
export const cut = { u: (a + c) / 2 - 60, v: (b + d) / 2 }
/** How far it is from the middle line at every height, as a list. */
const outline = (() => {
  const p = line.match(/[\d.]+/g)!.map((n, i) => (i % 2 ? +n : 60 - +n)), list = new Float32Array(SPAN * FINE + 2).fill(p[0])
  let [u, v] = p
  for (let k = 0; k + 7 < p.length; k += 6) for (let n = 1; n <= 64; n++) {
    const t = n / 64, s = 1 - t, at = (o: number) => s ** 3 * p[k + o] + 3 * s * s * t * p[k + 2 + o] + 3 * s * t * t * p[k + 4 + o] + t ** 3 * p[k + 6 + o], a = at(0), b = at(1)
    for (let i = Math.ceil((v - FROM) * FINE); i <= (b - FROM) * FINE; i++) list[i] = u + ((a - u) * (i / FINE + FROM - v)) / Math.max(1e-6, b - v)
    u = a; v = b
  }
  return list.fill(u, Math.ceil((v - FROM) * FINE))
})()
/** How wide the piece is on either side of the middle line. It's a turned piece, so that's all there is to know. Between its tip and the ball there's nothing. */
export const radius = (v: number) => {
  if (v < ball.at + ball.r + 0.1) return Math.sqrt(Math.max(0, ball.r ** 2 - (v - ball.at) ** 2))
  const t = clamp((v - FROM) * FINE, 0, SPAN * FINE), i = Math.min(t | 0, SPAN * FINE - 1)
  return outline[i] + (outline[i + 1] - outline[i]) * (t - i)
}

/** Every map covers the same part of the plane, so one can bend into another. */
export const LEFT = -100, TOP = -14, WIDE = 200, TALL = 150, CELLS = 4, COLS = WIDE * CELLS, ROWS = TALL * CELLS
/**
 * What a picture is made of: two times four numbers for each cell. The lines do one thing inside the outline of a piece, and another one outside. Both are worked out a few cells past the outline, so nothing gets mixed there, and it's as sharp as the screen allows.
 */
export interface Relief {
  /**
   * 0: how far the closest outline is, in units, and below zero inside. This only has to be right close to one.
   * 1: inside, the square of how far the lines are pushed down, in units. A square runs straight through an outline, where the edge of something round stands upright.
   * 2: outside, how far they're pushed down to get around a piece.
   * 3: outside, how far the next piece is, in units, measured so that it has no creases.
   */
  form: Float32Array
  /**
   * How heavy the lines are, from 0 to 127, and below zero how much of them is missing. 0: inside, in daylight. 1: inside, under the lamp, where light and shade change places. 2: outside, on top of what they have there anyway.
   * 3: how coarse the screen is. At 127, one heavy line takes the place of three. Below zero, that's only so inside.
   */
  tone: Int8Array
}
/** Farther than this, nothing is close to a piece any more. */
export const AWAY = 99
/** Working out a map takes a moment. It stops often, so the page can go on in between. */
export type Slowly<T> = Generator<void, T>

/** How far every cell close to a line is from it, in units. Each line is a list of points: across, down, across, down. */
export function trace(lines: number[][], reach: number) {
  const far = new Float32Array(COLS * ROWS).fill(AWAY), R = reach * CELLS
  for (const line of lines) for (let k = 2; k < line.length; k += 2) {
    const a = (line[k - 2] - LEFT) * CELLS - 0.5, b = (line[k - 1] - TOP) * CELLS - 0.5, dx = (line[k] - line[k - 2]) * CELLS, dy = (line[k + 1] - line[k - 1]) * CELLS, l2 = dx * dx + dy * dy || 1
    const l = Math.max(0, Math.ceil(a + Math.min(dx, 0) - R)), r = Math.min(COLS - 1, a + Math.max(dx, 0) + R), end = Math.min(ROWS - 1, b + Math.max(dy, 0) + R)
    for (let j = Math.max(0, Math.ceil(b + Math.min(dy, 0) - R)); j <= end; j++) for (let i = l; i <= r; i++) {
      const x = i - a, y = j - b, t = clamp((x * dx + y * dy) / l2), q = j * COLS + i
      far[q] = Math.min(far[q], Math.sqrt((x - t * dx) ** 2 + (y - t * dy) ** 2) / CELLS)
    }
  }
  return far
}

/** A value between the cells of a map. */
function between(m: ArrayLike<number>, cols: number, rows: number, x: number, y: number) {
  x = clamp(x, 0, cols - 1.001); y = clamp(y, 0, rows - 1.001)
  const i = x | 0, j = y | 0, s = x - i, t = y - j, q = j * cols + i
  return (m[q] * (1 - s) + m[q + 1] * s) * (1 - t) + (m[q + cols] * (1 - s) + m[q + cols + 1] * s) * t
}
/**
 * Lets what's known in some places spread over all the others, as warmth does: calm everywhere, and without a crease. `known` says what a cell is worth, or NaN where that has to be found out. After `far` cells only a third of it is left.
 * From coarse to fine, so it takes little work.
 */
export function* spread(cols: number, rows: number, far: number, known: (i: number, j: number, of: number) => number): Slowly<Float32Array> {
  let last: Float32Array | null = null, wide = 0, high = 0
  for (const k of [8, 4, 2, 1]) {
    const c = Math.ceil(cols / k), r = Math.ceil(rows / k), h = new Float32Array(c * r), free = new Uint8Array(c * r), share = 1 / (4 + (k / far) ** 2)
    for (let j = 0, q = 0; j < r; j++) for (let i = 0; i < c; i++, q++) { const x = known(i, j, k); if (x === x) h[q] = x; else { free[q] = 1; if (last) h[q] = between(last, wide, high, i / 2 - 0.25, j / 2 - 0.25) } }
    yield
    for (let n = last ? 24 : 216, over = last ? 1.6 : 1.9; n--;) {
      for (let j = 0; j < r; j++) {
        const up = j ? -c : 0, down = j < r - 1 ? c : 0
        for (let i = (j ^ n) & 1; i < c; i += 2) { const q = j * c + i; if (free[q]) h[q] += ((h[q - (i ? 1 : 0)] + h[q + (i < c - 1 ? 1 : 0)] + h[q + up] + h[q + down]) * share - h[q]) * over }
      }
      if (k < 3 && n % 4 === 0) yield
    }
    last = h; wide = c; high = r
  }
  return last!
}
