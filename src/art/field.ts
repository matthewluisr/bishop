import { blue, clamp, colorOf, luck, orange, ramp, read, sheetOf, spotOf, step, type Grid, type Paint, type Slate } from './numbers'

/*
 * The field: signs on square cells, . : - + * ◦ •, over a full page. It gathers around the outline of whatever is shown and thins out away from it, in slow waves.
 * What's shown is cut out of it. So every picture is made in the same way, and one turns into the next by its outline.
 */

/** Signs from light to heavy: how much of its cell each step covers. Within a sign it grows, and where one turns into the next both cover the same. The ring closes and turns into the dot. */
const MARKS = 64, COVERS = [[0, 0.018], [0.1, 0.045], [0.24, 0.075], [0.38, 0.105], [0.53, 0.15], [0.68, 0.2], [0.82, 0.302], [1, 0.4]], RING = 0.31
/** They're drawn as shapes, because not every computer has them in a font. */
const signs = (cw: number) => sheetOf('signs', cw, cw, MARKS, (x, k) => {
  const p = (k + 0.5) / MARKS, at = COVERS.findIndex(([to]) => p < to), [a, A] = COVERS[at - 1], [b, B] = COVERS[at], area = A + ((B - A) * (p - a)) / (b - a)
  const dot = (y: number, r: number) => { x.beginPath(); x.arc(0, y, r, 0, 7); x.fill() }, arms = (n: number, long: number) => { const wide = (area / n / long) * (1 + n * 0.06); for (let i = 0; i < n; i++) { x.save(); x.rotate((i * Math.PI) / n + (n === 3 ? Math.PI / 2 : 0)); x.fillRect(-long / 2, -wide / 2, long, wide); x.restore() } }
  x.translate(cw / 2, cw / 2); x.scale(cw, cw)
  if (at === 2) for (const y of [-0.2, 0.2]) dot(y, Math.sqrt(area / 2 / Math.PI))
  else if (at === 3) arms(1, 0.56); else if (at === 4) arms(2, 0.6); else if (at === 5) arms(3, 0.62)
  else if (at === 6) { const hole = Math.sqrt(Math.max(0, RING ** 2 - area / Math.PI)); x.beginPath(); x.arc(0, 0, RING, 0, 7); x.moveTo(hole, 0); x.arc(0, 0, hole, 0, 7); x.fill('evenodd') }
  else dot(0, Math.sqrt(area / Math.PI))
}, k => 0.62 + 0.38 * Math.min(1, ((k + 0.5) / MARKS) * 1.5))

const FINE = 2, AWAY = 1e4
/** Distances to the nearest cell that `solid` covers, squared. A cell that's covered in part counts from its middle. (Felzenszwalb and Huttenlocher) */
function nearest(solid: (q: number) => number, cols: number, rows: number) {
  const n = Math.max(cols, rows), f = new Float64Array(cols * rows), at = new Int32Array(n), edge = new Float64Array(n + 1), line = new Float64Array(n)
  for (let q = 0; q < f.length; q++) { const s = solid(q); f[q] = s >= 1 ? 0 : s <= 0 ? AWAY ** 2 : Math.max(0, 0.5 - s) ** 2 }
  const pass = (from: number, next: number, n: number) => {
    at[0] = 0; edge[0] = -Infinity; edge[1] = Infinity; line[0] = f[from]
    for (let q = 1, k = 0, s = 0; q < n; q++) { line[q] = f[from + q * next]; do { const r = at[k]; s = (line[q] - line[r] + q * q - r * r) / (q - r) / 2 } while (s <= edge[k] && --k > -1); at[++k] = q; edge[k] = s; edge[k + 1] = Infinity }
    for (let q = 0, k = 0; q < n; q++) { while (edge[k + 1] < q) k++; f[from + q * next] = line[at[k]] + (q - at[k]) ** 2 }
  }
  for (let i = 0; i < cols; i++) pass(i, cols, rows)
  for (let j = 0; j < rows; j++) pass(j * cols, 1, cols)
  return f
}

