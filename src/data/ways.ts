import type { Key } from '../i18n/dict'
import type { ServiceId } from './services'

export type Way = 'one' | 'many' | 'pairs' | 'people'
/** What the button says that starts a check with one file, or one pair. */
export const starts: Partial<Record<ServiceId, Key>> = {
  'face-matching': 'runMatch', 'face-search-inhouse': 'runSearch', 'face-search-external': 'runSearch', 'face-detection': 'runDetect', 'face-attributes': 'runCheck', 'spoof-detection': 'runCheck',
  'voice-liveness': 'runCheck', 'voice-biometrics': 'runMatch', 'voice-identification': 'runSearch', 'signature-extraction': 'runExtract', 'signature-biometrics': 'runMatch', 'nudity-detection': 'runCheck', 'sensitive-crop': 'runCrop',
  'deepfake-detection': 'runCheck', 'signature-simulation': 'runSign', 'image-enhancer': 'runEnhance', 'image-quality-check': 'runCheck', 'image-cropper': 'runCrop', 'encoding-converter': 'runConvert', 'decision-model': 'runAsk',
}
/** Services with more than one way of working, and what each way is called. */
export const ways: Partial<Record<ServiceId, [Way, Key][]>> = {
  'face-matching': [['one', 'twoPhotos'], ['pairs', 'everyPair']], 'face-search-inhouse': [['one', 'runSearch'], ['people', 'people']],
  'face-detection': [['one', 'onePhoto'], ['many', 'manyPhotos']], 'spoof-detection': [['one', 'onePhoto'], ['many', 'manyPhotos']], 'deepfake-detection': [['one', 'onePhoto'], ['many', 'manyPhotos']],
  'signature-biometrics': [['one', 'single'], ['many', 'batch']],
}
