/**
 * Everything the assistant can open, point at or change, in one list. The site, its tools and the instructions for the language model all read it from here,
 * so it can't offer something the site doesn't have. `places.ts`, `words.ts` and `brief.ts` never touch the page itself, because the build reads them too.
 */
import type { Permission } from '../../api/types'
import { config } from '../../config'
import { firstDay } from '../../data/firstDay'
import { connected, full, pathOf, serviceById, type ServiceId, type Text } from '../../data/services'
import { ways, type Way } from '../../data/ways'
import { dict, type Key } from '../../i18n/dict'

export const x = (en: string, id: string): Text => ({ en, id })
/** Words that are on the site already, such as the name of a button. */
export const d = (k: Key, name = config.productName): Text => x(dict[k][0].replace('{name}', name), dict[k][1].replace('{name}', name))

/** What the assistant can point at. The name is for the panel, and the note is what stands beside the ring when the assistant has nothing better to say. On the page, `data-ask` marks each one. */
export const places = {
  // On every page
  'all-services': [d('backToServices'), x('Every service on one sheet, from any page. Type to narrow it down.', 'Semua layanan dalam satu lembar, dari halaman mana pun. Ketik untuk mempersempitnya.')],
  language: [d('language'), x('Switches between Indonesian and English.', 'Beralih antara bahasa Indonesia dan bahasa Inggris.')],
  'light-or-dark': [x('Light or dark', 'Terang atau gelap'), x('Switches between light and dark.', 'Beralih antara mode terang dan mode gelap.')],
  account: [d('account'), x('Your roles, signing out and the page about Bishop are in here.', 'Peran Anda, tombol keluar, dan halaman tentang Bishop ada di sini.')],
  // Start page
  search: [d('search'), x('Say what you have or what you need to know, such as “blurry photo”.', 'Tulis apa yang Anda punya atau ingin ketahui, misalnya “foto buram”.')],
  'most-used': [d('mostUsed'), x('The services you open most often.', 'Layanan yang paling sering Anda buka.')],
  groups: [x('Groups of services', 'Kelompok layanan'), x('Jumps to a group, such as Face or Voice.', 'Melompat ke satu kelompok, misalnya Wajah atau Suara.')],
  picture: [x('Moving picture', 'Gambar bergerak'), x('Stops the picture, or starts it again.', 'Menghentikan gambar, atau menjalankannya lagi.')],
  'recent-checks': [d('recent'), x('Your latest checks, without what they found.', 'Pemeriksaan terakhir Anda, tanpa hasilnya.')],
  // Service pages, before a check
  ways: [d('mode'), x('Choose here how you want to work.', 'Pilih cara kerjanya di sini.')],
  file: [x('Where the file goes', 'Tempat berkas'), x('Drop your file here, or choose it from your computer.', 'Lepaskan berkas Anda di sini, atau pilih dari komputer.')],
  'second-file': [d('secondPhoto'), x('The photo to compare it with goes here.', 'Foto pembandingnya di sini.')],
  engine: [d('engine'), x('Choose which engine does the check.', 'Pilih mesin yang melakukan pemeriksaan.')],
  category: [d('category'), x('Type the category to search in, exactly as that database names it.', 'Ketik kategori pencarian, persis seperti namanya di basis data itu.')],
  'sample-rate': [d('sampleRate'), x('Choose the rate the recording was made at.', 'Pilih laju yang sesuai dengan rekamannya.')],
  questions: [x('Your questions', 'Pertanyaan Anda'), x('Write what you want to know about the photo, and choose the kind of answer.', 'Tulis apa yang ingin Anda ketahui tentang fotonya, lalu pilih jenis jawabannya.')],
  calibrations: [d('calibrations'), x('Pick the settings you want to try on the same photos.', 'Pilih pengaturan yang ingin dicoba pada foto yang sama.')],
  'start-button': [x('Start button', 'Tombol mulai'), x('Starts the check, once everything is chosen.', 'Memulai pemeriksaan, setelah semuanya dipilih.')],
  'how-it-works': [x('Guide', 'Panduan'), x('Opens the guide to this service beside the page.', 'Membuka panduan layanan ini di samping halaman.')],
  purpose: [d('whatFor'), x('What this service is for, and what it won’t tell you.', 'Kegunaan layanan ini, dan yang tidak ditunjukkannya.')],
  'request-access': [d('requestAccess'), x('Say what you need it for, and an administrator decides.', 'Jelaskan keperluan Anda, lalu administrator yang memutuskan.')],
  // Service pages, after a check
  answer: [d('result'), x('What the engine found. The page explains what it means.', 'Yang ditemukan mesin. Halaman ini menjelaskan artinya.')],
  threshold: [d('threshold'), x('Drag this handle to try a stricter or looser threshold.', 'Geser tuas ini untuk mencoba ambang yang lebih ketat atau lebih longgar.')],
  'right-answers': [d('testMark'), x('Add the right answers, and Bishop counts the mistakes at each threshold.', 'Tambahkan jawaban yang benar, dan Bishop menghitung kesalahan pada setiap ambang.')],
  'result-sheet': [d('sheet'), x('Puts this answer on one page to print, save or copy.', 'Menyusun jawaban ini dalam satu halaman untuk dicetak, disimpan, atau disalin.')],
  'send-on': [d('sendResult'), x('Takes this picture straight to another check.', 'Membawa gambar ini langsung ke pemeriksaan lain.')],
  export: [d('exportCsv'), x('Downloads this list for a spreadsheet.', 'Mengunduh daftar ini untuk lembar kerja.')],
  // Enrolled people and models
  'enroll-person': [d('enrolPerson'), x('Adds someone, with up to five photos, so face search can find them.', 'Menambahkan orang, dengan maksimal lima foto, agar dapat ditemukan lewat pencarian wajah.')],
  'find-person': [x('Find an enrolled person', 'Cari orang terdaftar'), x('Looks among enrolled people by reference, description or tag.', 'Mencari di antara orang terdaftar menurut referensi, deskripsi, atau tag.')],
  'add-version': [d('addVersion'), x('Uploads model files as a new version.', 'Mengunggah berkas model sebagai versi baru.')],
  'find-model': [d('findModel'), x('Type a name, then choose the model to see its versions.', 'Ketik namanya, lalu pilih modelnya untuk melihat versinya.')],
  // Management
  'add-user': [d('enrol'), x('Opens the form: their username, their name and their roles.', 'Membuka formulir: nama pengguna, nama, dan perannya.')],
  'find-user': [d('findUser'), x('Find the person here, then choose Edit in their row.', 'Cari orangnya di sini, lalu pilih Ubah di barisnya.')],
  'show-access': [x('Which access to show', 'Akses yang ditampilkan'), x('Choose how long the access has gone unused.', 'Pilih sudah berapa lama aksesnya tidak digunakan.')],
  'access-list': [x('List of access', 'Daftar akses'), x('Select what nobody needs anymore, then choose Remove access.', 'Pilih yang tidak diperlukan lagi, lalu pilih Hapus akses.')],
  'new-role': [d('newRole'), x('Opens the form: a name, the services and any administration rights.', 'Membuka formulir: nama, layanan, dan hak administrasi bila perlu.')],
  'role-list': [d('roles'), x('Choose Edit to change what a role opens.', 'Pilih Ubah untuk mengatur apa yang dibuka oleh sebuah peran.')],
  'assistant-switch': [d('sw_title'), x('Turns this assistant on or off for everyone.', 'Mengaktifkan atau menonaktifkan asisten ini untuk semua orang.')],
  'service-switches': [d('switches'), x('Turns a service off for everyone, or on again.', 'Menonaktifkan layanan untuk semua orang, atau mengaktifkannya lagi.')],
  'request-list': [d('waiting'), x('Read the reason, set an end date if you want one, then approve or decline.', 'Baca alasannya, tetapkan tanggal berakhir bila perlu, lalu setujui atau tolak.')],
  'activity-filters': [x('Filters', 'Filter'), x('Narrow the log down by person, area, outcome or date.', 'Persempit log menurut orang, bidang, hasil, atau tanggal.')],
  'usage-filters': [x('Filters', 'Filter'), x('Choose the period, one service or one department.', 'Pilih periode, satu layanan, atau satu departemen.')],
  'usage-figures': [d('usage'), x('How many checks there were, how many people ran them and how many failed.', 'Jumlah pemeriksaan, jumlah orang yang menjalankannya, dan jumlah yang gagal.')],
  // Documentation
  'doc-list': [d('docsPick'), x('Every page there is, with the services in groups.', 'Semua halaman yang ada, dengan layanan dalam kelompok.')],
  'add-page': [d('addDoc'), x('Opens the editor. Everyone who signs in can read what you publish.', 'Membuka editor. Semua orang yang masuk dapat membaca halaman yang Anda terbitkan.')],
} satisfies Record<string, [name: Text, note: Text]>
export type PlaceId = keyof typeof places
export const placeIds = Object.keys(places) as PlaceId[]
export const isPlace = (s: string): s is PlaceId => s in places

