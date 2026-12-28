import { aim, frame, GROUND, lamps, type Lamp } from '../src/table/light'
import { glaze, type Solid } from '../src/table/solids'

let seed = 1
const luck = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
/** Finds out whether anything stands in the way: a tree of boxes around the triangles, and the first hit is enough. */
export class Way {
  private box: Float32Array; private kids: Int32Array; private order: Uint32Array; private tri: Float32Array; private lets: Float32Array; private stack = new Int32Array(64)
  constructor(s: Solid) {
    const n = s.faces.length / 3, mid = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3)
    this.tri = new Float32Array(n * 9); this.order = Uint32Array.from({ length: n }, (_, i) => i)
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const v = [0, 1, 2].map(c => s.at[s.faces[i * 3 + c] * 3 + k])
      v.forEach((x, c) => { this.tri[i * 9 + c * 3 + k] = x }); lo[i * 3 + k] = Math.min(...v); hi[i * 3 + k] = Math.max(...v); mid[i * 3 + k] = (lo[i * 3 + k] + hi[i * 3 + k]) / 2
    }
    const box: number[] = [], kids: number[] = []
    const grow = (from: number, to: number): number => {
      const id = kids.length / 2, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
      kids.push(0, 0)
      for (let i = from; i < to; i++) { const t = this.order[i]; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], lo[t * 3 + k]); b[k + 3] = Math.max(b[k + 3], hi[t * 3 + k]) } }
      box.push(...b)
      if (to - from <= 4) { kids[id * 2] = -1 - from; kids[id * 2 + 1] = to; return id }
      const axis = [0, 1, 2].sort((p, q) => b[q + 3] - b[q] - (b[p + 3] - b[p]))[0], part = this.order.slice(from, to).sort((p, q) => mid[p * 3 + axis] - mid[q * 3 + axis])
      this.order.set(part, from)
      const half = (from + to) >> 1, a = grow(from, half), c = grow(half, to)
      kids[id * 2] = a; kids[id * 2 + 1] = c
      return id
    }
    grow(0, n)
    this.box = Float32Array.from(box); this.kids = Int32Array.from(kids)
    const t = new Float32Array(n * 9); this.order.forEach((o, i) => t.set(this.tri.subarray(o * 9, o * 9 + 9), i * 9)); this.tri = t
    // Frosted glass lets most of the light through. It has two sides. Ink lies on its paper, so there's nothing it could shade.
    this.lets = Float32Array.from(this.order, o => { const kind = s.made?.(o); return kind === glaze.glass ? 0.8 : kind === glaze.ink ? 1 : 0 })
  }
  shut(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, far: number) {
    const { box, kids, tri, stack } = this, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9)
    let top = 1
    stack[0] = 0
    while (top) {
      const id = stack[--top], b = id * 6
      let t0 = (box[b] - ox) * ix, t1 = (box[b + 3] - ox) * ix, near = Math.min(t0, t1), last = Math.max(t0, t1)
      t0 = (box[b + 1] - oy) * iy; t1 = (box[b + 4] - oy) * iy; near = Math.max(near, Math.min(t0, t1)); last = Math.min(last, Math.max(t0, t1))
      t0 = (box[b + 2] - oz) * iz; t1 = (box[b + 5] - oz) * iz; near = Math.max(near, Math.min(t0, t1)); last = Math.min(last, Math.max(t0, t1))
      if (last < 0 || near > last || near > far) continue
      const a = kids[id * 2]
      if (a >= 0) { stack[top++] = a; stack[top++] = kids[id * 2 + 1]; continue }
      for (let i = -1 - a, to = kids[id * 2 + 1]; i < to; i++) {
        const q = i * 9, ax = tri[q], ay = tri[q + 1], az = tri[q + 2], e1x = tri[q + 3] - ax, e1y = tri[q + 4] - ay, e1z = tri[q + 5] - az, e2x = tri[q + 6] - ax, e2y = tri[q + 7] - ay, e2z = tri[q + 8] - az
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz
        if (Math.abs(det) < 1e-12) continue
        const inv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * inv
        if (u < 0 || u > 1) continue
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv
        if (v < 0 || u + v > 1) continue
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv
        if (t > 1e-3 && t < far && !(this.lets[i] && luck() < this.lets[i])) return true
      }
    }
    return false
  }
}

