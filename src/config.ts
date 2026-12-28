import { version } from '../package.json'
import type { ServiceId, Text } from './data/services'

/** What the server calls it, and what people see. */
export type Named = [string, string | Text]

/** True in the build made with `npm run build:server`. */
const server = import.meta.env.VITE_API === 'server'

export const config = {
  productName: 'Bishop',
  version,
  server,
  /** Shows the Demo button, sample files and sign-in hint. Always off when connected to the server. */
  demo: !server,
  /** Optional features. Turn one off and its buttons, pages and menu items disappear. */
  features: { accessRequests: true },
  /** The largest file each kind of check takes. Keep them below the upload limit of your proxy. */
  limits: {
    image: { types: ['image/jpeg', 'image/png'], label: 'JPG, PNG', maxMb: 10 },
    audio: { types: ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/webm', 'video/webm'], label: 'WAV, MP3, OGG, WebM', maxMb: 25 },
    media: { types: ['image/', 'audio/', 'video/'], label: 'JPG, PNG, WAV, MP3, MP4, WebM', maxMb: 25 },
    /** For one version, all files together. */
    model: { extensions: ['.pt', '.pth', '.onnx', '.h5', '.keras', '.safetensors', '.bin', '.pkl', '.joblib', '.zip', '.tar', '.gz', '.tgz', '.json', '.txt', '.png', '.jpg', '.jpeg'], maxGb: 2, files: 20 },
    ask: { questions: 10, options: 10 }, batchFiles: 50, pairImages: 20, zipMb: 200, personPhotos: 5, personTags: 20, tagLength: 64,
  },
  /** Engines a person can choose between. Rename the labels to whatever your teams call them: plain text, or one for each language. */
  engines: {
    'face-matching': [['1', { en: 'Engine 1', id: 'Mesin 1' }], ['2', { en: 'Engine 2', id: 'Mesin 2' }], ['3', { en: 'Engine 3', id: 'Mesin 3' }]],
    'spoof-detection': [['1', { en: 'Engine 1', id: 'Mesin 1' }], ['2', { en: 'Engine 2', id: 'Mesin 2' }]],
    'deepfake-detection': [['1', { en: 'Engine 1', id: 'Mesin 1' }], ['2', { en: 'Engine 2', id: 'Mesin 2' }]],
  } as Partial<Record<ServiceId, Named[]>>,
  calibrations: [['a', { en: 'Calibration A', id: 'Kalibrasi A' }], ['b', { en: 'Calibration B', id: 'Kalibrasi B' }], ['c', { en: 'Calibration C', id: 'Kalibrasi C' }]] as Named[],
  /** The other settings of the liveness check. A list with one entry isn't shown. */
  livenessModels: [['1', 'Model 1'], ['2', 'Model 2']] as Named[],
  livenessPipelines: [['1', 'Pipeline 1'], ['2', 'Pipeline 2']] as Named[],
  /** Suggestions for the external search's category, spelled as that database knows them. People can always type another. */
  searchCategories: (server ? [] : ['customers', 'employees']) as string[],
  /** Which end of the voice liveness score means a live speaker. Leave it null until that's proven with known recordings: the page then says so. */
  voiceLiveEnd: null as 'high' | 'low' | null,
  /** Starting points for the sliders on the pages that compare many files. */
  pairThreshold: 0.7, livenessThreshold: 0.5,
  /** Where "no match" turns into "unclear" when every pair in a set is compared. Use the same value as the face engine does for two photos. */
  pairUnclear: 0.4,
  timeZone: 'Asia/Jakarta',
  timeZoneLabel: 'WIB',
}
