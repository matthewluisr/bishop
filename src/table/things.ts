import { signature } from '../art/signature'
import { even, soften, type Turn } from './outline'
import { bishop, block, body, foot, framed, glaze, sheet, Solid, squareBar, through, tube, turned } from './solids'

type Three = [number, number, number]
const { brass, felt, clay, ink, paper, picture } = glaze

/** How loud a voice is while it says a word, and how high the middle of it is. `shade.ts` moves it. */
const loud = [0.16, 0.34, 0.66, 0.42, 0.84, 1, 0.72, 0.9, 0.5, 0.7, 0.3, 0.14]
export const VOICE = 6.15
/** Turned rods on a thread of brass: the way a voice looks when it's recorded. While it speaks they get a little longer and shorter. */
function voice() {
  const s = new Solid(), f = foot(0.84, 2.35, 0.92), step = 0.72, r = 0.235, x = (i: number) => (i - (loud.length - 1) / 2) * step
  s.put(f.solid)
  s.put(turned([[0.2, f.top - 0.02], [0.16, f.top + 0.16], [0.13, f.top + 0.4], [0.13, VOICE]].map(([r, y]) => ({ r, y, glaze: brass })), 16))
  s.put(tube(even3([[x(0) - 0.62, VOICE, 0], [x(loud.length - 1) + 0.62, VOICE, 0]], 60), 0.055, 12, brass))
  loud.forEach((v, i) => {
    const half = 0.35 + v * 3.35, rows: Turn[] = [], put = (r: number, y: number, g: number = glaze.body) => rows.push({ r, y: VOICE + y, glaze: g }), N = Math.ceil(half * 5), C = 7
    for (let k = 0; k <= C; k++) { const a = (k / C) * (Math.PI / 2); put(r * Math.sin(a), -half + r * (1 - Math.cos(a))) }
    for (let k = 1; k < N; k++) { const y = (-half + r) * (1 - k / N) - 0.06 * (k / N); put(r, y) }
    put(r, -0.055); put(r, -0.055, brass); put(r + 0.02, -0.03, brass); put(r + 0.02, 0.03, brass); put(r, 0.055, brass); put(r, 0.055)
    for (let k = 1; k < N; k++) { const y = 0.06 * (1 - k / N) + (half - r) * (k / N); put(r, y) }
    for (let k = 0; k <= C; k++) { const a = (k / C) * (Math.PI / 2); put(r * Math.cos(a), half - r + r * Math.sin(a)) }
    s.put(turned(rows, 20), { x: x(i), beat: i * 0.9 + Math.sin(i * 2.3), move: 0.05 + v * 0.05 })
  })
  return s
}

/** A signed card, held by a slot in a turned foot. The name stands out from the paper a little, like thick ink. */
function written() {
  const s = new Solid(), f = foot(0.84, 2.35, 1.02), W = 8.3, H = 5.1, card = new Solid(), low = f.top + 0.1
  s.put(f.solid); s.put(block([2.7, 0.36, 0.56], 0.12, [24, 3, 4], brass), { y: f.top - 0.02 })
  card.put(block([W, H, 0.12], 0.04, [2, 2, 1], paper)); card.put(sheet((u, v) => [(u - 0.5) * W, H * (1 - v), 0.066], 120, 74, paper))
  const scale = 6.9 / 540, line = through(signature, 14, 0.5).map(([x, y]): Three => [(x - 322) * scale, 1.9 + (242 - y) * scale, 0.085])
  card.put(tube(round(even3(line, 520), 5), t => 0.05 + 0.036 * Math.sin(Math.PI * Math.min(1, t * 1.02)) + 0.016 * Math.sin(t * 19), 10, ink))
  card.put(tube(even3([[-3.2, 1.12, 0.07], [3.2, 1.12, 0.07]], 40), 0.022, 8, ink))
  s.put(card, { y: low, lean: 0.075, turn: 0.13 })
  return s
}
/** Takes every sharp turn out of a line, so ink can go around it. */
const round = (line: Three[], times: number) => { for (let n = 0; n < times; n++) line = line.map((p, i) => (i && i < line.length - 1 ? (p.map((x, k) => (line[i - 1][k] + 2 * x + line[i + 1][k]) / 4) as Three) : p)); return line }
/** Points at even distances. */
function even3(line: Three[], count: number) {
  const at = [0]
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1], line[i][2] - line[i - 1][2]))
  let j = 1
  return Array.from({ length: count }, (_, k): Three => { const want = (at.at(-1)! * k) / (count - 1); while (j < line.length - 1 && at[j] < want) j++; const t = Math.min(1, (want - at[j - 1]) / (at[j] - at[j - 1] || 1)); return line[j].map((x, q) => line[j - 1][q] + (x - line[j - 1][q]) * t) as Three })
}

