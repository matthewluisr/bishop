export type Lang = 'en' | 'id'
export type Text = Record<Lang, string>
export type SampleKind = 'photo' | 'audio' | 'document' | 'signature' | 'media' | 'text' | 'model'
export type ServiceId =
  | 'face-matching' | 'face-search-inhouse' | 'face-search-external' | 'face-detection' | 'spoof-detection' | 'face-liveness' | 'face-attributes'
  | 'voice-liveness' | 'voice-biometrics' | 'voice-identification' | 'signature-extraction' | 'signature-biometrics'
  | 'nudity-detection' | 'sensitive-crop' | 'deepfake-detection'
  | 'image-cropper' | 'image-enhancer' | 'image-quality-check' | 'encoding-converter'
  | 'decision-model' | 'signature-simulation' | 'model-registry'
export type CategoryId = 'face' | 'voice' | 'signature' | 'screening' | 'image' | 'models'

export interface Service {
  id: ServiceId
  category: CategoryId
  accepts: SampleKind[]
  name: Text
  description: Text
  /** False until an engine exists for it. Its screen is ready, but nobody sees it. */
  connected: boolean
  /** Browser tools run on the person's own computer and are open to everyone who signs in. The quality check also asks two engines, if the person may use them: see `lib/quality.ts`. */
  runsIn: 'engine' | 'browser'
}

/** Runs a few services one after the other. It isn't one itself: every step keeps its own access and its own place in the activity log, and the server doesn't know about it. */
export type Place = Omit<Service, 'id'> & { id: ServiceId | 'full-check' }
export const full: Place = {
  id: 'full-check', category: 'face', accepts: ['photo'], connected: true, runsIn: 'engine',
  name: { en: 'Full face check', id: 'Pemeriksaan wajah lengkap' },
  description: { en: 'Take one photo through detection, quality, live person and matching in one go', id: 'Bawa satu foto melalui deteksi, kualitas, keaslian, dan pencocokan sekaligus' },
}
/** The engines behind its steps. It's offered as long as one of them is. */
export const fullNeeds: ServiceId[] = ['face-detection', 'spoof-detection', 'face-matching']
export const pathOf = (x: Pick<Place, 'id'>) => (x.id === 'full-check' ? '/full-check' : `/s/${x.id}`)

export const categories: { id: CategoryId; name: Text; about: Text }[] = [
  { id: 'face', name: { en: 'Face', id: 'Wajah' }, about: { en: 'Compare faces, look for one among the people on file, or tell a live person from a photo of a photo.', id: 'Bandingkan wajah, cari satu wajah di antara orang terdaftar, atau bedakan orang sungguhan dari cetakan foto atau layar.' } },
  { id: 'voice', name: { en: 'Voice', id: 'Suara' }, about: { en: 'Look for signs that a voice was played back or made by a computer.', id: 'Cari tanda bahwa suara diputar ulang atau dibuat oleh komputer.' } },
  { id: 'signature', name: { en: 'Signature', id: 'Tanda tangan' }, about: { en: 'Get a signature on its own, without the page around it.', id: 'Ambil tanda tangan saja, tanpa halaman di sekitarnya.' } },
  { id: 'screening', name: { en: 'Content screening', id: 'Penyaringan konten' }, about: { en: 'Flag explicit or edited images before anyone has to look at them.', id: 'Tandai gambar yang eksplisit atau diedit sebelum ada yang perlu melihatnya.' } },
  { id: 'image', name: { en: 'File tools', id: 'Alat berkas' }, about: { en: 'Get an image ready for a check, or turn a file into Base64 text.', id: 'Siapkan gambar untuk diperiksa, atau ubah berkas menjadi teks Base64.' } },
  { id: 'models', name: { en: 'Model tools', id: 'Alat model' }, about: { en: 'Test and manage the models behind the checks.', id: 'Uji dan kelola model di balik setiap pemeriksaan.' } },
]

const s = (id: ServiceId, category: CategoryId, accepts: SampleKind[], name: [string, string], description: [string, string], more: Partial<Service> = {}): Service =>
  ({ id, category, accepts, name: { en: name[0], id: name[1] }, description: { en: description[0], id: description[1] }, connected: true, runsIn: 'engine', ...more })
const later = { connected: false }, browser = { runsIn: 'browser' } as const