const mask = new Uint8Array(1 << 14)
/** The outline of what's shown. It knows how far every place is from it, in cells: more than 0 is outside, less than 0 is inside. */
export class Outline {
  /** For the middle of every cell. */ readonly cell: Float32Array
  /** The same, finer. */ private far: Float32Array
  constructor(private g: Grid, paint?: Paint) {
    const cols = g.cols * FINE, rows = g.rows * FINE, far = (this.far = new Float32Array(cols * rows).fill(AWAY)); this.cell = new Float32Array(g.cols * g.rows)
    if (paint) { const p = read(g, paint, FINE), out = nearest(q => p[q * 4 + 3] / 255, cols, rows), into = nearest(q => 1 - p[q * 4 + 3] / 255, cols, rows); for (let q = 0; q < far.length; q++) far[q] = clamp(Math.sqrt(out[q]) - Math.sqrt(into[q]), -AWAY, AWAY) / FINE }
    this.rest()
  }
  private rest() { const { cols, rows } = this.g, wide = cols * FINE, { far, cell } = this; for (let j = 0, q = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const m = j * FINE * wide + i * FINE; cell[q++] = (far[m] + far[m + 1] + far[m + wide] + far[m + wide + 1]) / 4 } }
  /** Turns into something between two others. `part` says how much of the second one, for each height from 0 to 1. */
  between(a: Outline, b: Outline, part: (v: number) => number) {
    const wide = this.g.cols * FINE, rows = this.g.rows * FINE
    for (let j = 0, q = 0; j < rows; j++) for (let i = 0, k = part((j + 0.5) / rows); i < wide; i++, q++) this.far[q] = a.far[q] + (b.far[q] - a.far[q]) * k
    this.rest()
  }
  /** How far a place is, in cells from the corner. */
  at(x: number, y: number) { const i = clamp((x * FINE) | 0, 0, this.g.cols * FINE - 1), j = clamp((y * FINE) | 0, 0, this.g.rows * FINE - 1); return this.far[j * this.g.cols * FINE + i] }
  /** How much of each pixel in an area is outside, or inside with some room to spare. `x`, `y`, `w` and `h` are in pixels. */
  cut(x: number, y: number, w: number, h: number, inside = false, room = 0) {
    const { far, g: { cw, cols, rows } } = this, unit = FINE / cw, wide = cols * FINE, high = rows * FINE
    for (let k = 0, n = 0; k < h; k++) {
      const b = clamp((y + k + 0.5) * unit - 0.5, 0, high - 1.001), j = b | 0, t = b - j
      for (let m = 0; m < w; m++) { const a = clamp((x + m + 0.5) * unit - 0.5, 0, wide - 1.001), i = a | 0, s = a - i, q = j * wide + i, d = (far[q] * (1 - s) + far[q + 1] * s) * (1 - t) + (far[q + wide] * (1 - s) + far[q + wide + 1] * s) * t; mask[n++] = 255 * clamp(0.5 + (inside ? -d - room : d) * cw) }
    }
    return mask
  }
}

/** A sine, from a table: a full page needs a hundred thousand of them for every step. */
const curve = Float32Array.from({ length: 4096 }, (_, k) => Math.sin((k / 2048) * Math.PI)), wave = (a: number) => curve[Math.floor(a * (2048 / Math.PI)) & 4095]
/** How strong the field is at the outline and far away from it, how far that reaches as a part of the picture's width, and how much the waves change. */
const NEAR = 0.86, FAR = 0.3, REACH = 0.5, SWING = 0.42
/**
 * Three long waves cross each other at a slant, and a smaller one goes out from the outline. So the field thins out in patches that wander, never in straight bands.
 * At the outline itself the waves hold still, so it stays sharp.
 */
