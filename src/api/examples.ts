/**
 * The examples, with a ready answer for each service, so people can see how a check works before they have a file of their own.
 * An example never goes anywhere: `index.ts` brings it here instead of to an engine, so nothing leaves the computer and nothing is logged.
 */
import { blankPaper, emptyRoom, faces, letter, letterSignature, onPhone, portraits, recording, selfie, signature } from '../art/samples'
import { config } from '../config'
import type { ServiceId } from '../data/services'
import { crop, degrade, draw, enhance, measure } from '../lib/images'
import { ApiError, type Options, type RunEvent, type RunInput, type RunResult, type Sample, type Verdict } from './types'

export const exampleFile = (kind: Sample['kind'], name: string, url: string, type = 'image/png'): Sample => ({ kind, name, url, type, size: Math.round(url.length * 0.7), isSample: true })
type Files = { a?: Sample; b?: Sample }
/** Files that suit an answer. The demo can choose any, and an example has the first one. */
export async function samplesFor(id: ServiceId | 'full-check', scenario = ''): Promise<Files> {
  const photo = (url: string, name = 'sample-photo.png') => exampleFile('photo', name, url)
  if (id.startsWith('voice')) return { a: { kind: 'audio', name: 'sample-recording.wav', ...recording, type: 'audio/wav', isSample: true } }
  if (id === 'signature-extraction') return { a: exampleFile('document', 'sample-letter.png', scenario === 'noSignature' ? blankPaper : letter) }
  if (id === 'signature-biometrics') return { a: exampleFile('signature', 'sample-signature.png', scenario === 'noSignature' ? blankPaper : signature(scenario === 'noMatch' ? 'budi' : 'sari', -3)), b: exampleFile('signature', 'sample-reference.png', signature('sari')) }
  if (id === 'face-matching') return { a: photo(portraits.sariId, 'sample-id-photo.png'), b: photo(scenario === 'noFaceB' ? emptyRoom : scenario === 'noMatch' ? portraits.man : portraits.sariCasual, 'sample-new-photo.png') }
  if (id === 'full-check') {
    const b = photo(scenario === 'noMatch' ? portraits.man : portraits.sariId, 'sample-id-photo.png')
    return { a: scenario === 'noFace' ? photo(emptyRoom, 'sample-room.png') : scenario === 'spoof' ? photo(onPhone.url, 'sample-phone.png') : scenario === 'poor' ? photo(await degrade(selfie.url), 'sample-old-camera.png') : photo(selfie.url, 'sample-selfie.png'), b }
  }
  if (scenario === 'noFace') return { a: photo(emptyRoom) }
  if (scenario !== 'good' && scenario !== 'noModel' && (id === 'image-enhancer' || id === 'image-quality-check')) return { a: photo(await degrade(portraits.sariCasual), 'sample-low-quality.png') }
  if (id === 'encoding-converter') return { a: exampleFile('media', 'sample-photo.png', (await draw(portraits.sariId, 420)).c.toDataURL('image/png')) }
  return { a: photo(id === 'nudity-detection' || id === 'sensitive-crop' ? portraits.manCasual : portraits.sariCasual) }
}

let touring = false
/** While someone is shown around, the demo works like the real site: its samples are examples too. */
export const setTouring = (on: boolean) => { touring = on }
/** What the button “Use an example” puts in. On the demo it's a file like any other, which goes to a pretend engine, so every page can be seen in full. */
export async function filesFor(id: ServiceId | 'full-check', scenario: string): Promise<Files> {
  if (config.demo && !touring) return samplesFor(id, scenario)
  const { a, b } = await samplesFor(id)
  return { ...(a && { a: { ...a, example: true } }), ...(b && { b: { ...b, example: true } }) }
}
/** An example only goes with another one. Next to a real photo it would give a real person a made-up answer, so then it's left out. */
export const together = ({ a, b }: Files): Files => (a && b && !a.example !== !b.example ? { ...(!a.example && { a }), ...(!b.example && { b }) } : { a, b })

const scores: Partial<Record<Verdict, number>> = { match: 0.93, noMatch: 0.24, inconclusive: 0.58 }
const usual: Partial<Record<ServiceId, Verdict>> = { 'face-matching': 'match', 'spoof-detection': 'real', 'nudity-detection': 'notExplicit', 'deepfake-detection': 'manipulated' }
/** Engine 1 stops at a print or a screen. Past that, it only looks for a mask, and says nothing about how sure it was before. */
export const spoofParts = (live: number, two: boolean): (RunResult & { kind: 'verdict' })['parts'] => { const rest = +(1 - live).toFixed(2); return !two && live >= 0.4 ? [{ key: 'mask', value: rest }] : [{ key: 'live', value: live }, { key: 'copy', value: rest }] }
export const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
const enrolled: [ref: string, name: string, tags: string[], photo: string, score: number][] = [['P-77812', 'Ratna Wijayanti', ['branch-04', 'teller'], portraits.sariId, 0.93], ['P-77813', 'Fitri Handayani', ['branch-02'], portraits.bobTwo, 0.81], ['P-77900', 'Nur Aisyah', ['branch-04', 'supervisor'], portraits.veil, 0.68]]

