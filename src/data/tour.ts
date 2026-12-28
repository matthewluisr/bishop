import type { Place, ServiceId, SampleKind, Text } from './services'
const x = (en: string, id: string): Text => ({ en, id })

/** What has been added to Bishop. The start page offers each of these once, to people who can use it, and shows them around if they like. The newest come first. */
export const news: { id: string; place: Place['id'] }[] = [{ id: 'full-check', place: 'full-check' }]

/** The service that the first tour uses as an example is the first one of these that someone may use. The last one is open to everyone. */
export const firstTour: ServiceId[] = ['face-matching', 'spoof-detection', 'face-detection', 'deepfake-detection', 'signature-extraction', 'image-enhancer', 'voice-liveness', 'image-quality-check']
/** These have no example to run, so the tour only says what's where. */
export const onlyPoints: Place['id'][] = ['face-liveness', 'model-registry']
/** What the tour types into the search to find it. In both languages, that service has to be the first one that comes up. */
export const asks: Partial<Record<ServiceId, Text>> = {
  'face-matching': x('compare two photos', 'bandingkan dua foto'), 'spoof-detection': x('photo of a screen', 'foto dari layar'), 'face-detection': x('cut out the face', 'temukan wajah'), 'deepfake-detection': x('made by AI', 'dibuat oleh AI'),
  'signature-extraction': x('signature on a scan', 'tanda tangan di dokumen'), 'image-enhancer': x('sharpen a photo', 'pertajam foto'), 'voice-liveness': x('live speaker', 'penutur langsung'), 'image-quality-check': x('sharp enough', 'cukup tajam'),
}