export class Waves {
  /** From -1 to 1. */ readonly tide: Float32Array
  /** From 0 to 1. */ readonly strength: Float32Array
  private base = new Float32Array(1024); private give = new Float32Array(1024); private lift: Float32Array
  constructor(private g: Grid) {
    this.tide = new Float32Array(g.cols * g.rows); this.strength = new Float32Array(g.cols * g.rows); this.lift = new Float32Array(g.cols)
    const reach = spotOf(g).w * REACH
    for (let k = 0; k < 1024; k++) { const d = k / 8; this.base[k] = FAR + (NEAR - FAR) * Math.exp(-((d / reach) ** 1.6)); this.give[k] = SWING * step(0, reach * 0.7, d) }
  }
  at(time: number, { cell }: Outline) {
    const { g: { cols, rows, cw, scale }, tide, strength, base, give, lift } = this, unit = cw / scale / 16, t = time * 0.55
    for (let i = 0; i < cols; i++) lift[i] = 4 * wave(i * unit * 0.1 - t * 0.4)
    for (let j = 0, q = 0; j < rows; j++) for (let i = 0, push = 4 * wave(j * unit * 0.13 + t * 0.5); i < cols; i++, q++) {
      const x = i * unit + push, y = j * unit + lift[i], d = Math.abs(cell[q]), k = Math.min(1023, (d * 8) | 0)
      const w = (tide[q] = clamp(0.42 * (wave(x * 0.17 - y * 0.16 + t) + wave(y * 0.26 + x * 0.05 - t * 0.7) + wave((x + y) * 0.13 + t * 0.45) + 0.4 * wave(d * unit * 0.2 - t * 1.1)), -1, 1))
      strength[q] = clamp(base[k] + give[k] * w)
    }
    return strength
  }
}

/** The colors of the two faces, and what they turn into where they meet. */
const MAIN = { light: 0.42, dark: 0.75 }, hex = (c: number[]) => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`
export const main = (color: typeof blue, side: 'light' | 'dark') => color[side](MAIN[side])
const across = { light: ramp([0, hex(main(blue, 'light'))], [0.5, '#d42f9c'], [1, hex(main(orange, 'light'))]), dark: ramp([0, hex(main(blue, 'dark'))], [0.5, '#e055ae'], [1, hex(main(orange, 'dark'))]) }
/** The color at a place in the picture: blue on the left, orange on the right. The closer together the two faces are, from 0 to 1, the further the colors run into each other. */
export const tone = (night: boolean, u: number, mesh = 1) => across[night ? 'dark' : 'light'](mesh > 0.01 ? step(0.5 - 0.42 * mesh, 0.5 + 0.42 * mesh, u) : u < 0.5 ? 0 : 1)
export function tones(g: Grid, night: boolean, mesh = 1, out = new Uint32Array(g.cols * g.rows)) {
  const { x, w } = spotOf(g), side = across[night ? 'dark' : 'light'], table = Uint32Array.from({ length: 128 }, (_, n) => colorOf(side(n / 127)))
  for (let q = 0; q < out.length; q++) { const u = ((q % g.cols) + 0.5 - x) / w + (luck(q * 3 + 1) - 0.5) * 0.075 * mesh; out[q] = table[Math.round((mesh > 0.01 ? step(0.5 - 0.42 * mesh, 0.5 + 0.42 * mesh, u) : u < 0.5 ? 0 : 1) * 127)] }
  return out
}

/** Writes the field on a slate that holds its columns from `first` on. What's inside the outline stays empty. `moving`: the outline has changed. */
export function write(slate: Slate, g: Grid, first: number, strength: Float32Array, color: Uint32Array, outline: Outline, moving = false) {
  const { cols, rows, cw } = g, sheet = signs(cw)
  for (let j = 0; j < rows; j++) for (let k = 0, q = j * cols + first; k < slate.cols; k++, q++) {
    const d = outline.cell[q], p = strength[q], edge = d < 0.75, n = Math.min(MARKS - 1, (p * MARKS) | 0), key = d <= -0.75 || p < 0.012 ? 0 : n + 1 + (edge ? 128 : 0)
    if (slate.has(k, j, key, color[q]) && !(edge && key && moving)) continue
    if (key) slate.put(k, j, key, color[q], sheet, n * cw * cw, cw, edge ? outline.cut((first + k) * cw, j * cw, cw, cw) : undefined); else slate.put(k, j, 0, 0)
  }
  slate.hand()
}
