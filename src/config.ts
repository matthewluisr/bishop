import { version } from '../package.json'
import type { ServiceId, Text } from './data/services'

/** What the server calls it, and what people see. */
export type Named = [string, string | Text]

/** True in the build made with `npm run build:server`. */
const server = import.meta.env.VITE_API === 'server'
/** Optional features. Turn one off and its buttons, pages and menu items disappear. `tour` is the offer to show people around, with the examples that go with it. */
const features = { accessRequests: true, tour: true }

export const config = {
  productName: 'Bishop',
  version,
  server,
  /** Shows the Demo button, sample files and sign-in hint. Always off when connected to the server. */
  demo: !server,
  features,
  /** Whether check pages offer an example. The demo needs them anyway. */
  examples: !server || features.tour,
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
  /**
   * The full face check, unless someone changes it there. `gets` says whether a step sees only the cut-out face or the photo as it was taken: the edges of a print or a screen give it away, so the live-person step gets all of it.
   * `quality` is for the Quality check page too. With `ask`, the decision model answers the questions, for everyone who can use it, and the others have the photo measured on their own computer. With `measure`, that's how it goes for everyone.
   * `askIn` is the language the standard questions go to the model in, whichever one the page is in. That way the same photo gets the same answer for everyone.
   * Yes has to mean that the photo is good, `name` is the short form for the full check's narrow columns, and `fix` says what to do about a no. `smallestFace` is the least a cut-out face may measure on its short side, in pixels, and `smallestPhoto` the same for a whole photo.
   */
  full: {
    quality: 'ask' as 'measure' | 'ask', askIn: 'en' as 'en' | 'id', stops: true, gets: { quality: 'face', live: 'photo', match: 'face' } as Record<'quality' | 'live' | 'match', 'face' | 'photo'>, smallestFace: 112, smallestPhoto: 480,
    questions: [
      { en: 'Is the whole face visible, from the front?', id: 'Apakah seluruh wajah terlihat dari depan?', name: { en: 'Whole face, from the front', id: 'Wajah utuh dari depan' }, fix: { en: 'Have the person look straight at the camera, with the whole face in view.', id: 'Minta orangnya menghadap lurus ke kamera, dengan seluruh wajah terlihat.' } },
      { en: 'Is the face sharp and evenly lit?', id: 'Apakah wajah tajam dan pencahayaannya merata?', name: { en: 'Sharp and evenly lit', id: 'Tajam, cahaya merata' }, fix: { en: 'Hold the camera still, and use even light.', id: 'Tahan kamera agar stabil, dan gunakan cahaya merata.' } },
      { en: 'Is the face free of sunglasses and a mask?', id: 'Apakah wajah tidak tertutup kacamata hitam atau masker?', name: { en: 'No sunglasses or mask', id: 'Tanpa kacamata hitam/masker' }, fix: { en: 'Have the person take off sunglasses or a mask.', id: 'Minta orangnya melepas kacamata hitam atau masker.' } },
    ] as (Text & { name: Text; fix: Text })[], mostQuestions: 5,
  },
  timeZone: 'Asia/Jakarta',
  timeZoneLabel: 'WIB',
}
