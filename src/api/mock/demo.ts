import { useSyncExternalStore } from 'react'
import { album, blankPaper, emptyRoom, hum, letter, portraits, signature } from '../../art/samples'
import type { About } from '../../data/about'
import type { ServiceId } from '../../data/services'
import { degrade, draw } from '../../lib/images'
import type { Sample } from '../types'

/** A service, signing in by face, or the assistant. */
type Topic = ServiceId | 'face' | 'assistant'
const face = ['found', 'noFace', 'unavailable']
/** Which result the sample data returns next, so every state can be seen on demand. The first one is the default. */
export const scenarios: Partial<Record<Topic, string[]>> = {
  'face-matching': ['match', 'noMatch', 'inconclusive', 'noFaceB', 'unavailable'],
  'face-search-inhouse': ['found', 'zero', 'noFace', 'unavailable'], 'face-search-external': ['found', 'zero', 'noFace', 'unavailable'],
  'face-detection': face, 'face-attributes': face, 'spoof-detection': ['real', 'spoof', 'noFace', 'unavailable'],
  'voice-liveness': ['found', 'unavailable'], 'voice-biometrics': ['match', 'noMatch', 'unavailable'], 'voice-identification': ['found', 'zero', 'unavailable'],
  'signature-extraction': ['found', 'noSignature', 'unavailable'], 'signature-biometrics': ['match', 'noMatch', 'noSignature', 'unavailable'],
  'nudity-detection': ['notExplicit', 'explicit', 'unavailable'], 'sensitive-crop': ['found', 'noArea', 'unavailable'], 'deepfake-detection': ['authentic', 'manipulated', 'unavailable'],
  'image-enhancer': ['found', 'unavailable'], 'decision-model': ['found', 'partial', 'unavailable'], 'signature-simulation': ['found', 'unavailable'],
}
/** The accounts offered on the sign-in page. */
export const accounts = [['sari.w', 'demoAnalyst'], ['budi.s', 'demoAdmin'], ['rina.k', 'demoSuper'], ['tri.h', 'demoEmpty']] as const
for (const list of Object.values(scenarios)) list.push('slow')
scenarios.face = ['recognized', 'notRecognized', 'noFace', 'unavailable']
scenarios.assistant = ['answers', 'slow', 'unavailable', 'off']
let chosen: Partial<Record<Topic, string>> = {}
const listeners = new Set<() => void>()
export const demo = {
  get: (id: Topic) => chosen[id] ?? scenarios[id]?.[0] ?? '',
  set: (id: Topic, s: string) => { chosen = { ...chosen, [id]: s }; listeners.forEach(f => f()) },
}
export const useScenario = (id: Topic) => useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f) }, () => demo.get(id))

const file = (kind: Sample['kind'], name: string, url: string, type = 'image/png'): Sample => ({ kind, name, url, type, size: Math.round(url.length * 0.7), isSample: true })
/** Sample files that suit the chosen scenario. */
export async function samplesFor(id: ServiceId, scenario: string): Promise<{ a?: Sample; b?: Sample }> {
  const photo = (url: string, name = 'sample-photo.png') => file('photo', name, url)
  if (id.startsWith('voice')) { const b = hum(); return { a: { kind: 'audio', name: 'sample-recording.wav', url: URL.createObjectURL(b), size: b.size, type: b.type, isSample: true } } }
  if (id === 'signature-extraction') return { a: file('document', 'sample-letter.png', scenario === 'noSignature' ? blankPaper : letter) }
  if (id === 'signature-biometrics') return { a: file('signature', 'sample-signature.png', scenario === 'noSignature' ? blankPaper : signature(scenario === 'noMatch' ? 'budi' : 'sari', -3)), b: file('signature', 'sample-reference.png', signature('sari')) }
  if (id === 'face-matching') return { a: photo(portraits.sariId, 'sample-id-photo.png'), b: photo(scenario === 'noFaceB' ? emptyRoom : scenario === 'noMatch' ? portraits.man : portraits.sariCasual, 'sample-new-photo.png') }
  if (scenario === 'noFace') return { a: photo(emptyRoom) }
  if (id === 'image-enhancer' || id === 'image-quality-check') return { a: photo(await degrade(portraits.sariCasual), 'sample-low-quality.png') }
  if (id === 'encoding-converter') return { a: file('media', 'sample-photo.png', (await draw(portraits.sariId, 420)).c.toDataURL('image/png')) }
  return { a: photo(portraits.sariCasual) }
}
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
  const kinds: Partial<Record<ServiceId, [string, string]>> = { 'spoof-detection': ['live', 'copy'], 'face-liveness': ['live', 'copy'], 'deepfake-detection': ['original', 'edited'] }, two = kinds[id], seen: Record<string, number> = {}
  const named = (who: string, url: string) => file('photo', `${who}-${(seen[who] = (seen[who] ?? 0) + 1)}.png`, url)
  return [...album.map(([who, url], i) => named(two ? two[i % 5 < 3 ? 0 : 1] : id === 'face-matching' ? who : 'photo', url)), named(two ? two[0] : id === 'face-matching' ? 'room' : 'photo', emptyRoom)]
}
