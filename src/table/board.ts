/**
 * The board and how a bishop goes over it. Everything is seen from the seat of whoever looks: `x` goes to the right and `z` towards them, from the middle of the board, in the units of the pieces.
 * White's names are used throughout. Someone on black's side sits across, so for them the same place has another name: see `called`.
 */
export type Square = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
export type Spot = [x: number, z: number]
/** How wide a square is, how wide the frame around all of them, and how high the board is. */
export const SQUARE = 9, FRAME = 2.8, THICK = 1.7
export const spotOf = (s: Square): Spot => [(s.charCodeAt(0) - 100.5) * SQUARE, (4.5 - +s[1]) * SQUARE]
/** What a square is called by whoever sits there. */
export const called = (s: Square, black: boolean) => (black ? (`${String.fromCharCode(201 - s.charCodeAt(0))}${9 - +s[1]}` as Square) : s)

const near = (a: number, b = 0) => Math.abs(a - b) < 1e-4, light = (n: number) => near(n, Math.round(n)) && Math.round(n) % 2 !== 0
/** Every diagonal has a number: files and ranks add up to it, or one less the other gives it. On the light squares both are odd. */
const lines = ([x, z]: Spot) => { const file = x / SQUARE + 4.5, rank = 4.5 - z / SQUARE; return [file + rank, file - rank] as const }
const meet = (sum: number, less: number): Spot => [((sum + less) / 2 - 4.5) * SQUARE, (4.5 - (sum - less) / 2) * SQUARE]
/** Whether a place is on one of the squares. */
export const inside = ([x, z]: Spot) => Math.max(Math.abs(x), Math.abs(z)) < 4 * SQUARE
const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1])
/**
 * A bishop's way from one place to another: along one diagonal, or along two with a turn. The way back is the same one.
 * Someone may change their mind while it's on its way, so either end can lie between two squares.
 */
export function route(from: Spot, to: Spot): Spot[] {
  const [a, b] = [lines(from), lines(to)]
  if (far(from, to) < 1e-3) return [from]
  if ((near(a[0], b[0]) && light(a[0])) || (near(a[1], b[1]) && light(a[1]))) return [from, to]
  const turns = [light(a[0]) && light(b[1]) && meet(a[0], b[1]), light(b[0]) && light(a[1]) && meet(b[0], a[1])].filter((p): p is Spot => !!p && inside(p))
  if (turns.length) return [from, turns.sort((p, q) => Math.hypot(...p) - Math.hypot(...q) || p[0] - q[0])[0], to]
  // Between two squares on the way out: first on to one of them, whichever makes the shorter way.
  const next = (p: Spot, [sum, less]: readonly [number, number]) => [-1, 1].map(d => (light(sum) ? meet(sum, 2 * Math.floor((less + 1) / 2) + d) : meet(2 * Math.floor((sum + 1) / 2) + d, less))).filter(q => inside(q) && far(q, p) > 1e-3)
  const loose = !(light(a[0]) && light(a[1])), long = (p: Spot[]) => p.reduce((sum, q, i) => sum + (i ? far(q, p[i - 1]) : 0), 0)
  return next(loose ? from : to, loose ? a : b).map(q => (loose ? [from, ...route(q, to)] : [...route(from, q), to])).sort((p, q) => long(p) - long(q))[0] ?? [from, to]
}
/** A way that can be followed by its length. It goes around a turn in a small curve, as a hand would. */
export class Way {
  private at: number[]; readonly length: number
  constructor(private spots: Spot[]) { const at = (this.at = [0]); spots.slice(1).forEach((p, i) => at.push(at[i] + far(p, spots[i]))); this.length = at.at(-1)! }
  private raw(s: number): Spot { const { at, spots } = this; let i = 1; while (i < at.length - 1 && at[i] < s) i++; if (at.length < 2) return spots[0]; const t = Math.min(1, Math.max(0, (s - at[i - 1]) / (at[i] - at[i - 1] || 1))), [p, q] = [spots[i - 1], spots[i]]; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] }
  spot(s: number, round = 5): Spot {
    const w = Math.max(0, Math.min(round, s, this.length - s)), N = 8, sum: Spot = [0, 0]
    if (this.at.length < 3 || !w) return this.raw(s)
    for (let k = -N; k <= N; k++) { const [x, z] = this.raw(s + (w * k) / N); sum[0] += x; sum[1] += z }
    return [sum[0] / (2 * N + 1), sum[1] / (2 * N + 1)]
  }
}