type Said = [title: Text, body: Text]
/** What stands beside each stop. The first line of the first one says that people can do everything themselves. */
export const says = {
  search: [x('Find a service', 'Cari layanan'), x('Say what you have or what you need to know, in your own words. You can do each step yourself, or let Bishop do it.', 'Tulis apa yang Anda punya atau ingin ketahui, dengan kata-kata Anda sendiri. Setiap langkah dapat Anda lakukan sendiri, atau biarkan Bishop yang melakukannya.')],
  found: [x('What fits best comes first', 'Yang paling cocok di atas'), x('A service with a lock needs access, and you can ask for it right here.', 'Layanan bergembok memerlukan akses, dan Anda dapat memintanya langsung di sini.')],
  foundOpen: [x('What fits best comes first', 'Yang paling cocok di atas'), x('Enter opens the first one, and the arrow keys go to the others.', 'Tombol Enter membuka yang pertama, dan tombol panah berpindah ke yang lain.')],
  start: [x('Start the check', 'Mulai pemeriksaan'), x('Nothing goes to an engine until you press this. The Enter key works too.', 'Tidak ada yang dikirim ke mesin sebelum Anda menekan tombol ini. Tombol Enter juga berfungsi.')],
  startHere: [x('Start the check', 'Mulai pemeriksaan'), x('This one runs on your own computer, so nothing is sent. The Enter key works too.', 'Pemeriksaan ini berjalan di komputer Anda sendiri, jadi tidak ada yang dikirim. Tombol Enter juga berfungsi.')],
  startOther: [x('Then press this', 'Lalu tekan ini'), x('Nothing goes to an engine until you do. The Enter key works too.', 'Tidak ada yang dikirim ke mesin sebelum Anda menekannya. Tombol Enter juga berfungsi.')],
  startPlain: [x('Then press this', 'Lalu tekan ini'), x('Nothing happens until you do.', 'Tidak ada yang terjadi sebelum Anda menekannya.')],
  guide: [x('What does it mean?', 'Apa artinya?'), x('The guide opens beside the page, so everything stays where it is. It explains the result, and what it can’t tell you.', 'Panduan terbuka di samping halaman, jadi semuanya tetap di tempatnya. Isinya menjelaskan hasilnya, dan apa yang tidak dapat ditunjukkannya.')],
  guideFirst: [x('Need to know more?', 'Ingin tahu lebih banyak?'), x('The guide opens beside the page. You can take this tour again from there.', 'Panduan terbuka di samping halaman. Tur ini juga dapat diulang dari sana.')],
  sheet: [x('Keep the answer', 'Simpan jawabannya'), x('Bishop keeps no files and no answers. The result sheet puts this one on a page that you can print, save as a PDF or copy.', 'Bishop tidak menyimpan berkas maupun jawaban. Lembar hasil menyusun jawaban ini dalam satu halaman yang dapat Anda cetak, simpan sebagai PDF, atau salin.')],
  all: [x('Every service, from any page', 'Semua layanan, dari halaman mana pun'), x('They’re sorted by what they’re about. Start typing to narrow the list down.', 'Semuanya dikelompokkan menurut jenisnya. Ketik untuk mempersempit daftarnya.')],
  allLocked: [x('Every service, from any page', 'Semua layanan, dari halaman mana pun'), x('A lock means that you don’t have access yet. Choose the service and say what you need it for, and an administrator decides.', 'Gembok berarti Anda belum memiliki akses. Pilih layanannya dan jelaskan keperluan Anda, lalu administrator yang memutuskan.')],
  manage: [x('For administrators', 'Untuk administrator'), x('Only administrators see this part.', 'Hanya administrator yang melihat bagian ini.')],
  manageRequests: [x('For administrators', 'Untuk administrator'), x('Only administrators see this part. A yellow number means that people are waiting for your decision.', 'Hanya administrator yang melihat bagian ini. Angka kuning berarti ada yang menunggu keputusan Anda.')],
  account: [x('That’s it', 'Itu saja'), x('Your roles, signing out and this tour are in the menu under your name, so you can take the tour again whenever you like.', 'Peran Anda, tombol keluar, dan tur ini ada di menu di bawah nama Anda, jadi Anda dapat mengulang tur ini kapan saja.')],
  purpose: [x('', ''), x('This says what it’s for, when to use it and what it won’t tell you.', 'Di sini tertulis kegunaannya, kapan menggunakannya, dan yang tidak ditunjukkannya.')],
  engine: [x('Choose an engine', 'Pilih mesin'), x('Each one works in its own way. If you aren’t sure which one to use, keep the one that’s chosen.', 'Setiap mesin bekerja dengan caranya sendiri. Bila Anda tidak yakin, pakai yang sudah terpilih.')],
  rate: [x('Check the sample rate', 'Periksa laju sampelnya'), x('It has to be the rate the recording was made at. For a WAV file, Bishop finds that out by itself.', 'Harus sesuai dengan laju saat rekaman dibuat. Untuk berkas WAV, Bishop mengetahuinya sendiri.')],
  category: [x('Say where to search', 'Tentukan tempat mencari'), x('Type the category exactly as that database names it.', 'Ketik kategorinya, persis seperti namanya di basis data itu.')],
  questions: [x('Write your questions', 'Tulis pertanyaan Anda'), x('Ask what you want to know about the photo. The answer can be a yes or no, a choice from your own list or a score.', 'Tanyakan apa yang ingin Anda ketahui tentang fotonya. Jawabannya dapat berupa ya atau tidak, pilihan dari daftar Anda sendiri, atau skor.')],
  frame: [x('Choose the part you need', 'Pilih bagian yang diperlukan'), x('Drag the corners or move the whole box. The arrow keys work too.', 'Geser sudutnya atau pindahkan seluruh kotaknya. Tombol panah juga berfungsi.')],
  photos: [x('Add your photos', 'Tambahkan foto Anda'), x('Take photos that you already know are live or fake. Every one goes through each calibration you choose, so you can see which setting gets them right.', 'Gunakan foto yang sudah Anda ketahui asli atau palsu. Semuanya melewati setiap kalibrasi yang Anda pilih, sehingga terlihat pengaturan mana yang menilainya dengan benar.')],
  models: [x('Every model has versions', 'Setiap model memiliki versi'), x('Choose a model to see them. The label says which version is in use.', 'Pilih model untuk melihatnya. Labelnya menunjukkan versi yang dipakai.')],
  add: [x('Add a version', 'Tambah versi'), x('Upload the files here. A new version isn’t used until someone else has approved it.', 'Unggah berkasnya di sini. Versi baru tidak dipakai sebelum disetujui orang lain.')],
  again: [x('Now it’s your turn', 'Sekarang giliran Anda'), x('Choose “Start over” and add a file of your own.', 'Pilih “Mulai dari awal” dan tambahkan berkas Anda sendiri.')],
  // The full check
  whole: [x('One photo, four checks', 'Satu foto, empat pemeriksaan'), x('Add the photo you want to check, and a second one to compare it with. For now, take the example: these people don’t exist, and nothing is sent.', 'Tambahkan foto yang ingin Anda periksa, dan foto kedua sebagai pembanding. Untuk sekarang, pakai contohnya: orang-orangnya rekaan, dan tidak ada yang dikirim.')],
  wholeStart: [x('It goes on by itself', 'Berjalan dengan sendirinya'), x('One step after the other, and it stops at the first one that doesn’t pass.', 'Langkah demi langkah, dan berhenti di langkah pertama yang tidak lolos.')],
  wholeStartAll: [x('It goes on by itself', 'Berjalan dengan sendirinya'), x('One step after the other, and each one gets what it needs from the ones before it.', 'Langkah demi langkah, dan setiap langkah menerima yang diperlukan dari langkah sebelumnya.')],
  board: [x('Every step has its own answer', 'Setiap langkah punya jawabannya sendiri'), x('Blue passed, red didn’t, and yellow needs a person to look. The bishop stands where the check ended.', 'Biru berarti lolos, oranye tidak, dan kuning perlu dilihat seseorang. Gajah catur berdiri di tempat pemeriksaan berakhir.')],
  settings: [x('Set it up your way', 'Atur sesuai kebutuhan Anda'), x('Choose what each step gets to see, which engine it uses and how the quality is checked.', 'Pilih apa yang diterima setiap langkah, mesin yang dipakai, dan cara memeriksa kualitasnya.')],
} satisfies Record<string, Said>

