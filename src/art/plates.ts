import type { CategoryId } from '../data/services'
import { AWAY, CELLS, clamp, COLS, LEFT, mix, radius, ROWS, spread, step, TALL, TOP, trace, type Relief, type Slowly } from './relief'
import { SHORE, SWELL } from './press'
import { signature as signed } from './signature'

/*
 * One engraved plate for each picture. A plate is worked out once, when it's first needed.
 */

/** What the large picture can show: the bishop, one of the groups, or the pieces for the people who look after the site. */
export type Scene = 'bishop' | CategoryId | 'manage'

/** A plate that's still being worked on. It's the same as a relief, only that how heavy the lines are goes from -1 to 1. */
interface Draft { form: Float32Array; tone: Float32Array }
const blank = (): Draft => { const n = COLS * ROWS * 4, form = new Float32Array(n), tone = new Float32Array(n); for (let o = 0; o < n; o += 4) { form[o] = 9; form[o + 3] = AWAY } return { form, tone } }
const U = (i: number) => LEFT + (i + 0.5) / CELLS, V = (j: number) => TOP + (j + 0.5) / CELLS
/** How far a place is from an outline, in units, and below zero inside. `q` is the number of its cell. */
type Far = (u: number, v: number, q: number) => number
/** The same for the outline where `f` is zero. It only has to be right close to that. */
const zero = (f: (u: number, v: number) => number): Far => (u, v) => { const x = f(u, v); return (0.02 * x) / Math.max(1e-6, Math.hypot(f(u + 0.02, v) - x, f(u, v + 0.02) - x)) }

/** So much bare paper is left between a piece and one behind it, in units. */
const HALO = 1
/** Puts a piece into a picture. `fill` writes down how high and how heavy it is at a place, also for a little past its outline. What was there before lies behind it, and ends a little earlier. */
function put({ form, tone }: Draft, far: Far, fill: (o: number, u: number, v: number) => void, [l, t, r, b] = [LEFT, TOP, -LEFT, TOP + TALL]) {
  const i0 = Math.max(0, Math.floor((l - LEFT) * CELLS)), i1 = Math.min(COLS, Math.ceil((r - LEFT) * CELLS)), j1 = Math.min(ROWS, Math.ceil((b - TOP) * CELLS))
  for (let j = Math.max(0, Math.floor((t - TOP) * CELLS)); j < j1; j++) for (let i = i0; i < i1; i++) {
    const q = j * COLS + i, o = q * 4, u = U(i), v = V(j), d = far(u, v, q), was = form[o]
    if (d < (was < 0 ? HALO / 2 : 1)) fill(o, u, v)
    if (was < 0 && d > -0.5 && d < HALO + 0.5) tone[o + 2] = -1
    form[o] = d < 0 ? d : Math.max(Math.min(was, d), Math.min(d, HALO - d))
  }
}