/** A framed photo on a foot, with a pane of frosted glass in front of half of it. */
function screening() {
  const s = new Solid(), f = foot(0.84, 2.35, 1.02), w = 5.7, h = 7.1, bar = 0.52, one = new Solid(), low = f.top + 0.3
  s.put(f.solid); s.put(block([3.9, 0.46, 2.1], 0.14, [30, 3, 14]), { y: f.top - 0.02, turn: 0.1 }); s.put(block([3.91, 0.05, 2.11], 0.02, [30, 1, 14], brass), { y: f.top + 0.12, turn: 0.1 })
  one.put(framed(w + bar, h + bar, bar / 2 + 0.05, squareBar(bar, 0.5, 0.12)), { y: bar / 2, z: -0.42 })
  one.put(framed(w + 0.02, h + 0.02, 0.03, squareBar(0.05, 0.05, 0.02, 2), brass), { y: bar - 0.01, z: -0.24 })
  one.put(sheet((u, v) => [(u - 0.5) * w, bar + h * (1 - v), -0.4], 60, 75, picture))
  one.put(block([w + 0.3, h + 0.3, 0.1], 0.03, [2, 2, 1]), { y: bar - 0.15, z: -0.56 })
  one.put(block([3.5, 8.3, 0.14], 0.045, [1, 1, 1], glaze.glass), { x: 1.62, z: 0.62 })
  s.put(one, { y: low, turn: 0.1 })
  return s
}

/** A print on a foot. It gets sharper from left to right, and four wires say which part to keep. */
function image() {
  const s = new Solid(), f = foot(0.84, 2.35, 1.02), w = 6.3, h = w * (1157 / 962), one = new Solid(), low = f.top + 0.3
  s.put(f.solid); s.put(block([4.3, 0.46, 1.5], 0.14, [30, 3, 10]), { y: f.top - 0.02, turn: 0.1 }); s.put(block([4.31, 0.05, 1.51], 0.02, [30, 1, 10], brass), { y: f.top + 0.12, turn: 0.1 })
  one.put(sheet((u, v) => [(u - 0.5) * w, h * (1 - v), -0.22], 74, 89, picture)); one.put(block([w, h, 0.14], 0.03, [2, 2, 1], paper), { z: -0.3 })
  const W = 3.5, H = 4.1, y0 = 1.95, x0 = 0.35, r = 0.045, out = 0.62
  for (const y of [y0, y0 + H]) one.put(tube(even3([[x0 - W / 2 - out, y, 0.42], [x0 + W / 2 + out, y, 0.42]], 40), r, 12, brass))
  for (const x of [x0 - W / 2, x0 + W / 2]) one.put(tube(even3([[x, 0, 0.42], [x, y0 + H + out, 0.42]], 50), r, 12, brass))
  s.put(one, { y: low, turn: 0.1 })
  return s
}

/** A bishop that's still half in its block: what's above has been turned already, and what's below is raw. That's a model in the making, and the finished one stands beside it. */
function half() {
  const s = new Solid(), high = 5.0, wide = 5.7, edge = 0.1, rows: Turn[] = [], put = (r: number, y: number, g: number = clay) => rows.push({ r, y, glaze: g }), done = body(230).filter(p => p.y > high + 0.62)
  s.put(block([wide, high, wide], 0.07, [22, 20, 22], clay))
  // On the lathe every pass leaves a step, and the steps get finer towards what's done.
  const steps = 7, first = done[0]
  for (let i = 0; i < steps; i++) { const t = i / steps, r = 2.72 + (first.r + 0.08 - 2.72) * (1 - (1 - t) ** 1.7), y = high + (first.y - high) * ((i + 1) / steps); if (!i) put(r, high - 0.01); put(r, y - edge * 0.4); put(r - edge * 0.4, y) }
  s.put(turned(rows, 96))
  // From there on it's the bishop itself.
  const all = bishop(230, 112), n = all.count / 112, keep = Array.from({ length: n }, (_, i) => i).filter(i => all.at[i * 3 + 1] > high + 0.6), map = new Map(keep.map((k, i) => [k, i])), top = new Solid()
  for (let j = 0; j < 112; j++) for (const i of keep) { const q = j * n + i; top.add(all.at.slice(q * 3, q * 3 + 3) as Three, all.up.slice(q * 3, q * 3 + 3) as Three, all.more[q * 5]) }
  for (let i = 0; i < all.faces.length; i += 3) { const f = all.faces.slice(i, i + 3); if (f.every(q => map.has(q % n))) top.face(...f.map(q => Math.floor(q / n) * keep.length + map.get(q % n)!)) }
  s.put(top)
  return s
}

/** A pawn: one of many, with a place of its own. */
function pawn() {
  const out: Turn[] = [], put = (r: number, y: number, g: number = glaze.body) => out.push({ r, y, glaze: g }), r0 = 1.62
  put(r0 - 0.5, 0, felt); put(r0 - 0.2, 0.05, felt); put(r0 - 0.17, 0.09, felt); put(r0 - 0.17, 0.09)
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); put(r0 - 0.17 + 0.17 * Math.sin(a), 0.09 + 0.18 * (1 - Math.cos(a))) }
  for (const [a, b] of [[0.34, 0.45], [0.5, 0.52]]) { put(r0, a); put(r0, a, brass); put(r0, b, brass); put(r0, b) }
  const neck = even(soften(through([[r0, 0.6], [1.58, 0.92], [1.28, 1.24], [1.2, 1.36], [1.24, 1.5], [1.16, 1.64], [0.86, 2.1], [0.66, 2.75], [0.58, 3.35], [0.62, 3.5]], 14) as [number, number][], 0.03), 44, 0.5)
  neck.forEach(([r, y]) => put(r, y))
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; put(0.7 + 0.28 * Math.sin(a), 3.64 - 0.13 * Math.cos(a)) }
  const ball = 0.98, at = 4.62, low = Math.asin(0.58 / ball)
  for (let i = 0; i <= 26; i++) { const a = low + ((Math.PI - low) * i) / 26; put(Math.max(0, ball * Math.sin(a)), at - ball * Math.cos(a)) }
  return new Solid().put(turned(out, 80), { size: 1.16 })
}

