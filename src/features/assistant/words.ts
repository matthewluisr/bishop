import { config } from '../../config'
import { openToAll, serviceById, type SampleKind, type ServiceId, type Text } from '../../data/services'
import { NEAR } from '../../lib/scores'
import { called, d, nameOf, pageById, places, x, type PageId, type PlaceId, type SitePage } from './places'

/** Words people ask about. Everything here is on the site already or follows from its settings, so an answer never says more than a page does. */
export interface Word { name: Text; text: Text; /** Where it is, for a page that has it. */ place?: PlaceId; /** What to write beside it. The assistant doesn't see results, so this has to be true for each of them. */ note?: Text; /** The page that says more. */ page?: PageId }
const { image, audio, batchFiles, pairImages, zipMb, personPhotos } = config.limits
const comma = (n: number, digits: number) => n.toFixed(digits).replace('.', ',')
/** The name of a service or a button, in bold. The panel turns it into a link. */
const b = (t: Text): Text => x(`**${t.en}**`, `**${t.id}**`), s = (id: ServiceId) => b(nameOf(id))
const spoof = s('spoof-detection'), voice = s('voice-liveness'), compare = s('face-liveness'), convert = s('encoding-converter'), people = s('face-search-inhouse'), read = b(d('howToRead')), sheet = b(d('sheet')), ask = b(d('requestAccess')), test = b(d('testMark')), csv = b(d('exportCsv')), face = b(d('faceMenu')), about = b(d('about')), enrolled = b(d('people'))

/** The services that never send a file anywhere, as a list. */
const own = (tongue: 'en-GB' | 'id') => new Intl.ListFormat(tongue).format(openToAll.filter(id => id !== 'image-quality-check').map(id => s(id)[tongue === 'id' ? 'id' : 'en']))