/** Adding a file, by what kind it is. `two` is for a pair of photos. */
export const files: Partial<Record<SampleKind | 'two', Said>> = {
  photo: [x('Add a photo', 'Tambahkan foto'), x('Drop it anywhere on the page, paste it or choose it. For now, take the example: the person in it doesn’t exist, and nothing is sent.', 'Lepaskan di mana saja pada halaman, tempel, atau pilih fotonya. Untuk sekarang, pakai contohnya: hanya gambar rekaan, dan tidak ada yang dikirim.')],
  two: [x('Add two photos', 'Tambahkan dua foto'), x('Drop them anywhere on the page, paste them or choose them. For now, take the example: these people don’t exist, and nothing is sent.', 'Lepaskan di mana saja pada halaman, tempel, atau pilih fotonya. Untuk sekarang, pakai contohnya: orang-orangnya rekaan, dan tidak ada yang dikirim.')],
  audio: [x('Add a recording', 'Tambahkan rekaman'), x('Drop it anywhere on the page, paste it or choose it. For now, take the example: a sentence spoken by a computer, and nothing is sent.', 'Lepaskan di mana saja pada halaman, tempel, atau pilih rekamannya. Untuk sekarang, pakai contohnya: satu kalimat yang diucapkan komputer, dan tidak ada yang dikirim.')],
  document: [x('Add a scan', 'Tambahkan hasil pindai'), x('Drop it anywhere on the page, paste it or choose it. For now, take the example: a made-up letter, and nothing is sent.', 'Lepaskan di mana saja pada halaman, tempel, atau pilih berkasnya. Untuk sekarang, pakai contohnya: surat rekaan, dan tidak ada yang dikirim.')],
  media: [x('Add a file', 'Tambahkan berkas'), x('Drop it anywhere on the page, paste it or choose it. For now, take the example. Any file you add stays on your computer.', 'Lepaskan di mana saja pada halaman, tempel, atau pilih berkasnya. Untuk sekarang, pakai contohnya. Berkas apa pun yang Anda tambahkan tetap di komputer Anda.')],
}

/** More than one way of working, by what the other way is. `{n}` is how many files go at once. */
export const ways: Record<'pairs' | 'many' | 'people', Said> = {
  pairs: [x('Two photos, or a whole set', 'Dua foto, atau satu kumpulan'), x('Compare two photos, or every pair in a set to find out whether anyone appears twice.', 'Bandingkan dua foto, atau semua pasangan dalam satu kumpulan untuk mengetahui apakah ada orang yang muncul dua kali.')],
  many: [x('One photo, or many', 'Satu foto, atau banyak'), x('Check one photo, or up to {n} at once with all the answers in one list.', 'Periksa satu foto, atau hingga {n} sekaligus dengan semua jawaban dalam satu daftar.')],
  people: [x('Search, or look after the list', 'Mencari, atau mengelola daftar'), x('Search for a face, or add the people who can be found.', 'Cari wajah, atau tambahkan orang yang dapat ditemukan.')],
}