type Three = [number, number, number]
const list = [lamps.key, lamps.left, lamps.right] as Lamp[]
/** Nothing in the way of anything. */
const none = new Way({ at: [0, -9, 0, 0, -9, 1, 1, -9, 0], up: [], more: [], faces: [0, 1, 2] } as unknown as Solid)
/** How much light from each lamp, from the open room and from the table gets to a place, from 0 to 1. `share` asks how much of it is left of what would get there if nothing stood in between. */
export function reach(way: Way, p: Three, n: Three, many: number, share = false, lift = 0.012): number[] {
  const o: Three = [p[0] + n[0] * lift, Math.max(p[1] + n[1] * lift, 0.004), p[2] + n[2] * lift], out: number[] = [], grid = Math.round(Math.sqrt(many)), was = seed
  for (const lamp of list) {
    const f = frame(lamp), far = Math.hypot(lamp.at[0] - aim[0], lamp.at[1] - aim[1], lamp.at[2] - aim[2])
    let sum = 0
    for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) {
      const a = ((i + luck()) / grid * 2 - 1) * lamp.half[0], b = ((j + luck()) / grid * 2 - 1) * lamp.half[1]
      const x = lamp.at[0] + f.u[0] * a + f.v[0] * b - o[0], y = lamp.at[1] + f.u[1] * a + f.v[1] * b - o[1], z = lamp.at[2] + f.u[2] * a + f.v[2] * b - o[2], d = Math.hypot(x, y, z), dx = x / d, dy = y / d, dz = z / d
      const here = dx * n[0] + dy * n[1] + dz * n[2], there = -(dx * f.n[0] + dy * f.n[1] + dz * f.n[2])
      if (here <= 0 || there <= 0 || way.shut(o[0], o[1], o[2], dx, dy, dz, d)) continue
      sum += here * there * (far / d) ** 2
    }
    out.push(sum / (grid * grid))
  }
  // The open room above the table, more of it from right above than from the side, and what the table gives back.
  const t: Three = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u: Three = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]], ul = Math.hypot(...u), v: Three = [(n[1] * u[2] - n[2] * u[1]) / ul, (n[2] * u[0] - n[0] * u[2]) / ul, (n[0] * u[1] - n[1] * u[0]) / ul]
  let open = 0, low = 0
  const rings = grid * 2, turns = grid * 2
  for (let i = 0; i < rings; i++) for (let j = 0; j < turns; j++) {
    const s = Math.sqrt((i + luck()) / rings), a = ((j + luck()) / turns) * 2 * Math.PI, h = Math.sqrt(1 - s * s), c = Math.cos(a) * s, d = Math.sin(a) * s
    const dx = (u[0] / ul) * c + v[0] * d + n[0] * h, dy = (u[1] / ul) * c + v[1] * d + n[1] * h, dz = (u[2] / ul) * c + v[2] * d + n[2] * h
    if (!way.shut(o[0], o[1], o[2], dx, dy, dz, 60)) { if (dy > 0) open++; else low++ }
  }
  out.push(open / (rings * turns), low / (rings * turns))
  if (share) { const now = seed; seed = was; const all = reach(none, p, n, many, false, lift); seed = now; return out.map((x, k) => (all[k] > 1e-4 ? Math.min(1, x / all[k]) : 1)) }
  return out
}
/** The same for the board around a piece, always as a share. */
export function ground(way: Way, many: number) {
  const { size, reach: far, near } = GROUND, out = [0, 1, 2, 3].map(() => new Float32Array(size * size)), under = new Uint8Array(size * size)
  const place = (k: number) => { const s = ((k + 0.5) / size) * 2 - 1; return Math.sign(s) * Math.abs(s) ** near * far }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const p: Three = [place(i), 0, -place(j)]
    if (way.shut(p[0], 0.002, p[2], 0, 1, 0, 0.12)) under[j * size + i] = 1
    else reach(way, p, [0, 1, 0], many, true, 0.004).slice(0, 4).forEach((v, k) => { out[k][j * size + i] = v })
  }
  // Right under a thing nothing is to be seen. It gets what's next to it, or the dark would show in steps around the foot.
  for (let n = 0; n < 24; n++) {
    const was = under.slice()
    for (let q = size; q < size * (size - 1); q++) if (was[q]) { const by = [q - 1, q + 1, q - size, q + size].filter(k => !was[k]); if (by.length) { under[q] = 0; for (const v of out) v[q] = by.reduce((sum, k) => sum + v[k], 0) / by.length } }
  }
  // What's left of the luck in it goes away when every point also asks its neighbors.
  const w = [0.03, 0.17, 0.6, 0.17, 0.03], at = (k: number) => Math.min(size - 1, Math.max(0, k))
  return out.map(v => { let from = v; for (const [x, y] of [[1, 0], [0, 1]]) { const to = new Float32Array(size * size); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) for (let k = -2; k <= 2; k++) to[j * size + i] += from[at(j + k * y) * size + at(i + k * x)] * w[k + 2]; from = to } return from })
}