export const words = {
  unclear: { name: d('b_inconclusive'), place: 'answer', note: x('When it’s unclear, the line under the answer says what you can try.', 'Jika belum jelas, baris di bawah jawaban menjelaskan apa yang dapat dicoba.'), text: x(
    `**Unclear** means that the score lies between two limits, so the engine can’t say either way. For two photos, that’s from ${config.pairUnclear.toFixed(2)} to just under ${config.pairThreshold.toFixed(2)}. Compare the photos yourself, or ask a colleague to look.`,
    `**Belum jelas** berarti skornya berada di antara dua batas, sehingga mesin tidak dapat memastikan. Untuk dua foto, itu dari ${comma(config.pairUnclear, 2)} sampai sedikit di bawah ${comma(config.pairThreshold, 2)}. Bandingkan sendiri kedua fotonya, atau minta rekan ikut melihat.`) },
  score: { name: d('scoreShort'), place: 'answer', text: x(
    `A score runs from 0 to 1 and says how sure the engine is, not that it’s right. What a high score means differs for each service and engine, and ${read.en} explains it.`,
    `Skor berkisar dari 0 sampai 1 dan menunjukkan seberapa yakin mesinnya, bukan bahwa jawabannya benar. Arti skor yang tinggi berbeda untuk setiap layanan dan mesin, dan ${read.id} menjelaskannya.`) },
  threshold: { name: d('threshold'), place: 'threshold', text: x(
    'The threshold is the score where a result changes from one answer to the other. After checking many files, you can drag the chess piece to try a stricter or looser one. That only shows what would change: the engine’s own results stay as they are.',
    'Ambang adalah skor tempat hasil berubah dari satu jawaban ke jawaban lain. Setelah memeriksa banyak berkas, Anda dapat menggeser buah catur untuk mencoba ambang yang lebih ketat atau lebih longgar. Itu hanya menunjukkan apa yang akan berubah: hasil dari mesin tetap sama.') },
  'close-call': { name: d('closeCall'), text: x(
    `A close call is a score within ${NEAR.toFixed(2)} of the threshold, where a small change would flip the answer. Look at those yourself first.`,
    `Hasil dekat ambang adalah skor yang berjarak paling jauh ${comma(NEAR, 2)} dari ambang, sehingga perubahan kecil akan membalik jawabannya. Periksa sendiri hasil ini lebih dulu.`) },
  'right-answers': { name: d('testMark'), place: 'right-answers', text: x(
    `If you already know the right answers for a set of photos, add them under ${test.en}. Bishop then counts how many mistakes each threshold would make.`,
    `Bila Anda sudah tahu jawaban yang benar untuk sekumpulan foto, tambahkan di bagian ${test.id}. Bishop lalu menghitung jumlah kesalahan pada setiap ambang.`) },
  liveness: { name: x('Liveness', 'Liveness'), text: x(
    `Liveness means that a real person was there when the photo or recording was made, and not a print, a screen or a playback. ${spoof.en} looks for that in photos, and ${voice.en} in recordings.`,
    `Liveness berarti orangnya benar-benar hadir saat foto atau rekaman dibuat, bukan cetakan, layar, atau rekaman yang diputar ulang. ${spoof.id} memeriksanya pada foto, dan ${voice.id} pada rekaman.`) },
  engine: { name: d('engine'), place: 'engine', text: x(
    'An engine is the model that does the check. Where a service has more than one, you choose before you start, and the answer says which one it came from. If you’re not sure which to use, try them on files whose answer you already know.',
    'Mesin adalah model yang melakukan pemeriksaan. Bila sebuah layanan memiliki lebih dari satu, Anda memilihnya sebelum mulai, dan jawabannya menyebutkan mesin yang dipakai. Bila belum yakin mana yang sebaiknya dipakai, cobalah semuanya dengan berkas yang jawabannya sudah Anda ketahui.') },
  calibration: { name: d('calibration'), place: 'calibrations', text: x(
    `A calibration is one setting of the liveness engine. ${compare.en} runs the same photos through each one you pick, so you can see which works best.`,
    `Kalibrasi adalah satu pengaturan mesin liveness. ${compare.id} memeriksa foto yang sama dengan setiap kalibrasi yang Anda pilih, sehingga terlihat mana yang paling tepat.`) },
  'sample-rate': { name: d('sampleRate'), place: 'sample-rate', text: x(
    'The sample rate says how finely a recording was made: 16 kHz for most recordings, 8 kHz for phone calls. The wrong one gives a misleading score. For a WAV file, Bishop finds it by itself.',
    'Laju sampel menunjukkan seberapa rinci rekaman dibuat: 16 kHz untuk kebanyakan rekaman, 8 kHz untuk panggilan telepon. Laju yang salah menghasilkan skor yang menyesatkan. Untuk berkas WAV, Bishop menemukannya sendiri.') },
  base64: { name: x('Base64', 'Base64'), page: 'encoding-converter', text: x(
    `Base64 is a way to write a file as plain text, for systems that only take text. ${convert.en} turns a file into Base64, or back again.`,
    `Base64 adalah cara menuliskan berkas sebagai teks biasa, untuk sistem yang hanya menerima teks. ${convert.id} mengubah berkas menjadi Base64, atau sebaliknya.`) },
  files: { name: x('Files and sizes', 'Jenis dan ukuran berkas'), text: x(
    `Photos can be JPG or PNG, up to ${image.maxMb} MB each, and recordings ${audio.label.replace(/, (\w+)$/, ' or $1')}, up to ${audio.maxMb} MB. You can check up to ${batchFiles} photos at once, or compare every pair among ${pairImages}. A ZIP can be up to ${zipMb} MB. A folder doesn’t work as it is: select the photos in it, or make a ZIP of it first.`,
    `Foto dapat berupa JPG atau PNG, maksimal ${image.maxMb} MB per foto, dan rekaman ${audio.label.replace(/, (\w+)$/, ', atau $1')}, maksimal ${audio.maxMb} MB. Anda dapat memeriksa hingga ${batchFiles} foto sekaligus, atau membandingkan setiap pasangan di antara ${pairImages} foto. Ukuran ZIP maksimal ${zipMb} MB. Folder tidak dapat langsung dipakai: pilih foto di dalamnya, atau jadikan ZIP terlebih dahulu.`) },
  kept: { name: x('What Bishop keeps', 'Yang disimpan Bishop'), page: 'about', text: x(
    `Bishop doesn’t keep the files you check or the answers you get. The activity log does record who used which service, when, and whether it worked. To keep an answer yourself, choose ${sheet.en}.`,
    `Bishop tidak menyimpan berkas yang Anda periksa atau jawaban yang Anda dapat. Log aktivitas tetap mencatat siapa yang memakai layanan apa, kapan, dan apakah berhasil. Untuk menyimpan jawaban sendiri, pilih ${sheet.id}.`) },
  sent: { name: x('Where files go', 'Ke mana berkas dikirim'), page: 'about', text: x(
    `Most services send your file to an engine, which does the check. Only ${own('en-GB')} always work on your own computer. ${s('image-quality-check').en} does too, unless you can use face detection or the decision model: then your photo goes there. Bishop doesn’t keep the files you check, only the people you enroll for face search and the models you add to the registry.`,
    `Kebanyakan layanan mengirim berkas Anda ke mesin yang memeriksanya. Hanya ${own('id')} yang selalu bekerja di komputer Anda sendiri. ${s('image-quality-check').id} juga, kecuali Anda dapat memakai deteksi wajah atau model keputusan: foto Anda lalu dikirim ke sana. Bishop tidak menyimpan berkas yang Anda periksa, hanya orang yang Anda daftarkan untuk pencarian wajah dan model yang Anda tambahkan ke registri.`) },
  chat: { name: x('This conversation', 'Percakapan ini'), text: x(
    'Bishop doesn’t keep this conversation. It’s gone once you close the tab, sign out or start a new one, and only the company’s own language model reads it.',
    'Bishop tidak menyimpan percakapan ini. Percakapan hilang begitu Anda menutup tab, keluar, atau memulai percakapan baru, dan hanya dibaca oleh model bahasa milik perusahaan.') },
  zoom: { name: x('Text size', 'Ukuran teks'), text: x(
    'Your browser sets the size of the text: hold **Ctrl** and press **+** or **-**. **Ctrl** and **0** brings it back to normal.',
    'Ukuran teks diatur oleh browser: tahan **Ctrl**, lalu tekan **+** atau **-**. **Ctrl** dan **0** mengembalikannya ke ukuran biasa.') },
  sheet: { name: d('sheet'), place: 'result-sheet', text: x(
    `${sheet.en} puts an answer on one page to print, save as a PDF or copy as text. The button is next to the answer, once a check is done.`,
    `${sheet.id} menyusun jawaban dalam satu halaman untuk dicetak, disimpan sebagai PDF, atau disalin sebagai teks. Tombolnya ada di dekat jawaban, setelah pemeriksaan selesai.`) },
  export: { name: d('exportCsv'), place: 'export', text: x(
    `${csv.en} downloads a list for a spreadsheet. After a bulk check, it’s next to the results, which are kept nowhere else.`,
    `${csv.id} mengunduh daftar untuk lembar kerja. Setelah pemeriksaan massal, tombolnya ada di dekat hasil, yang tidak disimpan di tempat lain.`) },
  access: { name: d('access'), place: 'request-access', text: x(
    `Your roles decide which services you can open. For another one, choose ${ask.en} and say what you need it for. An administrator decides, and the start page tells you as soon as that’s done.`,
    `Peran Anda menentukan layanan yang dapat dibuka. Untuk layanan lain, pilih ${ask.id} dan jelaskan keperluannya. Administrator yang memutuskan, dan halaman awal memberi tahu Anda begitu keputusannya ada.`) },
  face: { name: d('faceMenu'), place: 'account', text: x(
    `On a computer you use often, your face can take the place of your password. You turn that on in your account menu, under ${face.en}, and off again whenever you like. You still need your password now and then. People who manage users always need theirs.`,
    `Di komputer yang sering Anda pakai, wajah dapat menggantikan kata sandi. Aktifkan lewat menu akun, di bagian ${face.id}, dan matikan lagi kapan saja. Sesekali kata sandi tetap diperlukan. Orang yang mengelola pengguna selalu memerlukan kata sandinya.`) },
  session: { name: x('Session', 'Sesi'), text: x(
    'Your session ends by itself after a while. You can then sign in again on top of the page, which is still exactly as you left it.',
    'Sesi Anda berakhir sendiri setelah beberapa waktu. Anda lalu dapat masuk lagi di atas halaman, yang tetap persis seperti saat Anda tinggalkan.') },
  enrolled: { name: d('people'), page: 'face-search-inhouse', text: x(
    `Enrolled people are the ones your colleagues have added, each with up to ${personPhotos} photos. ${people.en} looks for a face among them, and you manage them there under ${enrolled.en}.`,
    `Orang terdaftar adalah orang yang sudah ditambahkan rekan Anda, masing-masing dengan maksimal ${personPhotos} foto. ${people.id} mencari wajah di antara mereka, dan daftarnya dikelola di sana, di bagian ${enrolled.id}.`) },
  stages: { name: d('stage'), page: 'model-registry', text: x(
    'A model version is **New**, **Testing**, **In use** or **Retired**. Only one version of a model is in use at a time, and that’s the one other systems should use.',
    'Versi model dapat berstatus **Baru**, **Diuji**, **Dipakai**, atau **Diarsipkan**. Hanya satu versi dari setiap model yang dipakai pada satu waktu, dan itulah yang harus dipakai sistem lain.') },
  failures: { name: d('us_failed'), page: 'usage', text: x(
    'An engine failure means that no answer came back. An unusable file is one the engine couldn’t work with, such as a photo without a face. A bulk check counts once, however many files it has.',
    'Kegagalan mesin berarti tidak ada jawaban yang kembali. Berkas yang tidak dapat dipakai adalah berkas yang tidak dapat diproses mesin, misalnya foto tanpa wajah. Pemeriksaan massal dihitung sekali, berapa pun jumlah berkasnya.') },
  down: { name: d('isDown'), text: x(
    'When an engine has a problem, its service says **Not working right now** or **Slower than usual right now**. You can still try, but your check may fail too.',
    'Saat sebuah mesin bermasalah, layanannya menampilkan **Sedang bermasalah** atau **Sedang lebih lambat daripada biasanya**. Anda tetap dapat mencoba, tetapi pemeriksaan Anda mungkin juga gagal.') },
  bishop: { name: x('Bishop', 'Bishop'), page: 'about', text: x(
    'Bishop is where colleagues check faces, voices, signatures and images with the company’s own models. It gives you an indication, not proof. The decision stays with you.',
    'Bishop adalah tempat rekan kerja memeriksa wajah, suara, tanda tangan, dan gambar dengan model milik perusahaan. Hasilnya adalah petunjuk, bukan bukti. Keputusan tetap di tangan Anda.') },
  logo: { name: x('Logo', 'Logo'), page: 'about', text: x(
    'The logo shows two faces being compared, and the space between them is a chess bishop.',
    'Logonya menampilkan dua wajah yang dibandingkan, dan ruang di antaranya membentuk buah catur gajah (bishop).') },
  contact: { name: d('aboutHelp'), page: 'about', text: x(
    `For your account or your access, ask an administrator. ${about.en} says more about the team and your files.`,
    `Untuk akun atau akses Anda, hubungi administrator. ${about.id} memuat keterangan lain tentang tim dan berkas Anda.`) },
} satisfies Record<string, Word>
export type WordId = keyof typeof words