export const services: Service[] = [
  s('face-matching', 'face', ['photo'], ['Face matching', 'Pencocokan wajah'], ['Compare two photos, or every pair in a set', 'Bandingkan dua foto, atau setiap pasangan dalam satu kumpulan']),
  s('face-search-inhouse', 'face', ['photo'], ['In-house face search', 'Pencarian wajah internal'], ['Look for a face among enrolled people, and manage who is enrolled', 'Cari wajah di antara orang terdaftar, dan kelola siapa yang terdaftar']),
  s('face-search-external', 'face', ['photo'], ['External face search', 'Pencarian wajah eksternal'], ['Look for a face in a category of the external database', 'Cari wajah dalam kategori di basis data eksternal']),
  s('face-detection', 'face', ['photo'], ['Face detection', 'Deteksi wajah'], ['Find the face in a photo and crop it', 'Temukan wajah di foto lalu potong']),
  s('spoof-detection', 'face', ['photo'], ['Spoof detection', 'Deteksi pemalsuan wajah'], ['Check whether a photo shows a live person', 'Periksa apakah foto menampilkan orang sungguhan']),
  s('face-liveness', 'face', ['photo'], ['Liveness comparison', 'Perbandingan liveness'], ['Run photos through several liveness settings at once', 'Periksa foto dengan beberapa pengaturan liveness sekaligus']),
  s('face-attributes', 'face', ['photo'], ['Face attributes', 'Atribut wajah'], ['Describe the visible features of a face', 'Uraikan ciri wajah yang terlihat'], later),
  s('voice-liveness', 'voice', ['audio'], ['Voice liveness', 'Liveness suara'], ['Check whether a recording is of a live speaker', 'Periksa apakah rekaman berasal dari penutur langsung']),
  s('voice-biometrics', 'voice', ['audio'], ['Voice verification', 'Verifikasi suara'], ['Check a recording against one enrolled voice', 'Cocokkan rekaman dengan satu suara terdaftar'], later),
  s('voice-identification', 'voice', ['audio'], ['Voice identification', 'Identifikasi suara'], ['Find which enrolled speaker is in a recording', 'Temukan penutur terdaftar dalam sebuah rekaman'], later),
  s('signature-extraction', 'signature', ['document'], ['Signature extraction', 'Ekstraksi tanda tangan'], ['Lift the signature off a scanned document', 'Ambil tanda tangan dari dokumen hasil pindai']),
  s('signature-biometrics', 'signature', ['signature'], ['Signature check', 'Pemeriksaan tanda tangan'], ['Compare a signature with a reference', 'Bandingkan tanda tangan dengan acuan'], later),
  s('nudity-detection', 'screening', ['photo'], ['Explicit content', 'Konten eksplisit'], ['Flag explicit images without displaying them', 'Tandai gambar eksplisit tanpa menampilkannya']),
  s('sensitive-crop', 'screening', ['photo'], ['Sensitive area crop', 'Potongan area sensitif'], ['Crop an image to the area flagged as sensitive', 'Ambil hanya area gambar yang ditandai sensitif']),
  s('deepfake-detection', 'screening', ['photo'], ['Manipulated media', 'Media hasil manipulasi'], ['Check whether an image was altered or made by AI', 'Periksa apakah gambar diubah atau dibuat oleh AI']),
  s('image-enhancer', 'image', ['photo'], ['Enhance', 'Perjelas'], ['Sharpen and clean up a poor-quality image', 'Pertajam dan bersihkan gambar berkualitas rendah']),
  s('image-cropper', 'image', ['photo'], ['Crop', 'Potong'], ['Cut an image down to the part you need', 'Potong gambar agar tersisa bagian yang diperlukan'], browser),
  s('image-quality-check', 'image', ['photo'], ['Quality check', 'Pemeriksaan kualitas'], ['See if the face in a photo is large, sharp and bright enough', 'Lihat apakah wajah di foto cukup besar, tajam, dan terang'], browser),
  s('encoding-converter', 'image', ['media', 'text'], ['File to text code', 'Berkas ke kode teks'], ['Turn an image, recording or video into text, or back again', 'Ubah gambar, rekaman, atau video menjadi teks, atau sebaliknya'], browser),
  s('decision-model', 'models', ['photo'], ['Decision model test', 'Uji model keputusan'], ['Ask the decision model questions about a photo', 'Ajukan pertanyaan tentang sebuah foto kepada model keputusan']),
  s('signature-simulation', 'models', ['photo'], ['Signature simulation', 'Simulasi tanda tangan'], ['Generate a digital test signature for a photo', 'Buat tanda tangan digital uji untuk sebuah foto']),
  s('model-registry', 'models', ['model'], ['Model registry', 'Registri model'], ['Store model files, and choose which version is in use', 'Simpan berkas model dan tentukan versi yang dipakai']),
]
export const serviceById = (id: string) => services.find(x => x.id === id)
/** Everything that could be offered today, before roles and switches are applied. */
export const connected = services.filter(x => x.connected)
export const openToAll = services.filter(x => x.runsIn === 'browser').map(x => x.id)
