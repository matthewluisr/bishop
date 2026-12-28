import { ROUND } from './water'

/*
 * How ink spreads from where a drop fell in: not as a circle, but in rounded billows that push out at their own pace, with creases between them.
 * It's kept as distances in 96 directions, so the water can draw the front and the browser can cut the old page and the new one along the very same line.
 */
export interface Front { x: number; y: number; /** How far it has come in every direction, `t` from 0 to 1. At 1 it's past every corner. */ at: (t: number) => Float32Array }
const TAU = Math.PI * 2

export function spread(x: number, y: number, w: number, h: number, wide: number, seed = Math.random() * 1e3): Front {
  const luck = (i: number) => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v) }
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 2.2 * wide, many = 11
  const billows = Array.from({ length: many }, (_, i) => ({ way: ((i + 0.7 * (luck(i) - 0.5)) / many) * TAU, size: 0.34 + 0.22 * luck(i + 20), out: 0.06 + 0.17 * luck(i + 40), late: 0.25 * luck(i + 60), sway: 0.5 * (luck(i + 80) - 0.5) }))
  return {
    x, y,
    at(t) {
      const run = far * (0.012 + 0.988 * t * (1.28 - 0.28 * t)), all = new Float32Array(ROUND), smooth = new Float32Array(ROUND)
      for (let i = 0; i < ROUND; i++) {
        const way = (i / ROUND) * TAU; let r = run
        for (const b of billows) {
          const size = run * b.size, middle = run * (1 + b.out * Math.min(1, t / (0.2 + b.late))) - size, turn = way - b.way - b.sway * t, side = middle * Math.sin(turn), root = size * size - side * side
          if (root > 0 && Math.cos(turn) > 0) r = Math.max(r, middle * Math.cos(turn) + Math.sqrt(root))
        }
        all[i] = r
      }
      for (let i = 0; i < ROUND; i++) smooth[i] = 0.5 * all[i] + 0.25 * (all[(i + 1) % ROUND] + all[(i + ROUND - 1) % ROUND])
      return smooth
    },
  }
}

/** The same line as a path, moved in or out by some pixels, and down by some more: curves through the middles between its points, as the shader draws it too. */
export function line({ x, y }: Front, round: Float32Array, by: number, down = 0) {
  const p = Array.from(round, (r, i) => { const a = (i / ROUND) * TAU, d = Math.max(0, r + by); return [x + Math.cos(a) * d, y + down + Math.sin(a) * d] as const }), n = (v: number) => v.toFixed(1)
  const mid = (i: number) => { const a = p[i % ROUND], b = p[(i + 1) % ROUND]; return `${n((a[0] + b[0]) / 2)} ${n((a[1] + b[1]) / 2)}` }
  return `M${mid(ROUND - 1)}${p.map((q, i) => `Q${n(q[0])} ${n(q[1])} ${mid(i)}`).join('')}Z`
}
