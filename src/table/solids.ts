import { blunt, faces, soften, even, FOOT, type Turn } from './outline'

/** What pieces are made of. What each looks like on White's and on Black's side is in `looks.ts`: the body of a piece is ivory on one and ebony on the other. */
export const glaze = { body: 0, brass: 1, felt: 2, clay: 3, ink: 4, paper: 5, picture: 6, glass: 7 } as const

type Three = [number, number, number]
/** Up to where the board mirrors a piece. Further up nothing would be left of it. */
export const MIRRORED = 5.5
interface Put { x?: number; y?: number; z?: number; /** Around its own upright axis. */ turn?: number; /** Backwards. */ lean?: number; size?: number; /** In moving things, when its turn comes and how far it goes. */ beat?: number; move?: number }
/** Triangles with everything the light needs to know about them. Five numbers for a corner beside its place and direction: which glaze, two for its place in a picture (or where its axis is, for something turned), and two for how it moves. */
export class Solid {
  at: number[] = []; up: number[] = []; more: number[] = []; faces: number[] = []
  get count() { return this.at.length / 3 }
  add(p: Three, n: Three, glaze = 0, u = 0, v = 0) { this.at.push(...p); this.up.push(...n); this.more.push(glaze, u, v, 0, 0); return this.count - 1 }
  face(...c: number[]) { this.faces.push(...c) }
  put(o: Solid, { x = 0, y = 0, z = 0, turn = 0, lean = 0, size = 1, beat = 0, move = 0 }: Put = {}) {
    const from = this.count, [c, s, k, l] = [Math.cos(turn), Math.sin(turn), Math.cos(lean), Math.sin(lean)]
    const go = ([a, b, d]: Three): Three => { const b2 = b * k + d * l, d2 = -b * l + d * k; return [a * c + d2 * s, b2, -a * s + d2 * c] }
    for (let i = 0; i < o.count; i++) {
      const p = go([o.at[i * 3] * size, o.at[i * 3 + 1] * size, o.at[i * 3 + 2] * size]), kind = o.more[i * 5], flat = kind >= glaze.paper
      const axis = go([o.more[i * 5 + 1] * size, 0, o.more[i * 5 + 2] * size]) // What's glazed goes from white to black around its own middle, wherever that is put.
      this.add([p[0] + x, p[1] + y, p[2] + z], go([o.up[i * 3], o.up[i * 3 + 1], o.up[i * 3 + 2]]), kind, flat ? o.more[i * 5 + 1] : axis[0] + x, flat ? o.more[i * 5 + 2] : axis[2] + z)
      this.more.splice(-2, 2, beat || o.more[i * 5 + 3], move || o.more[i * 5 + 4])
    }
    for (const f of o.faces) this.faces.push(f + from)
    return this
  }
  made = (face: number) => this.more[this.faces[face * 3] * 5]
  /** The lowest triangles first, because the board only mirrors those, and glass last, because it shows what's behind it. Says how many corners there are of each. */
  settle() {
    const low: number[] = [], high: number[] = [], glass: number[] = [], { faces: f } = this
    for (let i = 0; i < f.length; i += 3) (this.made(i / 3) === glaze.glass ? glass : Math.min(this.at[f[i] * 3 + 1], this.at[f[i + 1] * 3 + 1], this.at[f[i + 2] * 3 + 1]) < MIRRORED ? low : high).push(f[i], f[i + 1], f[i + 2])
    this.faces = [...low, ...high, ...glass]
    return { low: low.length, solid: low.length + high.length }
  }
}

/** Turned on a lathe: every row goes around the axis. Two rows in the same place make a clean edge between two glazes. */
export function turned(rows: Turn[], around = 128) {
  const s = new Solid(), n = rows.length, far = (a: Turn, b: Turn) => Math.hypot(a.r - b.r, a.y - b.y) > 1e-5
  const slope = rows.map((row, i) => { let a = i, b = i; while (a > 0 && !far(rows[a], row)) a--; while (b < n - 1 && !far(rows[b], row)) b++; const r = rows[b].r - rows[a].r, y = rows[b].y - rows[a].y, l = Math.hypot(r, y) || 1; return [y / l, -r / l] })
  for (let j = 0; j < around; j++) { const a = (j / around) * 2 * Math.PI, c = Math.sin(a), d = Math.cos(a); rows.forEach((p, i) => s.add([p.r * c, p.y, p.r * d], [slope[i][0] * c, slope[i][1], slope[i][0] * d], p.glaze)) }
  for (let j = 0; j < around; j++) for (let i = 0; i < n - 1; i++) { if (!far(rows[i], rows[i + 1])) continue; const a = j * n + i, b = ((j + 1) % around) * n + i; s.face(a, b, b + 1, a, b + 1, a + 1) }
  return s
}