/** Light falls from the upper left, a little from the front. */
const L = [-0.451, -0.621, 0.641]
/** How far the height of something round pushes the lines down: it's seen a little from above. */
const PUSH = 0.34
/** Something round and turned: `u` and `v` from its axis, `r` how wide it is there and `turn` how fast that changes. By day the lines get heavy in the shade, and under the lamp in the light. By day its rim stays light on both sides, so its outline stands out clearly from the lines next to it. */
const turned = ({ form, tone }: Draft, o: number, u: number, r: number, turn: number, push = PUSH) => {
  const lit = (u * L[0] - turn * r * L[1] + Math.sqrt(Math.max(0, r * r - u * u)) * L[2]) / r / Math.sqrt(1 + turn * turn)
  form[o + 1] = push ** 2 * (r * r - u * u); tone[o] = clamp(0.84 - lit * 0.92) ** 1.5 * (1 - 0.8 * step(0.72, 1, Math.abs(u) / r)); tone[o + 1] = clamp(lit * 1.1 - 0.12) ** 1.7
}
/** A turned piece as a flat shape: its axis, its top, how large it is, and how wide at every height. It says how wide it is in each row, and how far a place is from its outline. */
function shape(axis: number, top: number, k: number, wide: (v: number) => number): [Float32Array, Far] {
  const of = (v: number) => wide((v - top) / k) * k, rows = Float32Array.from({ length: ROWS }, (_, j) => of(V(j))), lines: number[][] = [], END = TOP + TALL + 3
  for (let v = TOP - 3, down: [number, number][] = []; v < END; v += k / 16) {
    const r = of(v)
    if (r > 0) down.push([r, v])
    if (down.length && (r <= 0 || v + k / 16 >= END)) { lines.push([...down.flatMap(([r, v]) => [axis + r, v]), ...down.reverse().flatMap(([r, v]) => [axis - r, v]), axis + down.at(-1)![0], down.at(-1)![1]]); down = [] }
  }
  const far = trace(lines, 2)
  return [rows, (u, _, q) => (Math.abs(u - axis) < rows[(q / COLS) | 0] ? -far[q] : far[q])]
}
/** The fastest that a form gets wider under its lines. On something level there would be none at all. */
const STEEP = 1.6
/** A whole piece from the lathe. Its lines run over a form that's a little calmer than its outline. */
function lathe(all: Draft, axis: number, top: number, k: number, wide: (v: number) => number) {
  const [rows, far] = shape(axis, top, k, wide), calm = rows.slice()
  for (let j = 1; j < ROWS; j++) calm[j] = Math.max(calm[j], calm[j - 1] - STEEP / CELLS)
  for (let j = ROWS - 1; j--; ) calm[j] = Math.max(calm[j], calm[j + 1] - STEEP / CELLS)
  for (let n = 0; n < 2; n++) { const was = calm.slice(); for (let j = 3; j < ROWS - 3; j++) { let sum = 0; for (let k = -3; k <= 3; k++) sum += was[j + k]; calm[j] = sum / 7 } }
  put(all, far, (o, u) => { const j = (o / COLS / 4) | 0; turned(all, o, u - axis, Math.max(calm[j], 0.1), ((calm[Math.min(ROWS - 1, j + 1)] - calm[Math.max(0, j - 1)]) * CELLS) / 2) })
}

/** In units, how far a piece still shows in the lines around it before they're all smooth. */
const NEAR = 12
/**
 * Around the pieces the lines part, like water around a stone: at the middle of a piece they open, and from there they bend over it and under it. `middle` says how high that is, for the piece at a place.
 * With `half`, the left side is the mirror image of the right one, and only that one is worked out. `where` leaves out places that have lines of their own.
 */
function* around({ form }: Draft, middle: (u: number, v: number) => number, { half = false, high = 10, wide = 18, where }: { half?: boolean; high?: number; wide?: number; where?: (u: number, v: number) => boolean } = {}): Slowly<void> {
  const cols = half ? COLS / 2 : COLS, from = COLS - cols, at = (i: number, j: number, k: number) => [Math.min(COLS - 1, from + ((i * k + k / 2) | 0)), Math.min(ROWS - 1, (j * k + k / 2) | 0)], inside = (i: number, j: number) => form[(j * COLS + i) * 4] < 0
  const near = yield* spread(cols, ROWS, NEAR * CELLS, (i, j, k) => { const [a, b] = at(i, j, k); return inside(a, b) ? 1 : NaN })
  const bend = yield* spread(cols, ROWS, 14 * CELLS, (i, j, k) => { const [a, b] = at(i, j, k); return inside(a, b) ? high * Math.tanh((V(b) - middle(U(a), V(b))) / wide) : (a < k && !half) || a >= COLS - k ? 0 : NaN })
  for (let j = 0, q = 0; j < ROWS; j++) {
    for (let i = 0; i < cols; i++, q++) for (const c of half ? [from + i, from - 1 - i] : [i]) { const o = (j * COLS + c) * 4; if (!where || where(U(c), V(j))) { form[o + 2] = bend[q]; form[o + 3] = Math.min(AWAY, -Math.log(Math.max(near[q], 1e-6)) * NEAR) } }
    if (j % 60 === 59) yield
  }
}

/** One large turned bishop. */
function* bishop(): Slowly<Draft> {
  const all = blank()
  lathe(all, 0, 0, 1, radius); yield
  yield* around(all, () => 44, { half: true })
  return all
}

