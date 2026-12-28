/**
 * Where the lights stand around whatever is on the board: one set for White's side, and the same one turned around for Black's.
 * `scripts/bake.ts` works out what each of them reaches, and `shade.ts` what's mirrored in the polish. Change one and bake again.
 */
type Three = [number, number, number]
export interface Lamp { /** Its middle. */ at: Three; /** Half as wide and half as high. */ half: [number, number] }
/** What the lamps are pointed at. */
export const aim: Three = [0, 6, 0]
export const lamps = {
  /** A large soft box, high up on the left. It does most of the work. */
  key: { at: [-22, 34, 24], half: [11, 14] },
  /** Two smaller ones in front, one on each side, so both outlines of a piece get some light. */
  left: { at: [-8.8, 22, 38], half: [1.9, 1.9] },
  right: { at: [8.8, 22, 38], half: [1.9, 1.9] },
} satisfies Record<string, Lamp>
/** Two tall ones that only show in the polish: a wide one on the left that fades towards the middle, and a narrow one on the right. */
export const shine = {
  wide: { at: [-30, 17, 27], half: [6.5, 21] },
  thin: { at: [31, 14, 17], half: [1.3, 19] },
} satisfies Record<string, Lamp>
const unit = (v: Three): Three => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l] }, cross = (a: Three, b: Three): Three => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Which way a lamp looks, and which way its width and its height go. */
export function frame({ at }: Lamp) { const n = unit([aim[0] - at[0], aim[1] - at[1], aim[2] - at[2]]), u = unit(cross([0, 1, 0], n)); return { n, u, v: cross(n, u) } }
/** Around every piece it's worked out how much light gets to the board. `reach` is how far, `near` how much closer together the points are in the middle, and `size` how many there are. */
export const GROUND = { reach: 26, near: 1.4, size: 192 }
