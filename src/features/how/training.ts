import { ALL, personOf, PEOPLE } from './data'

/*
 * What training does, as a small calculation: 36 photos of six people, with three numbers for each instead of 512. All of them start anywhere.
 * At every step each photo moves a little toward its own person and away from the others, by ArcFace's rule. The people themselves stay where they are.
 */
export type V3 = [number, number, number]
export const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const unit = (v: V3): V3 => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n] }
/** As far apart as six people can be on a ball: 90° from each to the next. */
export const homes: V3[] = [[0.3466, -0.2693, -0.8985], [0.1679, -0.9246, 0.3419], [-0.9229, -0.2693, -0.2752], [-0.1679, 0.9246, -0.3419], [0.9229, 0.2693, 0.2752], [-0.3466, 0.2693, 0.8985]].map(h => unit(h as V3)) // Turned so that three of them face the front.
/** The margin, as in the paper that introduced ArcFace: 0.5 radians, or 29°. */
export const MARGIN = 0.5
const STEPS = 120, SCALE = 30, PACE = 0.003

const start: V3[] = (() => {
  let s = 20
  const chance = () => (s = (s * 16807) % 2147483647) / 2147483647, bell = () => Math.sqrt(-2 * Math.log(chance())) * Math.cos(2 * Math.PI * chance())
  return Array.from({ length: ALL }, (_, i) => { let v: V3; do v = unit([bell(), bell(), bell()]); while (dot(v, homes[personOf(i)]) < -0.35); return v }) // One that starts right across from its person would never get there.
})()

/** Every step of the way. */
function train(margin: number) {
  const steps = [start]
  for (let n = 0; n < STEPS; n++) steps.push(steps[n].map((f, i) => {
    const own = personOf(i), cos = homes.map(h => Math.min(0.9999, Math.max(-0.9999, dot(f, h)))), angle = Math.acos(cos[own]), pushed = Math.min(angle + margin, Math.PI - 0.05)
    const says = cos.map((c, k) => SCALE * (k === own ? Math.cos(pushed) : c)), most = Math.max(...says), sure = says.map(v => Math.exp(v - most)), all = sure.reduce((a, b) => a + b)
    const pull = sure.map((v, k) => (v / all - (k === own ? 1 : 0)) * SCALE * (k === own ? Math.sin(pushed) / Math.max(Math.sin(angle), 0.15) : 1))
    return unit([0, 1, 2].map(x => f[x] - PACE * homes.reduce((sum, h, k) => sum + pull[k] * h[x], 0)) as V3)
  }))
  return steps
}
const done = new Map<number, V3[][]>()
const run = (margin: boolean) => { const m = margin ? MARGIN : 0; if (!done.has(m)) done.set(m, train(m)); return done.get(m)! }
/** Where a photo is, `t` of the way through training. */
export function trained(margin: boolean, i: number, t: number): V3 { const steps = run(margin), at = t * STEPS, n = Math.min(STEPS - 1, Math.floor(at)), a = steps[n][i], b = steps[n + 1][i], k = at - n; return unit([0, 1, 2].map(x => a[x] + (b[x] - a[x]) * k) as V3) }
/** How much closer a photo is to its own person than to the next one, in radians. Below 0 it's closer to someone else. */
export function lead(v: V3, own: number) { let next = -1; for (let k = 0; k < PEOPLE; k++) if (k !== own) next = Math.max(next, dot(v, homes[k])); return Math.acos(Math.max(-1, next)) - Math.acos(Math.min(1, dot(v, homes[own]))) }
/** The smallest of those once training is over, in whole degrees. */
export const least = (margin: boolean) => Math.floor((Math.min(...Array.from({ length: ALL }, (_, i) => lead(trained(margin, i, 1), personOf(i)))) * 180) / Math.PI)
