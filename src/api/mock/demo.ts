import { useSyncExternalStore } from 'react'
import { album, copies } from '../../art/album'
import { blankPaper, emptyRoom, signature } from '../../art/samples'
import type { About } from '../../data/about'
import type { ServiceId } from '../../data/services'
import { exampleFile as file } from '../examples'
import type { Sample } from '../types'

/** A service, signing in by face, the full face check, or the assistant. */
type Topic = ServiceId | 'face' | 'full-check' | 'assistant'
const face = ['found', 'noFace', 'unavailable']
/** Which result the sample data returns next, so every state can be seen on demand. The first one is the default. */
export const scenarios: Partial<Record<Topic, string[]>> = {
  'face-matching': ['match', 'noMatch', 'inconclusive', 'noFaceB', 'unavailable'],
  'face-search-inhouse': ['found', 'zero', 'noFace', 'unavailable'], 'face-search-external': ['found', 'zero', 'noFace', 'unavailable'],
  'face-detection': face, 'face-attributes': face, 'spoof-detection': ['real', 'spoof', 'noFace', 'unavailable'],
  'voice-liveness': ['found', 'unavailable'], 'voice-biometrics': ['match', 'noMatch', 'unavailable'], 'voice-identification': ['found', 'zero', 'unavailable'],
  'signature-extraction': ['found', 'noSignature', 'unavailable'], 'signature-biometrics': ['match', 'noMatch', 'noSignature', 'unavailable'],
  'nudity-detection': ['notExplicit', 'explicit', 'unavailable'], 'sensitive-crop': ['found', 'noArea', 'unavailable'], 'deepfake-detection': ['manipulated', 'authentic', 'unavailable'],
  'image-enhancer': ['found', 'unavailable'], 'decision-model': ['found', 'partial', 'unavailable'], 'signature-simulation': ['found', 'unavailable'],
}
/** The accounts offered on the sign-in page. */
export const accounts = [['sari.w', 'demoAnalyst'], ['budi.s', 'demoAdmin'], ['rina.k', 'demoSuper'], ['tri.h', 'demoEmpty']] as const
for (const list of Object.values(scenarios)) list.push('slow')
scenarios.face = ['recognized', 'notRecognized', 'noFace', 'unavailable']
/** On the page of the full check, one choice sets what each of its steps finds. */
const inFull: Record<string, Partial<Record<Topic, string>>> = { passed: {}, poor: {}, spoof: { 'spoof-detection': 'spoof' }, noMatch: { 'face-matching': 'noMatch' }, inconclusive: { 'face-matching': 'inconclusive' }, noFace: { 'face-detection': 'noFace' }, unavailable: { 'spoof-detection': 'unavailable' }, noModel: { 'decision-model': 'unavailable' } }
scenarios['full-check'] = [...Object.keys(inFull), 'slow']
scenarios.assistant = ['answers', 'slow', 'unavailable', 'off']
/** And so it goes on the page of the Quality check, which asks two engines. */
const inQuality: typeof inFull = { poor: {}, good: {}, noFace: { 'face-detection': 'noFace' }, noModel: { 'decision-model': 'unavailable' } }
scenarios['image-quality-check'] = Object.keys(inQuality)
const nested = [['full-check', '#/full-check', inFull], ['image-quality-check', '#/s/image-quality-check', inQuality]] as const
let chosen: Partial<Record<Topic, string>> = {}
const listeners = new Set<() => void>()
export const demo = {
  get: (id: Topic): string => {
    const at = nested.find(([, path]) => location.hash.startsWith(path))
    if (at && id !== at[0] && id !== 'assistant') { const now = demo.get(at[0]); return now === 'slow' && id === 'spoof-detection' ? now : at[2][now]?.[id] ?? scenarios[id]?.[0] ?? '' }
    return chosen[id] ?? scenarios[id]?.[0] ?? ''
  },
  set: (id: Topic, s: string) => { chosen = { ...chosen, [id]: s }; listeners.forEach(f => f()) },
}
export const useScenario = (id: Topic) => useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f) }, () => demo.get(id))

export const sampleAbout: About = {
  contact: 'bishop-help@example.com',
  team: [
    { name: 'Rina Kartikasari', role: { en: 'Product owner', id: 'Pemilik produk' } }, { name: 'Bayu Adiputra', role: { en: 'Platform engineer', id: 'Teknisi platform' } },
    { name: 'Maya Lestari', role: { en: 'Face and voice models', id: 'Model wajah dan suara' } }, { name: 'Eko Widodo Saputra', role: { en: 'Data and testing', id: 'Data dan pengujian' } },
  ],
}
export function batchSamples(id: ServiceId): Sample[] {
  if (id === 'signature-biometrics') return Array.from({ length: 8 }, (_, i) => file('signature', `KP-014${i + 1}.png`, i === 4 ? blankPaper : signature(i === 2 || i === 6 ? 'budi' : 'sari', (i % 4) - 2)))
  // The names say what each one really is, so the threshold test has right answers to read.
  const kinds: Partial<Record<ServiceId, [string, string]>> = { 'spoof-detection': ['live', 'copy'], 'face-liveness': ['live', 'copy'], 'deepfake-detection': ['original', 'edited'] }, two = kinds[id], seen: Record<string, number> = {}, shown = [...copies]
  const named = (who: string, url: string) => file('photo', `${who}-${(seen[who] = (seen[who] ?? 0) + 1)}.png`, url)
  return [...album.map(([who, url], i) => { const real = i % 5 < 3; return named(two ? two[real ? 0 : 1] : id === 'face-matching' ? who : 'photo', !real && two?.[1] === 'copy' ? shown.shift()! : url) }), named(two ? two[0] : id === 'face-matching' ? 'room' : 'photo', emptyRoom)]
}