/** Reading the answer. The colors come first where an answer has one. */
const colors = x('It’s in words first. Blue means yes, red means no and yellow means that a person needs to look.', 'Jawabannya berupa kata-kata lebih dulu. Biru berarti ya, merah berarti tidak, dan kuning berarti perlu dilihat seseorang.')
const and = (more: Text): Text => x(`${colors.en} ${more.en}`, `${colors.id} ${more.id}`)
const read = x('Read the answer', 'Baca jawabannya'), get = x('What you get', 'Yang Anda dapatkan')
export const readFirst: Said = [read, and(x('The decision stays yours.', 'Keputusan tetap di tangan Anda.'))]
/** What it's about: the words and what stands `below` them, the words and the photo `beside` them, or those two with the buttons that come `next`. */
export const reads: Partial<Record<Place['id'], { about: 'below' | 'beside' | 'next'; says: Said }>> = {
  'face-matching': { about: 'beside', says: [read, and(x('The score runs from 0 to 1, and from 0.70 up it’s likely the same person.', 'Skor berkisar dari 0 sampai 1, dan mulai 0,70 kemungkinan orangnya sama.'))] },
  'face-search-inhouse': { about: 'below', says: [read, x('The people who look most alike come first. The first one isn’t necessarily the right one, so compare them yourself.', 'Yang paling mirip ada di urutan teratas. Urutan pertama belum tentu benar, jadi bandingkan sendiri.')] },
  'face-search-external': { about: 'below', says: [read, x('The people who look most alike come first. The first one isn’t necessarily the right one, so compare them yourself.', 'Yang paling mirip ada di urutan teratas. Urutan pertama belum tentu benar, jadi bandingkan sendiri.')] },
  'face-detection': { about: 'below', says: [get, x('The face on its own, ready to download. If a photo shows more than one person, only the first face is cropped.', 'Wajahnya saja, siap diunduh. Bila foto berisi beberapa orang, hanya wajah pertama yang dipotong.')] },
  'spoof-detection': { about: 'below', says: [read, and(x('A number says how sure the engine is, not that it’s right.', 'Angka menunjukkan seberapa yakin mesin, bukan bahwa mesin itu benar.'))] },
  'voice-liveness': { about: 'below', says: [read, x('You get a score from 0 to 1. No threshold has been agreed on yet, so compare it with recordings whose origin you know.', 'Anda mendapat skor dari 0 sampai 1. Belum ada ambang yang disepakati, jadi bandingkan dengan rekaman yang sudah Anda ketahui asalnya.')] },
  'signature-extraction': { about: 'below', says: [get, x('The signature on its own, ready to download. It doesn’t tell you who signed.', 'Tanda tangannya saja, siap diunduh. Hasil ini tidak menunjukkan siapa yang menandatangani.')] },
  'nudity-detection': { about: 'beside', says: [read, and(x('The photo stays hidden until you choose to look.', 'Foto tetap disembunyikan sampai Anda memilih melihatnya.'))] },
  'sensitive-crop': { about: 'below', says: [get, x('The part that was flagged. It stays hidden until you choose to look.', 'Bagian yang ditandai. Bagian ini tetap disembunyikan sampai Anda memilih melihatnya.')] },
  'deepfake-detection': { about: 'below', says: [read, and(x('This photo really was made with AI. The other answer, “No sign of editing”, doesn’t prove that a photo is original.', 'Foto ini memang dibuat dengan AI. Jawaban lainnya, “Tidak ada tanda pengeditan”, tidak membuktikan bahwa fotonya asli.'))] },
  'image-enhancer': { about: 'next', says: [get, x('Move the line to see before and after. Keep the original: some of the new detail is estimated.', 'Geser garisnya untuk melihat sebelum dan sesudah. Simpan aslinya: sebagian detail baru adalah perkiraan.')] },
  'image-quality-check': { about: 'below', says: [read, and(x('Each line says what’s fine and what isn’t, and what to do about it.', 'Setiap baris menunjukkan mana yang sudah baik, mana yang belum, dan apa yang perlu dilakukan.'))] },
  'decision-model': { about: 'below', says: [read, x('Each question has its own answer. A high number means that the model is sure, not that it’s right.', 'Setiap pertanyaan memiliki jawabannya sendiri. Angka tinggi berarti model yakin, bukan berarti benar.')] },
  'image-cropper': { about: 'next', says: [get, x('Download the part you need, or adjust the box. The photo never leaves your computer.', 'Unduh bagian yang Anda perlukan, atau sesuaikan kotaknya. Foto tidak pernah keluar dari komputer Anda.')] },
  'encoding-converter': { about: 'below', says: [get, x('Copy the text and paste it where you need it. It isn’t encrypted: anyone who has it can open the file.', 'Salin teksnya, lalu tempel di tempat yang memerlukannya. Teks ini tidak dienkripsi: siapa pun yang memilikinya dapat membuka berkasnya.')] },
  'signature-simulation': { about: 'below', says: [get, x('Copy what you need for your test. Treat the secret like a password, even here.', 'Salin yang Anda perlukan untuk pengujian. Perlakukan kunci rahasia seperti kata sandi, juga di sini.')] },
}