/** The clock that stands beside every serious game: two dials, and a button over each. */
function clock() {
  const s = new Solid(), W = 7.9, H = 4.7, D = 2.3, r = 1.5, side = 1.86, metal = (rows: [number, number][]) => rows.map(([r, y]) => ({ r, y, glaze: brass }))
  s.put(block([W, H - 0.34, D], 0.34, [40, 26, 14]), { y: 0.34 }); s.put(block([W + 0.36, 0.44, D + 0.42], 0.16, [40, 3, 14])); s.put(block([W + 0.37, 0.05, D + 0.43], 0.02, [40, 1, 14], brass), { y: 0.2 })
  // A dial is made lying down, and then put up.
  const dial = (hour: number, minute: number) => {
    const one = new Solid(), bar = (long: number, w: number, a: number, out: number, y: number) => one.put(sheet((u, v) => [(u - 0.5) * w, 0, (v - 0.5) * long], 1, 4, ink), { x: Math.sin(a) * out, z: -Math.cos(a) * out, y, turn: -a })
    one.put(turned(metal(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [r + 0.1 + 0.12 * Math.cos(a), 0.02 + 0.17 * Math.sin(a)] })), 96))
    // A collar around it, because the case has too few points for a round shadow.
    one.put(turned([[r + 0.56, 0.004], [r + 0.42, 0.008], [r + 0.32, 0.012], [r + 0.24, 0.014], [r + 0.16, 0.014]].map(([r, y]) => ({ r, y, glaze: glaze.body })), 96))
    one.put(turned([1.01, 0.96, 0.9, 0.8, 0.65, 0.45, 0.2, 0].map(k => ({ r: r * k, y: 0.03, glaze: paper })), 72))
    for (let i = 0; i < 12; i++) bar(i % 3 ? 0.17 : 0.3, i % 3 ? 0.05 : 0.085, (i / 6) * Math.PI, r - 0.27, 0.032)
    bar(0.95, 0.12, hour, 0.34, 0.06); bar(1.32, 0.075, minute, 0.5, 0.1)
    return one.put(turned(metal([[0.12, 0.05], [0.12, 0.15], [0.08, 0.19], [0, 0.19]]), 20))
  }
  s.put(dial(-1.05, 0.62), { x: -side, y: 2.62, z: D / 2, lean: -Math.PI / 2 }); s.put(dial(-0.5, 2.5), { x: side, y: 2.62, z: D / 2, lean: -Math.PI / 2 })
  // The left button is down: it's the other one's turn.
  for (const [x, up] of [[-side, 0.2], [side, 0.52]]) s.put(turned(metal([[0.4, H - 0.02], [0.4, H + 0.08], [0.26, H + 0.1], [0.26, H + up], [0.42, H + up + 0.02], [0.46, H + up + 0.1], [0.42, H + up + 0.22], [0.2, H + up + 0.29], [0, H + up + 0.3]]), 40), { x })
  for (let i = 0; i < s.count; i++) if (s.more[i * 5] < glaze.paper) { s.more[i * 5 + 1] = s.at[i * 3]; s.more[i * 5 + 2] = 0 } // The front of it is White's and the back is Black's, also around the dials.
  return s
}

/** The bishop again, lying on its side: it rests on the edge of its foot and on the widest part of its head. */
function lying() {
  const one = bishop(150, 96), rows = one.count / 96, low = (lean: number, from: number, to: number) => { let y = 99; for (let i = 0; i < rows; i++) if (one.at[i * 3 + 1] >= from && one.at[i * 3 + 1] < to) y = Math.min(y, one.at[i * 3 + 1] * Math.cos(lean) - one.at[i * 3 + 2] * Math.sin(lean)); return y }
  let a = Math.PI / 2, b = a + 0.5
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (low(m, 0, 3) < low(m, 4, 99)) a = m; else b = m }
  return new Solid().put(new Solid().put(one, { lean: a, y: -low(a, 0, 99), z: 5.4 }), { turn: 1.78 })
}

/** What stands on the board. */
export const things = { bishop: () => bishop(), lying, voice, signature: written, screening, image, half, pawn, clock }
export type ThingName = keyof typeof things
/** How many points go in a row of a thing's picture of the light. */
export const wide = (s: Solid) => Math.min(512, s.count)
/** How high the bishop is. Places on a page are measured by it. */
export const UNITS = 12.35