/** How to do something, as a page to open and what to point at there, in order. `option` comes first where the page has to be in another way of working. */
export interface Task { what: Text; page: PageId; option?: string; steps: PlaceId[]; /** What stands there only after a check. */ later?: boolean }
export const tasks = {
  'add-user': { what: x('Add someone to Bishop', 'Menambahkan orang ke Bishop'), page: 'users', steps: ['add-user'] },
  'change-user': { what: x('Change someone’s roles, or stop them from signing in', 'Mengubah peran seseorang, atau mencegahnya masuk'), page: 'users', steps: ['find-user'] },
  'end-access': { what: x('Remove access that nobody uses anymore', 'Menghapus akses yang tidak digunakan lagi'), page: 'access-review', steps: ['show-access', 'access-list'] },
  'new-role': { what: x('Create a role', 'Membuat peran'), page: 'roles', steps: ['new-role'] },
  'change-role': { what: x('Change which services a role opens', 'Mengubah layanan yang dibuka sebuah peran'), page: 'roles', steps: ['role-list'] },
  'switch-service': { what: x('Turn a service off for everyone, or on again', 'Menonaktifkan layanan untuk semua orang, atau mengaktifkannya lagi'), page: 'roles', steps: ['service-switches'] },
  'decide-request': { what: x('Approve or decline an access request', 'Menyetujui atau menolak permintaan akses'), page: 'access-requests', steps: ['request-list'] },
  'see-failures': { what: x('See which checks failed', 'Melihat pemeriksaan yang gagal'), page: 'activity-log', steps: ['activity-filters'] },
  'see-usage': { what: x('See how much a service is used', 'Melihat seberapa banyak sebuah layanan digunakan'), page: 'usage', steps: ['usage-filters'] },
  'write-page': { what: x('Write a documentation page', 'Menulis halaman dokumentasi'), page: 'documentation', steps: ['add-page'] },
  'enroll-person': { what: x('Enroll someone for face search', 'Mendaftarkan orang untuk pencarian wajah'), page: 'face-search-inhouse', option: 'enrolled-people', steps: ['enroll-person'] },
  'every-pair': { what: x('Find out whether anyone appears twice in a set of photos', 'Mencari tahu apakah ada orang yang muncul dua kali dalam sekumpulan foto'), page: 'face-matching', option: 'every-pair', steps: ['file'] },
  'add-model': { what: x('Add a version of a model', 'Menambahkan versi model'), page: 'model-registry', steps: ['add-version'] },
} satisfies Record<string, Task>
export type TaskId = keyof typeof tasks

