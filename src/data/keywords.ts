import type { Place } from './services'

/** Other words people search for, in both languages. The names and explanations are searched too. */
export const keywords: Record<Place['id'], string> = {
  'full-check': 'complete whole entire all steps pipeline combined onboarding verify verification kyc ekyc selfie id card ktp crop quality live liveness pad spoof match identity lengkap semua langkah gabungan verifikasi swafoto identitas foto kualitas asli palsu cocok sekaligus',
  'face-matching': 'compare identity id card two many bulk batch zip photos same person banyak sekaligus ktp dua foto orang yang sama cocok',
  'face-search-inhouse': 'find who person is this duplicate company enroll siapa orang ini ganda daftar', 'face-search-external': 'find who person is this database siapa orang ini basis data',
  'face-detection': 'find crop cut out many bulk batch zip photos potong temukan banyak sekaligus foto', 'spoof-detection': 'fake screen printed print replay real live liveness mask selfie person photo many bulk batch zip banyak sekaligus foto orang palsu layar cetak topeng swafoto asli',
  'face-liveness': 'many bulk batch zip banyak sekaligus foto fake real live selfie threshold settings palsu asli ambang swafoto', 'face-attributes': 'age glasses hair usia kacamata rambut',
  'voice-liveness': 'fake real replay audio recording phone call sound palsu rekaman telepon', 'voice-biometrics': 'speaker compare recording penutur rekaman', 'voice-identification': 'speaker who recording penutur siapa rekaman',
  'signature-extraction': 'sign document paper contract scan cut out crop ttd dokumen kertas kontrak pindai', 'signature-biometrics': 'sign many bulk batch zip banyak sekaligus compare forged dokumen palsu',
  'nudity-detection': 'nude nudity porn nsfw unsafe image photo picture telanjang pornografi porno vulgar gambar foto tidak pantas', 'sensitive-crop': 'nude nudity porn nsfw hide image photo picture telanjang pornografi porno vulgar gambar foto sembunyikan', 'deepfake-detection': 'fake real edited altered photoshop ai deepfake photo picture many bulk batch zip buatan banyak sekaligus palsu suntingan editan foto gambar',
  'image-enhancer': 'sharpen sharp clearer improve quality blurry blurred dark photo picture tajam buram gelap foto gambar', 'image-cropper': 'trim cut photo picture potong foto gambar', 'image-quality-check': 'blurry blurred dark photo picture resolution cek buram gelap foto gambar resolusi',
  'encoding-converter': 'base64 convert file text konversi berkas teks', 'decision-model': 'rules question yes no aturan pertanyaan', 'signature-simulation': 'digital sign key ttd tanda tangan digital kunci', 'model-registry': 'version file upload list versi berkas unggah daftar',
}