/** On every page. */
export const always: PlaceId[] = ['all-services', 'language', 'light-or-dark', 'account']

/** The ways of working and the engines, as the assistant calls them. `value` is what the control on the page has. */
const wayOptions: Record<Way, string> = { one: 'one-at-a-time', many: 'many-at-once', pairs: 'every-pair', people: 'enrolled-people' }
export interface Option { id: string; name: Text; on: 'ways' | 'engine'; value: string }
export function optionsOf(id: ServiceId): Option[] {
  const engines = (config.engines[id] ?? []).map(([value, name], i): Option => ({ id: `engine-${i + 1}`, name: typeof name === 'string' ? x(name, name) : name, on: 'engine', value }))
  const list = (ways[id] ?? []).map(([w, k]): Option => ({ id: wayOptions[w], name: d(k), on: 'ways', value: w }))
  if (id === 'encoding-converter') list.push({ id: 'file-to-text', name: d('toText'), on: 'ways', value: 'text' }, { id: 'text-to-file', name: d('toFile'), on: 'ways', value: 'file' })
  return [...list, ...engines]
}
export const optionIds = [...new Set(connected.flatMap(s => optionsOf(s.id).map(o => o.id)))]

export type SitePage = 'start' | 'full-check' | 'documentation' | 'first-day' | 'about' | 'users' | 'access-review' | 'roles' | 'access-requests' | 'activity-log' | 'usage'
export type PageId = SitePage | ServiceId
export interface Page {
  id: PageId; to: string; name: Text; what: Text
  /** Only people with this right can open it. */
  need?: Permission
  /** What there is to point at, and what comes with an answer. */
  places: PlaceId[]; after: PlaceId[]
}
const page = (id: SitePage, to: string, name: Text, what: Text, list: PlaceId[], need?: Permission): Page => ({ id, to, name, what, places: list, after: [], need })

