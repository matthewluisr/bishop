/**
 * Example files, for the tour, the button “Use an example” and the demo. Nobody in them exists: the photos, the signatures and the voice were made with AI, and the letter is made up.
 * How to replace one is in `examples/README.md`.
 */
import type { Box } from '../api/types'
import onPhoneUrl from './examples/ayu-on-phone.webp'
import selfieUrl from './examples/ayu-selfie.webp'
import ayu1 from './examples/ayu-1.webp'
import ayu2 from './examples/ayu-2.webp'
import bagus1 from './examples/bagus-1.webp'
import bagus2 from './examples/bagus-2.webp'
import citra1 from './examples/citra-1.webp'
import dedi1 from './examples/dedi-1.webp'
import lestari1 from './examples/lestari-1.webp'
import letter from './examples/letter.webp'
import emptyRoom from './examples/room.webp'
import sign1 from './examples/signature-1.webp'
import sign2 from './examples/signature-2.webp'
import sign3 from './examples/signature-3.webp'
import sign4 from './examples/signature-4.webp'
import signOther from './examples/signature-other.webp'
import voice from './examples/voice.wav'

/** One person in an ID photo and in an everyday one, and four others. */
export const portraits = { sariId: ayu1, sariCasual: ayu2, man: bagus1, manCasual: bagus2, veil: citra1, elder: dedi1, bobTwo: lestari1 }

/** Where a face is in a photo: a square around it, then both eyes, the nose and the corners of the mouth. As parts of the picture. */
export interface Found { box: Box; points: { x: number; y: number }[] }
export const at = (x: number, y: number, w: number, h: number, ...p: number[]): Found => ({ box: { x, y, w, h }, points: [0, 2, 4, 6, 8].map(i => ({ x: p[i], y: p[i + 1] })) })
/** The same person at home, and on the screen of a phone that lies on a desk. */
export const selfie = { url: selfieUrl, ...at(0.479, 0.162, 0.368, 0.465, 0.605, 0.36, 0.715, 0.356, 0.659, 0.449, 0.615, 0.499, 0.706, 0.5) }
export const onPhone = { url: onPhoneUrl, ...at(0.24, 0.305, 0.237, 0.3, 0.322, 0.43, 0.393, 0.42, 0.364, 0.489, 0.336, 0.523, 0.396, 0.515) }
export const faces: Record<string, Found> = {
  [selfie.url]: selfie, [onPhone.url]: onPhone,
  [ayu1]: at(0.166, 0.154, 0.669, 0.528, 0.404, 0.374, 0.599, 0.373, 0.502, 0.48, 0.42, 0.534, 0.585, 0.534),
  [ayu2]: at(0.111, 0.131, 0.758, 0.598, 0.372, 0.388, 0.595, 0.376, 0.492, 0.499, 0.407, 0.566, 0.596, 0.555),
  [bagus1]: at(0.145, 0.133, 0.708, 0.559, 0.4, 0.363, 0.599, 0.363, 0.5, 0.466, 0.42, 0.537, 0.58, 0.537),
  [bagus2]: at(0.116, 0.105, 0.799, 0.63, 0.412, 0.36, 0.634, 0.371, 0.515, 0.48, 0.418, 0.555, 0.599, 0.564),
  [citra1]: at(0.165, 0.147, 0.676, 0.534, 0.4, 0.366, 0.599, 0.364, 0.495, 0.464, 0.418, 0.527, 0.585, 0.526),
  [dedi1]: at(0.146, 0.143, 0.71, 0.56, 0.4, 0.367, 0.602, 0.368, 0.499, 0.472, 0.418, 0.549, 0.588, 0.55),
  [lestari1]: at(0.161, 0.163, 0.679, 0.536, 0.402, 0.383, 0.598, 0.382, 0.498, 0.492, 0.421, 0.546, 0.58, 0.546),
}

/** Two people's signatures. Nobody signs twice in exactly the same way, so `turn` picks another try. */
const hands = { sari: [sign1, sign2, sign3, sign4], budi: [signOther] }
export const signature = (who: keyof typeof hands = 'sari', turn = 0) => hands[who][(turn + 8) % hands[who].length]
export const blankPaper = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="280" viewBox="0 0 320 140"><rect width="320" height="140" fill="#fff"/><path d="M40 112h240" stroke="#d5dad8" stroke-width="2"/></svg>')}`

/** Where the signature is on the letter. */
export const letterSignature: Box = { x: 0.5, y: 0.675, w: 0.37, h: 0.13 }
/** Six seconds at 8,000 samples a second, as on a phone line. */
export const recording = { url: voice, size: 95280 }
export { emptyRoom, letter }
