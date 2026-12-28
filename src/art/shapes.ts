/*
 * What the water leaves clear. Two inks come in, jade from the left and orchid from the right, and where something matters they flow around it: the bishop, two empty portrait frames, a voice, a written line.
 * A form is drawn as it stands on the page, in the units of the logo: the bishop is 120 units high, and its middle is at x = 60. Its two edges are the two faces, and nothing more of them is ever shown.
 */

/** The middle of every form, where the two halves of a picture meet. */
export const MIDDLE = 60
/** The part of that space the edge of a form is worked out for. Beyond it, everything is far away. */
export const FORM = { x: -12, y: -18, w: 144, h: 142.667 }
/** Points of a field for each unit. */
const FINE = 3.5
export const FIELD = { w: Math.round(FORM.w * FINE), h: Math.round(FORM.h * FINE) }

/** A line that was written: a path of curves, and how thick the pen is where it's quick and where it's slow. */
interface Pen { path: string; thin: number; thick: number }
export interface Shape {
  /** Closed outlines of clear water. One inside another is ink again, and where one of these lies over the next, both are clear. */ clear?: string[]; pens?: Pen[]
  /** The same edge again, further and further out, like rings on water: how far apart, how wide each is, and how many. */ rings?: [every: number, wide: number, many: number]
  /** Each half ends in the middle, and has an edge of its own there when the two stand apart. */ parts?: boolean
  /** The left half is out of focus: by how many units its edge is blurred. */ blur?: number
  /** A veil of the right-hand ink lies over a part of what's clear. */ veil?: boolean
  /** Where these two ovals overlap, both inks lie on top of each other: the middle and half the size of each. */ both?: number[]
}

const disc = (x: number, y: number, r: number, s = r) => `M${x - r} ${y}A${r} ${s} 0 1 1 ${x + r} ${y}A${r} ${s} 0 1 1 ${x - r} ${y}Z`
/** The logo's bishop, without the cut in its head. Its foot runs on, so it's open towards the words below. */
const BISHOP = `M60 17.8C52.95 22.55 42.8 27.2 42.8 40.6C42.8 49.6 50.22 54.15 53.9 60.8C54.82 62.46 53.79 64.85 51.3 65.9C49.09 66.84 47.71 68.22 47.4 70.4C47.11 72.48 51.49 73.4 51.6 76.5C51.67 78.4 49.78 79.89 47.7 79.6C49.56 80 51.14 81.7 51 84.4C50.85 87.2 47.05 87.81 46.8 90.2C46.55 92.59 49.15 93.6 49.2 96.4C49.29 101.6 44.99 105.78 39 106.2C34.01 106.55 28.8 111.6 28.8 120V400H91.2V120C91.2 111.6 85.99 106.55 81 106.2C75.01 105.78 70.71 101.6 70.8 96.4C70.85 93.6 73.45 92.59 73.2 90.2C72.95 87.81 69.15 87.2 69 84.4C68.86 81.7 70.44 80 72.3 79.6C70.22 79.89 68.33 78.4 68.4 76.5C68.51 73.4 72.89 72.48 72.6 70.4C72.29 68.22 70.91 66.84 68.7 65.9C66.21 64.85 65.18 62.46 66.1 60.8C69.78 54.15 77.2 49.6 77.2 40.6C77.2 27.2 67.05 22.55 60 17.8Z${disc(60, 8.8, 5.6)}`
/** The top of the ball. Above it the two inks run into each other, and below it each stays on its side. */
export const CROWN = 3.2

/** A voice: one bar for each beat, quiet at both ends. */
const voice = (loud: number[]) => loud.map((v, i) => { const x = MIDDLE + (i - (loud.length - 1) / 2) * 6.1, r = 1.55; return `M${x - r} ${46 - v}a${r} ${r} 0 0 1 ${2 * r} 0V${46 + v}a${r} ${r} 0 0 1 ${-2 * r} 0Z` }).join('')
/** An empty oval frame: a wide band and a fine line inside it. */
const oval = (x: number) => `${disc(x, 46, 27, 35)}${disc(x, 46, 23.8, 31.8)}${disc(x, 46, 22.1, 30.1)}${disc(x, 46, 21.1, 29.1)}`

export type Scene = 'bishop' | 'loose' | 'mist' | 'frame' | 'face' | 'voice' | 'signature' | 'screening' | 'image' | 'models' | 'manage'
export const shapes: Record<Scene, Shape> = {
  bishop: { clear: [BISHOP], parts: true },
  // No form yet: loose ink at both sides, and the two run together. And ink around a photo, which covers the middle itself.
  loose: {}, mist: {}, frame: {},
  // Two portraits, one in each ink, that partly are one and the same.
  face: { clear: [oval(43), oval(77)], both: [43, 46, 25.4, 33.4, 77, 46, 25.4, 33.4] },
  voice: { clear: [voice([3, 7, 5, 12, 19, 13, 24, 16, 27, 21, 28, 18, 25, 13, 20, 10, 14, 6, 8, 3])] },
  // One line that begins in the left ink and ends in the right one.
  signature: { pens: [{ path: 'M-3 63C11 66 25 49 32 32C37 19.5 34.5 13 29.5 19.5C23.5 28 25 46 31.5 57.5C36 66 31 74 24 71C17 68 24 60 35 59C43 58 46 50.5 50 50C54.5 49.5 48 60.5 53 60.5C58 60.5 59 49.5 63.5 50C68 50.5 61 60.5 66 60.5C73.5 60.5 82 27.5 76 25C70.5 23 68 54 74.5 60.5C81 66.5 90 49 94 49.5C98 50 92 61.5 97 61.5C104 61.5 111 53 124 45', thin: 0.7, thick: 1.75 }] },
  // An empty picture with a veil over a part of it.
  screening: { clear: ['M24 17H96A3 3 0 0 1 99 20V72A3 3 0 0 1 96 75H24A3 3 0 0 1 21 72V20A3 3 0 0 1 24 17Z'], veil: true },
  // The same thing, blurred on one side and sharp on the other.
  image: { clear: [BISHOP], parts: true, blur: 6 },
  // One form, and the versions of it around it.
  models: { clear: [BISHOP], parts: true, rings: [9, 2, 4] },
  // A keyhole.
  manage: { clear: ['M60 16A13.5 13.5 0 0 1 67.4 40.8L71.9 72.6A3 3 0 0 1 68.9 76H51.1A3 3 0 0 1 48.1 72.6L52.6 40.8A13.5 13.5 0 0 1 60 16Z'] },
}