const drop: Partial<Record<SampleKind, Text>> = {
  photo: x('Drop the photo here, or choose it from your computer.', 'Lepaskan fotonya di sini, atau pilih dari komputer.'),
  document: x('Drop the scan here, or choose it from your computer.', 'Lepaskan hasil pindainya di sini, atau pilih dari komputer.'),
  audio: x('Drop the recording here, or record one.', 'Lepaskan rekamannya di sini, atau rekam langsung.'),
}
/** Where the file goes on the page of a service, in the way of working that's chosen, and what to write beside it. */
export const dropsAt = (id: ServiceId, way?: string): { place: PlaceId; note?: Text }[] =>
  way === 'many' || way === 'pairs' ? [{ place: 'file', note: x('Drop all the photos here at once. A ZIP works too.', 'Lepaskan semua fotonya sekaligus di sini. ZIP juga dapat dipakai.') }]
  : id === 'face-matching' ? [{ place: 'file', note: x('Put one photo here.', 'Letakkan foto pertama di sini.') }, { place: 'second-file', note: x('And the one to compare it with here.', 'Lalu foto pembandingnya di sini.') }]
  : [{ place: 'file', note: drop[serviceById(id)!.accepts[0]] }]

const nameOfPlace = (id: PlaceId) => places[id][0], go = (id: SitePage) => b(pageById(id)?.name ?? x('', ''))
/** What a good answer looks like. These questions aren't in `server/bishop/questions.json`, so that list stays a fair test. */
export const examples: { ask: Text; say: Text; calls: string }[] = [
  { ask: x('go to the documentation', 'buka dokumentasi'), say: x(`Here’s ${go('documentation').en}.`, `Ini halaman ${go('documentation').id}.`), calls: 'open_page for documentation' },
  { ask: x('back to light mode', 'kembali ke mode terang'), say: x('It’s light again.', 'Sudah terang lagi.'), calls: 'change_setting to light-mode' },
  { ask: x('we got a whole set of portraits, were any of them edited?', 'kami menerima banyak foto wajah sekaligus, apakah ada yang diedit?'), say: x(`${s('deepfake-detection').en} checks them all at once.`, `${s('deepfake-detection').id} dapat memeriksa semuanya sekaligus.`), calls: `open_page for ${called('deepfake-detection')}, choose_option for many-at-once and point_to for file` },
  { ask: x('how do I make a new role?', 'bagaimana cara membuat peran baru?'), say: x(`Choose ${b(nameOfPlace('new-role')).en}, give it a name and pick the services it opens.`, `Pilih ${b(nameOfPlace('new-role')).id}, beri nama, lalu pilih layanan yang dibukanya.`), calls: 'open_page for roles and point_to for new-role' },
  { ask: x('what went wrong today?', 'apa yang gagal hari ini?'), say: x(`Here’s today in the ${go('activity-log').en}, with only what failed.`, `Ini isi ${go('activity-log').id} untuk hari ini, hanya yang gagal.`), calls: 'filter_activity with “failed” as the outcome and today as both days' },
  { ask: x('when did Dewi last sign in?', 'kapan Dewi terakhir masuk?'), say: x(`Here are Dewi’s sign-ins in the ${go('activity-log').en}. The latest is at the top.`, `Ini catatan masuk Dewi di ${go('activity-log').id}. Yang terbaru ada di paling atas.`), calls: 'filter_activity with “account” as the area and Dewi as the person' },
  { ask: x('upload the new version of our model for me', 'unggah versi baru model kami untuk saya'), say: x(`I can’t reach your files, but ${b(nameOfPlace('add-version')).en} is where you do it. Pressing it is up to you.`, `Saya tidak dapat menjangkau berkas Anda, tetapi ${b(nameOfPlace('add-version')).id} adalah tempatnya. Menekannya adalah keputusan Anda.`), calls: 'open_page for model-registry and point_to for add-version' },
  { ask: x('is this picture okay?', 'apakah gambar ini baik?'), say: x(`That can mean two things. ${s('image-quality-check').en} tells you whether it’s sharp enough, and ${s('nudity-detection').en} whether it shows something it shouldn’t. Which one do you need?`, `Itu dapat berarti dua hal. ${s('image-quality-check').id} menunjukkan apakah gambarnya cukup tajam, dan ${s('nudity-detection').id} apakah isinya tidak pantas. Mana yang Anda perlukan?`), calls: 'no tool, because they have to choose first' },
]