/** Points of a grid, joined into a surface. `at` gives a place and a direction for each. */
function woven(s: Solid, cols: number, rows: number, at: (i: number, j: number) => [Three, Three, ...number[]], g: number, around = false) {
  const from = s.count, wide = around ? cols : cols + 1
  for (let j = 0; j <= rows; j++) for (let i = 0; i < wide; i++) { const [p, n, u, v] = at(i, j); s.add(p, n, g, u, v) }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = from + j * wide + i, b = from + j * wide + ((i + 1) % (around ? cols : 1e9)); s.face(a, a + wide, b + wide, a, b + wide, b) }
}
const minus = (a: Three, b: Three): Three => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: Three, b: Three): Three => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v: Three): Three => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }

/** A thin sheet, such as paper or a photo, bent the way `at` says. Across goes from 0 on the left to 1, down from 0 at the top to 1. */
export function sheet(at: (across: number, down: number) => Three, cols: number, rows: number, g: number = glaze.paper) {
  const s = new Solid(), e = 1e-3
  woven(s, cols, rows, (i, j) => { const u = i / cols, v = j / rows; return [at(u, v), unit(cross(minus(at(u + e, v), at(u - e, v)), minus(at(u, v - e), at(u, v + e)))), u, v] }, g)
  return s
}
/** A block with rounded edges. It stands on the board, with its middle in the middle. `cells` says how many points the light gets on each side. */
export function block(size: Three, round: number, cells: Three = [1, 1, 1], g: number = glaze.body) {
  const s = new Solid(), half = size.map(x => x / 2), inner = half.map(x => x - round), CURVE = 4
  const lines = half.map((h, k) => { const c = h - round, bend = Array.from({ length: CURVE }, (_, i) => c + round * Math.tan((Math.PI / 4) * (1 - i / CURVE))), flat = Array.from({ length: cells[k] + 1 }, (_, i) => -c + (2 * c * i) / cells[k]); return [...bend.map(x => -x), ...flat, ...bend.reverse()] })
  for (const [a, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const sign of [1, -1]) woven(s, lines[u].length - 1, lines[v].length - 1, (i, j) => {
    const q = [0, 0, 0] as Three; q[a] = sign * half[a]; q[u] = lines[u][i]; q[v] = -sign * lines[v][j]
    const c = q.map((x, k) => Math.min(inner[k], Math.max(-inner[k], x))) as Three, n = unit(minus(q, c)), p = c.map((x, k) => x + round * n[k]) as Three
    return [[p[0], p[1] + half[1], p[2]], n, p[0], 0]
  }, g)
  return s
}
/** A line of ink or wire along points that are close together, with round ends. */
export function tube(line: Three[], r: number | ((at: number) => number), around = 10, g: number = glaze.ink) {
  const s = new Solid(), far = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))], along = line.map((_, i) => unit(minus(far(i + 1), far(i - 1)))), CAP = 4, rings: [Three, Three, Three, Three, number, number][] = []
  let side = unit(cross(along[0], Math.abs(along[0][2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]))
  const sides = along.map(t => { const d = side[0] * t[0] + side[1] * t[1] + side[2] * t[2]; return (side = unit([side[0] - d * t[0], side[1] - d * t[1], side[2] - d * t[2]])) })
  const ring = (i: number, a: number) => { const t = along[i], u = sides[i], big = typeof r === 'number' ? r : r(i / (line.length - 1)), c = Math.cos(a), d = Math.sin(a); rings.push([line[i].map((x, k) => x + t[k] * big * d) as Three, u, cross(t, u), t, big * c, d]) }
  for (let k = 0; k < CAP; k++) ring(0, -(Math.PI / 2) * (1 - k / CAP))
  line.forEach((_, i) => ring(i, 0))
  for (let k = 1; k <= CAP; k++) ring(line.length - 1, (Math.PI / 2) * (k / CAP))
  woven(s, around, rings.length - 1, (i, j) => { const [p, u, v, t, big, d] = rings[j], a = -(i / around) * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), n = u.map((q, k) => q * x + v[k] * y) as Three, flat = Math.sqrt(Math.max(0, 1 - d * d)); return [p.map((q, k) => q + n[k] * big) as Three, unit(n.map((q, k) => q * flat + t[k] * d) as Three), p[0], p[2]] }, g, true)
  return s
}
/** A frame: an outline that goes around an upright rectangle with round corners. The outline is given as places and directions, outwards and to the front. */
export function framed(w: number, h: number, corner: number, outline: [out: number, front: number, nOut: number, nFront: number][], g: number = glaze.body, long = 24) {
  const path: [Three, Three][] = [], a = w / 2 - corner, b = h / 2 - corner
  ;[[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]].forEach(([x, y, q], k) => {
    for (let i = 0; i <= 6; i++) { const t = (q + i / 6) * (Math.PI / 2), n: Three = [Math.cos(t), Math.sin(t), 0]; path.push([[x + n[0] * corner, y + n[1] * corner, 0], n]) }
    const [x2, y2] = [[-a, b], [-a, -b], [a, -b], [a, b]][k], t = ((q + 1) * Math.PI) / 2, n: Three = [Math.round(Math.cos(t)), Math.round(Math.sin(t)), 0]
    for (let i = 1; i < long; i++) path.push([[x + (x2 - x) * (i / long) + n[0] * corner, y + (y2 - y) * (i / long) + n[1] * corner, 0], n])
  })
  const s = new Solid(), loop = [...path, path[0]]
  woven(s, outline.length, loop.length - 1, (i, j) => { const [p, m] = loop[j], [o, f, no, nf] = outline[i]; return [[p[0] + m[0] * o, p[1] + m[1] * o + h / 2, f], [m[0] * no, m[1] * no, nf], p[0] + m[0] * o, 0] }, g, true)
  return s
}
/** An outline for `framed`: a square bar with round edges. */
export const squareBar = (w: number, d: number, r: number, n = 4) => [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, y], k) => Array.from({ length: n + 1 }, (_, i) => { const a = (k + i / n - 1) * (Math.PI / 2), c = Math.cos(a), e = Math.sin(a); return [x * (w / 2 - r) + c * r, y * (d / 2 - r) + e * r, c, e] as [number, number, number, number] }))
/** A smooth line through a few points. */
export function through(p: number[][], steps = 12, pull = 0.5) {
  const out: number[][] = [], at = (i: number) => p[Math.min(p.length - 1, Math.max(0, i))]
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < steps; k++) { const t = k / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(b.map((_, q) => { const m = pull * (c[q] - a[q]), n = pull * (d[q] - b[q]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c[q] + (t3 - t2) * n })) }
  return [...out, p.at(-1)!]
}

