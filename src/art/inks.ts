/*
 * The colors of the two inks, and what happens to them in water: jade and orchid pink, like leaves and lotus flowers on a pond.
 * By day an ink takes light away from white paper, like a pigment: thin it's pale, thick it's deep, and two of them together are a deep aubergine. A single number for that would let thin jade turn to turquoise and thin orchid to lilac, so each ink has two: one for where it's thin, and one for where it's thick.
 * At night the water is dark and the inks give off a quiet light: a deep tone where there's little, and a bright one on top of it where there's a lot.
 */
export type Rgb = [r: number, g: number, b: number]
/** What the inks say. `both`: nothing yet, each has its own color. `open`: nothing yet either, but there's only one of them, so it has the color of the two together. `plain` is for an answer that isn't clear, and `look` for one that a person has to look at. */
export type Says = 'both' | 'open' | 'yes' | 'no' | 'plain' | 'look'
const hex = (c: string): Rgb => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255) as Rgb
export const paper = { light: hex('#fafbfa'), dark: hex('#06140f') }

type Ink = [little: string, much: string]
const jade: Ink = ['#8fd6c1', '#044f41'], orchid: Ink = ['#f5a3ce', '#9c1470'], aubergine: Ink = ['#c9a2c0', '#4a1640'], gray: Ink = ['#c6d0cb', '#4c5c56'], yellow: Ink = ['#f6dd8e', '#94700a']
const jadeLight: Ink = ['#0c7e67', '#8ff3d6'], orchidLight: Ink = ['#a81f7f', '#ffb0de'], aubergineLight: Ink = ['#7a3a72', '#f0c4ec'], grayLight: Ink = ['#4a6660', '#c4d6cf'], yellowLight: Ink = ['#7d6212', '#ffe07a']
/** The left ink, the right one, and both together. */
type Set = [left: Ink, right: Ink, together: Ink]
const day: Record<Says, Set> = { both: [jade, orchid, aubergine], open: [aubergine, aubergine, aubergine], yes: [jade, jade, jade], no: [orchid, orchid, orchid], plain: [gray, gray, gray], look: [yellow, yellow, yellow] }
const night: Record<Says, Set> = { both: [jadeLight, orchidLight, aubergineLight], open: [aubergineLight, aubergineLight, aubergineLight], yes: [jadeLight, jadeLight, jadeLight], no: [orchidLight, orchidLight, orchidLight], plain: [grayLight, grayLight, grayLight], look: [yellowLight, yellowLight, yellowLight] }
/** By day, the colors above are what an ink looks like when it's this thick. */
const LITTLE = 0.55, MUCH = 2.6
/** How much red, green and blue an ink takes away, for each bit of its thickness. */
const takes = (c: string, at: number) => hex(c).map((v, i) => -Math.log(Math.max(v, 0.008) / paper.light[i]) / at)
/** Six colors in a row, as the shader wants them: left, right and together where there's much ink, and the same again where there's little. At night it's the other way around. */
export const colors = (says: Says, dark: boolean): number[] => dark ? [...night[says].flatMap(i => hex(i[0])), ...night[says].flatMap(i => hex(i[1]))] : [...day[says].flatMap(i => takes(i[1], MUCH)), ...day[says].flatMap(i => takes(i[0], LITTLE))]
/** The pictures of ink have one byte for each point. `255` is this thick, and the steps are finer where the ink is thin. */
export const THICK = 4.2
export const thick = (v: number) => (v / 255) ** 2 * THICK

const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** The same sums as in the shader of `water.ts`: the color of water with this much of the left ink and of the right one in it. Where they lie on top of each other they're a little thinner, so it's a plum that can be seen and not black, and a bit of blue goes, because halfway from jade to plum there would be navy. */
export function tint(left: number, right: number, set: number[], dark: boolean): Rgb {
  const both = left + right, r = right / Math.max(both, 1e-4), d = 4.6 * Math.tanh(both / 4.6) * (1 - 1.5 * r * (1 - r)), blue = r < 0.5 && [0, 1, 2].some(c => set[c] !== set[3 + c]) ? 8 * r * (1 - 2 * r) : 0
  const color = (from: number, c: number) => { const [l, o, t] = [set[from + c], set[from + 3 + c], set[from + 6 + c]]; return r < 0.5 ? l + (t - l) * step(0, 1, r * 2) : t + (o - t) * step(0, 1, r * 2 - 1) }
  if (!dark) return paper.light.map((v, c) => { const little = color(9, c); return v * Math.exp(-(little + (color(0, c) - little) * step(0, 2.4, d) + (c === 2 ? 0.16 * blue : 0)) * d) }) as Rgb
  const q = 1 - Math.exp(-d), high = Math.max(0, q - 0.72) * 2.4
  return paper.dark.map((v, c) => { const low = color(0, c), light = low * q * 0.95 + (color(9, c) - low) * high; return 1 - (1 - v) * (1 - light * (c === 2 ? 1 - 0.12 * blue : 1)) }) as Rgb
}