/** Points along a path of curves: where, and how thick the pen is there. It presses on the way down, and lifts at both ends. */
function written({ path, thin, thick }: Pen) {
  const n = path.match(/-?[\d.]+/g)!.map(Number), at: [x: number, y: number][] = [[n[0], n[1]]]
  for (let i = 2; i < n.length; i += 6) { const [a, b] = at.at(-1)!; for (let j = 1; j <= 26; j++) { const t = j / 26, u = 1 - t, mix = (p: number, q: number, r: number, s: number) => u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s; at.push([mix(a, n[i], n[i + 2], n[i + 4]), mix(b, n[i + 1], n[i + 3], n[i + 5])]) } }
  const press = at.map((_, i) => { const a = at[Math.max(0, i - 1)], b = at[Math.min(at.length - 1, i + 1)], down = 0.5 + 0.5 * Math.sin(Math.atan2(b[1] - a[1], b[0] - a[0]) - 0.35); return thin + (thick - thin) * down })
  const wide = press.map((_, i) => { let sum = 0, all = 0; for (let j = -7; j <= 7; j++) { const v = press[i + j]; if (v !== undefined) { sum += v; all++ } } return (sum / all) * (0.12 + 0.88 * Math.min(1, i / 16, (at.length - 1 - i) / 16) ** 0.6) })
  return at.map(([x, y], i) => [x, y, wide[i]] as const)
}

const FAR = 1e9
/** Squared distances along one line of a grid, by Felzenszwalb and Huttenlocher. */
function along(d: Float64Array, from: number, step: number, n: number, f: Float64Array, v: Int32Array, z: Float64Array) {
  for (let q = 0; q < n; q++) f[q] = d[from + q * step]
  let k = 0; v[0] = 0; z[0] = -FAR; z[1] = FAR
  for (let q = 1; q < n; q++) { let s: number; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r) } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = FAR }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; const r = v[i]; d[from + q * step] = f[r] + (q - r) ** 2 }
}
/** How far every point is from the edge of a form, in units. Above zero is where the ink is. Rings come later, from these distances. */
function field(s: Shape): Float32Array {
  const { w, h } = FIELD
  if (!s.clear && !s.pens) return new Float32Array(w * h).fill(40)
  const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true })!
  x.setTransform(FINE, 0, 0, FINE, -FORM.x * FINE, -FORM.y * FINE); open(x, { ...s, rings: undefined })
  const wet = x.getImageData(0, 0, w, h).data, out = new Float64Array(w * h), inn = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1)
  for (let i = 0; i < out.length; i++) { const a = 1 - wet[i * 4 + 3] / 255, d = 0.5 - a; out[i] = a === 0 ? FAR : d > 0 ? d * d : 0; inn[i] = a === 1 ? FAR : d < 0 ? d * d : 0 }
  for (const g of [out, inn]) { for (let i = 0; i < w; i++) along(g, i, w, h, f, v, z); for (let j = 0; j < h; j++) along(g, j * w, 1, w, f, v, z) }
  return Float32Array.from(out, (o, i) => Math.max(-40, Math.min(40, (Math.sqrt(inn[i]) - Math.sqrt(o)) / FINE))) // Farther than that is just far.
}
/** Fills what's clear in a form, in one color, on a 2D canvas that already stands in its space. */
export function open(x: OffscreenCanvasRenderingContext2D, s: Shape) {
  const { rings: [every, wide, many] = [0, 0, 0] } = s
  x.lineCap = x.lineJoin = 'round'
  // From the outside in: a ring, the ink inside it, the next ring.
  for (const body of (s.clear ?? []).map(path => new Path2D(path))) {
    for (let i = many; i > 0; i--) { x.lineWidth = 2 * i * every; x.stroke(body); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 2 * (i * every - wide); x.stroke(body); x.fill(body); x.globalCompositeOperation = 'source-over' }
    x.fill(body, 'evenodd')
  }
  for (const pen of s.pens ?? []) { const all = written(pen); for (let i = 1; i < all.length; i++) { const [a, b, r] = all[i - 1], [e, f, g] = all[i]; x.lineWidth = r + g; x.beginPath(); x.moveTo(a, b); x.lineTo(e, f); x.stroke() } }
}
const known = new Map<string, Float32Array>()
/** Several pictures can have the same form. */
export const fieldOf = (s: Shape) => { const name = `${s.clear} ${s.pens?.map(p => p.path)}`; return known.get(name) ?? (known.set(name, field(s)), known.get(name)!) }