/** What every piece stands on: felt, so it slides without a sound, a rounded edge, and two lines of brass let into it, a wide one and a hair. */
function base(r: number) {
  const out: Turn[] = [], G = glaze, edge = 0.13, put = (r: number, y: number, g: number = G.body) => out.push({ r, y, glaze: g })
  put(r - 0.62, 0, G.felt); put(r - 0.3, 0, G.felt); put(r - 0.2, 0.05, G.felt); put(r - 0.18, 0.1, G.felt)
  put(r - 0.18, 0.1)
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); put(r - 0.18 + 0.18 * Math.sin(a), 0.1 + edge * 1.5 * (1 - Math.cos(a))) }
  const band = (from: number, to: number) => { put(r, from); put(r, from, G.brass); put(r, to, G.brass); put(r, to) }
  band(0.36, 0.47); band(0.525, 0.545)
  return out
}
/** The bishop's outline without its ball: the foot and the two faces. `rows` says how fine it is. */
export const body = (rows: number) => { const line = even(soften(blunt(faces()), 0.035), rows, 0.5); return [...base(line[0][0]), ...line.slice(1).map(([r, y]) => ({ r, y, glaze: glaze.body }))] }
/** The bishop's foot by itself, for what else stands on the board. It ends in a flat top with a ring of brass around it, `wide` from the axis. */
export function foot(size: number, high: number, wide: number) {
  const out = body(200).filter(p => p.y < high).map(p => ({ ...p, r: p.r * size, y: p.y * size })), { r, y } = out.at(-1)!, put = (r: number, y: number, g: number = glaze.body) => out.push({ r, y, glaze: g })
  for (let i = 1; i <= 8; i++) { const t = i / 8; put(r + (wide - r) * t * t, y + 0.42 * size * t) }
  const top = y + 0.42 * size
  put(wide, top, glaze.brass); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; put(wide + 0.07 * Math.sin(a), top + 0.07 - 0.07 * Math.cos(a), glaze.brass) }
  put(wide, top + 0.14); put(wide - 0.03, top + 0.17); put(wide * 0.6, top + 0.17); put(0, top + 0.17)
  return { solid: turned(out, 96), top: top + 0.17 }
}
/** The bishop, from the foot up: the foot, the two faces, a thin pin with a ring of brass, and the ball. */
export function bishop(rows = 200, around = 128) {
  const out = body(rows), put = (r: number, y: number, g: number = glaze.body) => out.push({ r, y, glaze: g })
  // The ball stands free in the logo. Here a thin neck holds it.
  const ball = 0.56, middle = 12 - 0.88 + FOOT, thin = 0.125, low = Math.asin((thin + 0.05) / ball)
  while (out.at(-1)!.r < thin + 0.07) out.pop()
  const from = out.at(-1)!, to = { r: ball * Math.sin(low), y: middle - ball * Math.cos(low) }, half = (from.y + to.y) / 2
  for (let i = 1; i <= 6; i++) { const t = i / 6; put(from.r + (thin - from.r) * (1 - (1 - t) ** 2.4), from.y + (half - 0.055 - from.y) * t) }
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; put(thin + 0.085 * Math.sin(a), half - 0.055 * Math.cos(a), glaze.brass) }
  for (let i = 0; i < 6; i++) { const t = i / 6; put(thin + (to.r - thin) * t ** 2.4, half + 0.055 + (to.y - half - 0.055) * t) }
  for (let i = 0; i <= 34; i++) { const a = low + ((Math.PI - low) * i) / 34; put(Math.max(0, ball * Math.sin(a)), middle - ball * Math.cos(a)) }
  return turned(out, around)
}