/** A recording as a row of rods: a person on the left, all of it a little uneven, and a machine on the right, where it repeats. */
function* voice(): Slowly<Draft> {
  const all = blank(), own = [0.16, 0.42, 0.3, 0.78, 0.55, 0.96, 0.36, 0.62, 0.2, 0.46], beat = [0.3, 0.62, 0.9, 0.62], step_ = 9.2, R = 3.5, MID = 62
  for (let k = 0; k < 18; k++) {
    const at = (k - 9.5) * step_ + step_ / 2, tall = (k < 9 ? own[k] : beat[(k - 9) % 4]) * 45, over = (v: number) => Math.max(0, Math.abs(v - MID) - tall)
    put(all, (u, v) => Math.hypot(u - at, over(v)) - R, (o, u, v) => { const y = over(v), r = Math.sqrt(Math.max(0.1, R * R - y * y)); turned(all, o, u - at, r, y ? (Math.sign(MID - v) * y) / Math.max(0.6, r) : 0, 0.62) }, [at - R - 2, MID - tall - R - 2, at + R + 2, MID + tall + R + 2])
    if (k % 6 === 5) yield
  }
  yield* around(all, () => MID, { high: 5 })
  return all
}

/** A pen stroke that lies on the lines: they go over it, and swell with its ink. */
function* signature(): Slowly<Draft> {
  const all = blank(), { form, tone } = all, path = document.createElementNS('http://www.w3.org/2000/svg', 'path'), k = 0.345, R = 1.75, lines: number[][] = [[]]
  path.setAttribute('d', signed)
  for (let m = 0, long = path.getTotalLength(), n = Math.ceil(long / 2.4); m <= n; m++) {
    const p = path.getPointAtLength((m / n) * long), u = (p.x - 160) * k + 9, v = (p.y - 70) * k + 60, line = lines.at(-1)!
    // A pen lifts off the paper between two strokes. There the path jumps, and nothing is drawn.
    if (line.length && Math.hypot(u - line.at(-2)!, v - line.at(-1)!) > 4) lines.push([u, v]); else line.push(u, v)
  }
  const far = trace(lines, R + 1)
  yield
  put(all, (_, __, q) => far[q] - R, o => { const d = far[o / 4]; form[o + 1] = 0.5 * (R * R - d * d); tone[o] = tone[o + 1] = 0.5 + 0.5 * step(R, R * 0.4, d) })
  yield* around(all, () => 0, { high: 0 })
  return all
}

/** Three rosettes, each of them finer than the one before: what a new version of a model is. Inside one, the lines run around instead of across. */
function* models(): Slowly<Draft> {
  const all = blank(), { form, tone } = all, each = [[-38, 91, 22, 6, 1], [-27, 34, 31, 12, 0.4], [25, 67, 42, 24, 0]]
  for (const [a, b, R, lobes, coarse] of each) {
    /** How far out a place is, after its petal has been taken away: at 1 there's the edge. */
    const rim = (u: number, v: number) => { const d = Math.hypot(u - a, v - b) / R; return d / (1 + 0.075 * step(0.04, 0.5, d) * Math.cos(Math.atan2(v - b, u - a) * lobes + 2.6 * Math.sin(d * 5.2))) }
    put(all, zero((u, v) => rim(u, v) - 1), (o, u, v) => {
      const out = rim(u, v), d = Math.hypot(u - a, v - b) / R
      form[o + 1] = (v - b + (2 - out) * R + 4) ** 2; tone[o + 3] = -coarse
      tone[o] = tone[o + 1] = clamp(0.1 + 0.62 * step(0.04, 0.5, d) * (0.5 + 0.5 * Math.cos(Math.atan2(v - b, u - a) * lobes - 2.6 * Math.sin(d * 5.2))) * step(1.02, 0.8, out) + 0.5 * step(0.94, 0.97, out))
    }, [a - R * 1.15, b - R * 1.15, a + R * 1.15, b + R * 1.15])
    yield
  }
  return all
}