const site: Page[] = [
  page('start', '/', d('startPage'), x('The search, the services someone uses most, news about their requests, every service in groups and their latest checks', 'Pencarian, layanan yang paling sering dipakai, kabar tentang permintaan akses, semua layanan dalam kelompok, dan pemeriksaan terakhir'), ['search', 'most-used', 'groups', 'recent-checks', 'picture']),
  page('full-check', pathOf(full), full.name, x('One photo through every face check in a row: finds and crops the face, checks the quality, checks for a live person, and compares it with a second photo if there is one', 'Satu foto melewati semua pemeriksaan wajah berurutan: menemukan dan memotong wajah, memeriksa kualitas, memastikan bukan tiruan, dan membandingkannya dengan foto kedua bila ada'), ['file', 'second-file', 'start-button', 'result-sheet', 'how-it-works']),
  page('documentation', '/docs', d('docs'), x('What each service is for and how to read its results, and the pages colleagues wrote', 'Kegunaan setiap layanan dan cara membaca hasilnya, serta halaman yang ditulis rekan kerja'), ['doc-list', 'add-page']),
  page('first-day', `/docs/${firstDay.id}`, firstDay.title, x('The short guide for new people, and where to begin', 'Panduan singkat untuk pengguna baru, dan dari mana memulainya'), ['doc-list']),
  page('about', '/about', d('about'), x('What Bishop is for and what it keeps. For help with an account or access, people ask an administrator', 'Kegunaan Bishop dan apa yang disimpannya. Untuk bantuan soal akun atau akses, orang menghubungi administrator'), []),
  page('users', '/users', d('users'), x('Who can sign in, and what they can use', 'Siapa yang dapat masuk dan apa yang dapat digunakannya'), ['add-user', 'find-user'], 'manage-users'),
  page('access-review', '/users/review', d('review'), x('Who has which access, and when they last used it', 'Siapa memiliki akses apa dan kapan terakhir digunakan'), ['show-access', 'access-list', 'export'], 'manage-users'),
  page('roles', '/roles', d('roles'), x('Which services each role opens, and the switches that turn a service or this assistant off for everyone', 'Layanan yang dibuka setiap peran, serta sakelar layanan dan asisten ini untuk semua orang'), ['new-role', 'role-list', 'service-switches', 'assistant-switch'], 'manage-users'),
  ...(config.features.accessRequests ? [page('access-requests', '/requests', d('requests'), x('People asking for a service. An administrator approves or declines', 'Orang yang meminta layanan. Administrator menyetujui atau menolaknya'), ['request-list'], 'review-requests')] : []),
  page('activity-log', '/activity', d('activity'), x('Who did what, when, and whether it worked: checks, sign-ins and changes to users, roles or access. It never says what a check found', 'Siapa melakukan apa, kapan, dan apakah berhasil: pemeriksaan, masuk dan keluar, serta perubahan pengguna, peran, atau akses. Hasil pemeriksaan tidak tercatat di sini'), ['activity-filters', 'export'], 'view-activity'),
  page('usage', '/activity/usage', d('usage'), x('How much each service is used, and how often it fails', 'Seberapa banyak setiap layanan digunakan dan seberapa sering gagal'), ['usage-filters', 'usage-figures', 'export'], 'view-activity'),
]
/** What a service page has besides the usual. */
const extra: Partial<Record<ServiceId, PlaceId[]>> = { 'face-matching': ['second-file'], 'voice-liveness': ['sample-rate'], 'face-search-external': ['category'], 'decision-model': ['questions'], 'model-registry': ['add-version', 'find-model'] }
const after: Partial<Record<ServiceId, PlaceId[]>> = { 'face-matching': ['answer', 'result-sheet', 'threshold', 'right-answers', 'export'], 'face-liveness': ['calibrations', 'answer', 'threshold', 'right-answers', 'export'], 'spoof-detection': ['answer', 'result-sheet', 'send-on', 'threshold', 'right-answers', 'export'], 'deepfake-detection': ['answer', 'result-sheet', 'send-on', 'threshold', 'right-answers', 'export'], 'face-detection': ['answer', 'send-on', 'export'], 'nudity-detection': ['answer', 'result-sheet'], 'sensitive-crop': ['answer'], 'image-cropper': ['send-on'], 'encoding-converter': [], 'model-registry': [], 'signature-simulation': ['answer'] }
export const pages: Page[] = [...site, ...connected.map((s): Page => {
  const options = optionsOf(s.id), registry = s.id === 'model-registry'
  return {
    id: s.id, to: `/s/${s.id}`, name: s.name, what: s.description, after: after[s.id] ?? ['answer', 'result-sheet', 'send-on'],
    places: [...(options.some(o => o.on === 'ways') ? ['ways'] as const : []), ...(registry ? [] : ['file'] as const), ...(extra[s.id] ?? []), ...(options.some(o => o.on === 'engine') ? ['engine'] as const : []), ...(registry ? [] : ['start-button', 'purpose'] as const), 'how-it-works'],
  }
})]
export const pageIds = pages.map(p => p.id)
/** What the language model calls a page. For a service that's its English name, because its key in the code can be something people never see. */
export const called = (id: PageId) => serviceById(id)?.name.en.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? id
export const pageById = (id: string) => pages.find(p => p.id === id)
/** The page at an address. A documentation page about a service, or one that colleagues wrote, counts as Documentation. */
export const pageAt = (path: string): Page | undefined => pages.find(p => p.to === path) ?? (path.startsWith('/docs/') ? pageById('documentation') : undefined)

/** The areas and outcomes of the activity log, as the tools call them. */
export const areas = ['any', 'face', 'voice', 'signature', 'screening', 'image', 'models', 'account', 'admin'] as const
export const outcomes = ['any', 'success', 'partial', 'rejected', 'failed'] as const
export const settings = ['light-mode', 'dark-mode', 'english', 'indonesian', 'stop-picture', 'move-picture'] as const
export type Setting = (typeof settings)[number]
export const nameOf = (id: ServiceId): Text => serviceById(id)!.name