/** A made-up answer in the shape a real engine gives it. Pictures are really cut out and sharpened, here in the browser. */
export async function answerTo(id: ServiceId, a: Sample, options: Options, scenario: string = usual[id] ?? ''): Promise<RunResult> {
  const two = options.engine === '2', verdict = scenario as Verdict
  switch (id) {
    case 'face-detection': {
      const face = a.isSample ? faces[a.name === 'sample-old-camera.png' ? selfie.url : a.name === 'sample-low-quality.png' ? portraits.sariCasual : a.url] : undefined, c = await crop(a.url, face?.box ?? { x: 0.25, y: 0.12, w: 0.5, h: 0.6 })
      return { kind: 'face', url: c.url, points: face?.points ?? [] }
    }
    case 'spoof-detection': return { kind: 'verdict', verdict, score: null, parts: spoofParts(verdict === 'real' ? 0.96 : 0.09, two) }
    case 'deepfake-detection': {
      const fake = verdict === 'manipulated'
      return two ? { kind: 'verdict', verdict, score: null, parts: [{ key: 'genuine', value: fake ? 0.11 : 0.94 }, { key: 'altered', value: fake ? 0.89 : 0.06 }] }
        : { kind: 'verdict', verdict, score: null, parts: [{ key: 'faceSwap', value: fake ? 0.08 : 0.04 }, { key: 'aiGenerated', value: fake ? 0.95 : 0.07 }, { key: 'combined', value: fake ? 0.96 : 0.08 }] }
    }
    case 'nudity-detection': return { kind: 'verdict', verdict, score: null, parts: [] }
    case 'sensitive-crop': return { kind: 'image', ...(await crop(a.url, { x: 0.2, y: 0.55, w: 0.6, h: 0.4 })) }
    case 'signature-extraction': return { kind: 'image', ...(await crop(a.url, a.isSample ? letterSignature : { x: 0.45, y: 0.62, w: 0.5, h: 0.25 })) }
    case 'image-enhancer': return { kind: 'image', ...(await enhance(a.url)) }
    case 'voice-liveness': return { kind: 'score', score: options.sampleRate === 8000 ? 0.9312 : 0.6127, probability: options.sampleRate === 8000 ? 0.9705 : null }
    case 'face-search-inhouse': return { kind: 'candidates', items: enrolled.map(([ref, description, tags, photo, score]) => ({ ref, description, tags, photo, score })) }
    case 'face-search-external': return { kind: 'candidates', items: [portraits.sariId, portraits.bobTwo].map((photo, i) => ({ ref: `C-${i + 1}`, photo, score: [0.9, 0.77][i] })) }
    case 'decision-model': {
      // Whether a photo is sharp and well lit is really looked at, so a poor example isn't called a good one.
      const m = await measure(a.url), poor = m.sharpness < 9 || m.brightness < 0.25 || m.brightness > 0.85
      return { kind: 'answers', items: (options.questions ?? []).map((q, i, all) => {
      const names = q.kind === 'yesNo' ? ['yes', 'no'] : q.options, silent = scenario === 'partial' && i === all.length - 1, h = hash(q.text) % 20, sharp = q.kind === 'yesNo' && /\b(sharp|tajam)\b/i.test(q.text), usual = config.full.questions.some(x => x.en === q.text || x.id === q.text), top = sharp ? (poor ? 0.08 : 0.94) : usual ? 0.9 + h / 250 : 0.62 + h / 100, rest = (1 - top) / (names.length - 1)
      return { kind: q.kind, question: q.text, rating: q.kind === 'rating' && !silent ? +(top + 0.1).toFixed(2) : null, chances: q.kind === 'rating' || silent ? [] : names.map((name, n) => ({ name, value: +(n ? rest : top).toFixed(2) })) }
    }) }
    }
    case 'signature-simulation': { const at = Math.floor(Date.now() / 1000), hex = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); return { kind: 'signed', signature: hex, signKey: 'demo-sign-key', secret: 'demo-secret-not-real', timestamp: String(at), expires: String(at + 900) } }
    default: return { kind: 'verdict', verdict, score: scores[verdict] ?? 0.9, thresholds: { match: 0.7, unclear: 0.4 }, parts: [] }
  }
}

export const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, no) => {
  const stop = () => { clearTimeout(t); no(new ApiError('cancelled')) }, t = setTimeout(() => { signal?.removeEventListener('abort', stop); ok() }, ms)
  if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop, { once: true })
})
/** Goes through the same steps as a check by an engine, only faster. */
export async function* runExample(id: ServiceId, { a, b, options = {} }: RunInput, signal: AbortSignal): AsyncGenerator<RunEvent> {
  if (!a?.example || (b && !b.example)) { yield { type: 'failed', code: 'invalidFile' }; return } // One of the two is somebody's own. See `together`.
  yield { type: 'progress', step: 'uploading' }; await wait(260, signal)
  yield { type: 'progress', step: 'analysing' }; await wait(1500, signal)
  yield { type: 'done', result: await answerTo(id, a, options), at: new Date().toISOString(), example: true }
}
