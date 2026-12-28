import type { Sample } from '../../api'
import type { ServiceId } from '../../data/services'
import type { Key } from '../../i18n'

export interface Spec { slots: { id: 'a' | 'b'; kind: Sample['kind']; label: Key }[]; options?: 'category' | 'speaker' | 'rate' }
const photo = { id: 'a', kind: 'photo', label: 'photo' } as const, audio = { id: 'a', kind: 'audio', label: 'recording' } as const
/** What the pages for checking one thing take. */
export const specs: Partial<Record<ServiceId, Spec>> = {
  'face-matching': { slots: [{ id: 'a', kind: 'photo', label: 'imageA' }, { id: 'b', kind: 'photo', label: 'imageB' }] },
  'face-search-inhouse': { slots: [photo] }, 'face-search-external': { slots: [photo], options: 'category' },
  'face-detection': { slots: [photo] }, 'face-attributes': { slots: [photo] }, 'spoof-detection': { slots: [photo] },
  'voice-liveness': { slots: [audio], options: 'rate' }, 'voice-biometrics': { slots: [audio], options: 'speaker' }, 'voice-identification': { slots: [audio] },
  'signature-extraction': { slots: [{ id: 'a', kind: 'document', label: 'document' }] },
  'signature-biometrics': { slots: [{ id: 'a', kind: 'signature', label: 'signature' }, { id: 'b', kind: 'signature', label: 'reference' }] },
  'nudity-detection': { slots: [photo] }, 'sensitive-crop': { slots: [photo] }, 'deepfake-detection': { slots: [photo] },
  'signature-simulation': { slots: [photo] },
  'image-enhancer': { slots: [photo] }, 'image-quality-check': { slots: [photo] },
}