/** An oval medallion, as for a portrait, and in it the logo: on either side one of the two faces, left blank like a watermark, and between them the bishop, made of the lines that run there anyway. */
function* medallion(): Slowly<Draft> {
  const all = blank(), { form, tone } = all, A = 47, B = 57, MID = 62, RIM = 12, LOBES = 44, [, piece] = shape(0, 20, 0.72, radius)
  const oval = (u: number, v: number) => { const y = v - MID, out = Math.hypot(u / A, y / B); return out < 0.3 ? -30 : (out * (out - 1)) / Math.hypot(u / A ** 2, y / B ** 2) }
  put(all, (u, v, q) => { const d = oval(u, v); return Math.max(d, -Math.max(d + RIM, piece(u, v, q))) }, (o, u, v) => {
    // In the rim, the lines run around the oval, and swing from one side of a cord to the other.
    const d = oval(u, v), t = clamp(-d / RIM), turn = Math.atan2((v - MID) / B, u / A), body = Math.sin(t * Math.PI)
    form[o + 1] = (v + 2 - d - 1.1 * body * Math.cos(turn * LOBES + 5 * body)) ** 2
    tone[o] = tone[o + 1] = mix(clamp(0.12 + 0.6 * body * (0.5 + 0.5 * Math.cos(turn * LOBES - 5 * body)) + 0.55 * step(0.1, 0.03, t) + 0.55 * step(0.9, 0.97, t)), -1, step(RIM - 0.4, RIM + 0.4, -d))
  })
  yield
  yield* around(all, () => MID, { high: 6, where: (u, v) => oval(u, v) > -RIM / 2 })
  for (let j = 0, o = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++, o += 4) if (oval(U(i), V(j)) < -RIM / 2) tone[o + 2] = 0.62
  return all
}

/** Below this line there's water. */
const SHORELINE = 90
/** An island with a mountain, the sun over it and calm water in front. On the left it's printed in a coarse screen, and on the right in a fine one. */
function* island(): Slowly<Draft> {
  const all = blank(), { form, tone } = all, [x, y, r] = [33, 32, 11.5]
  /** A mountain: how far its slopes are from under its peak, for a place somewhere between them. A slope starts steep and runs out flat, and no part of it is quite like another. */
  const mountain = (at: number, top: number, wide: number, much: number) => ({ at, top, much, of: (u: number, v: number) => { const t = clamp((v - top) / (SHORELINE - top)), side = Math.tanh((4 * (u - at)) / (2 + wide * t)); return wide * t * (0.72 + 0.28 * t) * (1 + 0.055 * Math.sin(7 * t + 2.2 * side + 0.6) + 0.022 * Math.sin(19 * t + 3 * side)) } })
  const large = mountain(-7, 24, 62, 1)
  for (const { at, top, much, of } of [mountain(47, 63, 40, 0.45), large]) {
    const slope = zero((u, v) => Math.abs(u - at) - of(u, v))
    put(all, (u, v, q) => Math.max(slope(u, v, q), top - v, v - SHORELINE), (o, u, v) => {
      // Its slopes are cut by gullies that run down from the top.
      const r = Math.max(0.2, of(u, v)), turn = (of(u, v + 0.3) - of(u, v - 0.3)) / 0.6, deep = clamp((v - top) / (SHORELINE - top)), round = Math.asin(clamp((u - at) / r, -1, 1))
      const cut = round + 0.5 * step(0, 0.25, deep) * Math.sin(round * 9 + 1.2 * Math.sin(v * 0.15 + at) + 0.7 * Math.sin(v * 0.34 + round * 3)), lit = (Math.sin(cut) * L[0] - turn * L[1] * 0.5 + Math.cos(cut) * L[2]) / Math.hypot(1, turn * 0.5)
      form[o + 1] = 0.04 * (1 - step(0.55, 1, deep)) ** 2 * (r * r - (u - at) ** 2); tone[o] = much * clamp(0.92 - lit * 1.05) ** 1.2; tone[o + 1] = 0.8 * much * clamp(lit * 1.15 - 0.1) ** 1.5
    })
    yield
  }
  const sun = (u: number, v: number) => Math.hypot(u - x, v - y) - r
  put(all, sun, o => { tone[o] = -1; tone[o + 1] = 0.7 }, [x - r - 2, y - r - 2, x + r + 2, y + r + 2])
  yield* around(all, (u, v) => (sun(u, v) < 1 ? y : SHORELINE), { high: 7, where: (_, v) => v < SHORELINE })
  for (let j = 0, o = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++, o += 4) {
    const u = U(i), down = V(j) - SHORELINE, sway = Math.sin(V(j) * 1.9 + 0.6 * Math.sin(u * 0.2))
    tone[o + 3] = (1 - step(-30, 12, u)) * step(-62, -44, u)
    if (down < 0) continue
    form[o + 2] = Math.min(1, down / 5) * (0.5 * Math.sin(u * 0.16 + V(j) * 0.42) + 0.35 * Math.sin(u * 0.31 - V(j) * 0.23))
    tone[o + 2] = 0.12 + 0.34 * step(2.5, -2.5, Math.abs(u - large.at + sway * 1.3) - large.of(u, SHORELINE - down * 1.6)) * step(40, 0, down) - 0.75 * Math.exp(-(((u - x + sway * 1.6) / 8) ** 2)) * (0.5 + 0.5 * Math.sin(V(j) * 2.6))
  }
  return all
}

