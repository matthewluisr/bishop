import { EACH, KEPT, KINDS, means, PEOPLE, PHOTOS, spread, SQUARES, value } from './data'

/*
 * The small add-on that learns to tell live photos from copies. It's one weight for each of the numbers a square has, so every square gets a say of its own, and the photo's answer is their average.
 * It really learns here, in the browser: plain logistic regression, which takes a few milliseconds.
 */
export const isCopy = (photo: number) => photo % EACH >= EACH - KINDS
export const kindOf = (photo: number) => (photo % EACH) - (EACH - KINDS)
export const personOf = (photo: number) => Math.floor(photo / EACH)
export const everyKind = Array.from({ length: KINDS }, () => true)
export interface AddOn { weights: number[]; base: number }
const ROUNDS = 400, SPEED = 1.5, STRICT = 0.003

/** Learns from everyone but one person, and only from the kinds of copies it's given. `every` hears of the add-on as it is after each round. */
export function learn(kinds: boolean[], without: number, every?: (a: AddOn) => void): AddOn {
  const from = Array.from({ length: PHOTOS }, (_, i) => i).filter(i => personOf(i) !== without && (!isCopy(i) || kinds[kindOf(i)])), copies = from.filter(isCopy).length, each = [0.5 / (from.length - copies), 0.5 / Math.max(1, copies)]
  // Every number counts from its middle, in units of how much it varies from square to square. Measured from photo to photo instead, the add-on takes shortcuts, such as how much of a sweater shows.
  const mid = means[0].map((_, k) => from.reduce((s, i) => s + means[i][k], 0) / from.length)
  const rows = from.map(i => means[i].map((v, k) => (v - mid[k]) / spread[k])), w = new Array<number>(KEPT).fill(0), speed = new Array<number>(KEPT).fill(0); let b = 0, bSpeed = 0
  const now = (): AddOn => { const weights = w.map((v, k) => v / spread[k]); return { weights, base: b - weights.reduce((s, v, k) => s + v * mid[k], 0) } }
  for (let n = 0; n < ROUNDS; n++) {
    const down = new Array<number>(KEPT).fill(0); let bDown = 0
    rows.forEach((r, n) => { const copy = +isCopy(from[n]), off = (1 / (1 + Math.exp(-(r.reduce((s, v, k) => s + v * w[k], 0) + b))) - copy) * each[copy]; bDown += off; r.forEach((v, k) => { down[k] += off * v }) })
    for (let k = 0; k < KEPT; k++) { speed[k] = 0.9 * speed[k] - SPEED * (down[k] + STRICT * w[k]); w[k] += speed[k] }
    bSpeed = 0.9 * bSpeed - SPEED * bDown; b += bSpeed; every?.(now())
  }
  return now()
}
const of = ({ weights, base }: AddOn, v: (k: number) => number) => { let s = base; for (let k = 0; k < KEPT; k++) s += weights[k] * v(k); return s }
/** Below zero is live, above it is a copy. */
export const lean = (a: AddOn, photo: number) => of(a, k => means[photo][k])
/** What each square of one of the seven large photos says. */
export const votes = (a: AddOn, photo: number) => Float32Array.from({ length: SQUARES }, (_, s) => of(a, k => value(photo, s, k)))
/** The same as a chance between 0 and 1. */
export const chance = (v: number) => 1 / (1 + Math.exp(-v))

/** Everyone gets judged by an add-on that has never seen them. True where the photo is taken for a copy. */
export function judge(kinds: boolean[]) { const adds = Array.from({ length: PEOPLE }, (_, p) => learn(kinds, p)); return Array.from({ length: PHOTOS }, (_, i) => lean(adds[personOf(i)], i) > 0) }