/** A photo nobody should see: it's cut into strips, and they've changed places. Nothing of it can be read any more, however close someone looks. */
function* hidden(): Slowly<Draft> {
  const was = yield* island(), all = blank(), { form, tone } = all, [l, r, t, b] = [-42, 42, 10, 114], wide = 3, n = (r - l) / wide, at = (u: number) => Math.round((u - LEFT) * CELLS), down = (v: number) => Math.round((v - TOP) * CELLS)
  for (let j = down(t); j < down(b); j++) for (let i = at(l); i < at(r); i++) {
    const k = Math.floor((U(i) - l) / wide), o = (j * COLS + i) * 4, from = (clamp(j + (((k * 29) % 17) - 8) * 6, down(t), ROWS - 1) * COLS + i + ((((k * 11 + 5) % n) - k) * wide * CELLS)) * 4
    // Its corners are round, like those of any photo, and it has a narrow bare edge.
    const edge = Math.hypot(Math.max(0, Math.abs(U(i)) - r + 3), Math.max(0, Math.abs(V(j) - (t + b) / 2) - (b - t) / 2 + 3)) - 3, much = step(-0.5, -1.1, edge), off = k % 2 ? 0.55 : 0.88
    if (edge > 0) continue
    form[o] = was.form[from]; form[o + 1] = (Math.sqrt(Math.max(0, was.form[from + 1])) + off) ** 2; form[o + 2] = was.form[from + 2] + off
    tone[o] = mix(-1, was.tone[from], much); tone[o + 1] = mix(-1, was.tone[from + 1], much); tone[o + 2] = mix(-1, was.tone[from + 2] + SWELL * Math.exp(-was.form[from + 3] / SHORE), much)
  }
  return all
}

/** Who's who on the board: the bishop among pawns, all turned on the same lathe. */
function* board(): Slowly<Draft> {
  const all = blank(), ring = (v: number, at: number, high: number, wide: number) => { const t = (v - at) / high; return Math.abs(t) < 1 ? wide + high * 0.9 * Math.sqrt(1 - t * t) : 0 }, body = (v: number) => (v > 14 && v < 80 ? 4.8 + 7.4 * clamp((v - 18) / 28) ** 2.2 : 0)
  const pawn = (v: number) => Math.max(Math.sqrt(Math.max(0, 81 - (v - 9) ** 2)), ring(v, 19.4, 1.9, 8.4), body(v), ring(v, 47.6, 3, 12.2), v > 51 ? Math.min(18, 12 + 6 * Math.sqrt(clamp((v - 51) / 7))) : 0)
  for (const [axis, top, k, of] of [[-38, 52, 1.15, pawn], [38, 52, 1.15, pawn], [0, 8, 0.93, radius]] as const) { lathe(all, axis, top, k, of); yield }
  yield* around(all, u => (Math.abs(u) < 19 ? 48 : 62), { half: true, high: 8 })
  return all
}

const recipes: Record<Scene, () => Slowly<Draft>> = { bishop, face: medallion, voice, signature, screening: hidden, image: island, models, manage: board }
export function* recipe(scene: Scene): Slowly<Relief> {
  const { form, tone } = yield* recipes[scene](), small = new Int8Array(tone.length)
  yield
  for (let i = 0; i < small.length; i++) small[i] = clamp(tone[i], -1, 1) * 127
  return { form, tone: small }
}
