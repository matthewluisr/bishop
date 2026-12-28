/**
 * Answers in the demo, where there's no language model. It's a list of rules, but it speaks and acts through the same agreement as the real one: words first, then what it wants done on the page.
 * It knows about fifty kinds of questions in both languages and small typing mistakes. A language model understands far more ways of asking.
 */
import { config } from '../../config'
import { guides } from '../../data/guides'
import { keywords } from '../../data/keywords'
import { purposes } from '../../data/purposes'
import { connected, serviceById, services, type Lang, type ServiceId, type Text } from '../../data/services'
import { optionsOf, pageAt, pageById, pages, places, x, type PageId, type PlaceId } from '../../features/assistant/places'
import { dropsAt, tasks, words, type Task, type Word, type WordId } from '../../features/assistant/words'
import { rank } from '../../lib/match'
import { readIn } from '../../lib/docs'
import type { DocPage, Me, Turn } from '../types'

type Call = [name: string, input: Record<string, string>]
export interface Reply { say: string; calls?: Call[] }
const clean = (s: string) => s.toLowerCase().replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// Which language a question is in, by the small words that only one of them has.
const EN = new Set('the is are i im you your my me it its what whats how do does did can could would why who which where when this that these those a an of to in on for with and or have has need want show open make switch turn change please there here not no yes'.split(' '))
const ID = new Set('saya aku anda kamu apa apakah bagaimana gimana yang di ke dari ini itu untuk dengan dan atau tidak nggak gak bisa dapat mana siapa mengapa kenapa berapa kapan buka bukakan ganti ubah gelap terang tolong mau ingin punya perlu ada adalah cara cari carikan jadikan buat dalam pada orang wajah suara tangan berkas gambar halaman artinya arti maksud maksudnya kembali batalkan terima kasih halo tampilkan tunjukkan jelaskan minggu bulan hari kemarin gagal masuk rekaman pindai kontrak akses minta layanan foto fotonya potong jadi jalankan hentikan matikan aktifkan nonaktifkan pemeriksaan pemeriksaannya hasil hasilnya jawaban jawabannya bandingkan cocokkan perjelas buram kabur unduh unggah simpan kirim hapus setujui tolak semua pengguna peran bahasa bahasanya ambang skor mesin tombol panduan asli palsu layar'.split(' '))
const languageOf = (q: string, site: Lang): Lang => { const w = q.split(' '), en = w.filter(v => EN.has(v)).length, id = w.filter(v => ID.has(v)).length; return en === id ? site : en > id ? 'en' : 'id' }

/** How many letters are wrong, up to three. */
function apart(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3
  let was = Array.from({ length: b.length + 1 }, (_, i) => i), before = was
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) { row[j] = Math.min(row[j - 1] + 1, was[j] + 1, was[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1) }
    before = was; was = row
  }
  return was[b.length]
}
/** Words that are spelled right, although they mean nothing special here. They're left alone. */
const common = 'about after again all also always anyone anything because been before being below between both called cannot could every everyone everything first found getting give going good great having hello help here into just know last like look looking made make many maybe mean means more most much need never next nothing only other over people person please really right same send should show some someone something still such take tell than thank thanks that their them then there these they thing think this those through today together told under until upload using very want week well went were what when where which while whole whose will with without work works would year yesterday your month setting settings change switch turn threshold unclear score weather joke story write poem recipe news president capital city football movie music song travel hotel flight email phone message calendar meeting lunch dinner price money bank stock python java code program computer keyboard mouse screen window button panel menu top bottom left right side corner'.split(' ')
const lain = 'adalah akan anda antara apakah apabila bagaimana bagian bahwa baik banyak baru beberapa belum benar berapa berarti berikan besar bukan cara contoh cukup dalam dapat dari dengan dimana hanya harus hasil ingin jika juga kalau kami karena kemarin kembali kenapa ketika lagi lain langsung lebih lihat maaf mana masih mengapa menjadi menurut mereka minggu muncul nama orang pada paling perlu pernah saat sama sampai sangat saya sebelum sedang sekali sekarang semua seperti seseorang setelah siapa sudah supaya tanpa tetapi tentang terima kasih tidak tolong untuk yang bulan hari tahun lalu depan cuaca resep berita lagu film harga uang ambang belum jelas skor gelap terang bahasa inggris indonesia mode ganti ubah buka tutup'.split(' ')
/** Names people use that aren't on the screen. */
const also: [RegExp, PageId][] = [
  [/\b(deep ?fakes?|deteksi manipulasi)\b/, 'deepfake-detection'], [/\b(spoof|anti ?spoof(ing)?|pad)\b/, 'spoof-detection'], [/\b(external|eksternal) (search|database|pencarian|basis data)/, 'face-search-external'], [/\b(face search|pencarian wajah|cari wajah)\b/, 'face-search-inhouse'], [/\b(face (match(ing)?|compar(e|ison)))\b/, 'face-matching'],
  [/\b(signature extract(ion|or)?|extract signatures?)\b/, 'signature-extraction'], [/\b(registry|registri)\b/, 'model-registry'], [/\b(enhancer?|perjelas)\b/, 'image-enhancer'], [/\b(cropper|crop tool)\b/, 'image-cropper'], [/\b(decision model|model keputusan)\b/, 'decision-model'], [/\bliveness comparison|compare liveness\b/, 'face-liveness'], [/\bvoice (check|liveness)\b/, 'voice-liveness'],
  [/\b(access review|review access|tinjauan akses)\b/, 'access-review'], [/\b(access requests?|requests|permintaan( akses)?)\b/, 'access-requests'], [/\b(activity( log)?|audit( log)?|logs?(?! ?(me )?(in|out)\b)|log aktivitas|aktivitas)\b/, 'activity-log'], [/\b(usage|statistics|stats|penggunaan|statistik)\b/, 'usage'], [/\b(docs?|documentation|manual|dokumentasi)\b/, 'documentation'],
  [/\b(first day|new here|getting started|where do i (start|begin)|hari pertama|baru di sini|mulai dari mana|pengguna baru)\b/, 'first-day'], [/\b(about (this|bishop|the site)|tentang (situs|bishop))\b/, 'about'], [/\b(start ?page|home( ?page)?|main page|halaman (awal|utama)|beranda)\b/, 'start'], [/\broles?\b|\bperan\b/, 'roles'], [/\busers?\b|\bpengguna\b/, 'users'],
]
/** What people say when they have something and need something. The first one that fits wins, and a list of two means it has to ask. */
const needs: [RegExp, ServiceId | [ServiceId, ServiceId]][] = [
  [/\b(compare|same|match|cocok|bandingkan|sama)\b.*\b(signatures?|tanda ?tangan|ttd)\b|\b(signatures?|tanda ?tangan|ttd)\b.*\b(compare|same|genuine|forged|real|fake|asli|palsu|cocok|sama)\b/, 'signature-biometrics'],
  [/\b(digital|test|simulat\w+|uji|simulasi)\b.*\b(signatures?|sign|tanda ?tangan|ttd)\b|\bsigned requests?\b/, 'signature-simulation'],
  [/\b(signatures?|tanda ?tangan\w*|ttd|signed)\b/, 'signature-extraction'],
  [/\b(which|setting|calibrations?|kalibrasi|pengaturan)\b.*\b(liveness|calibrations?|kalibrasi)\b/, 'face-liveness'],
  [/\b(who|whose voice|siapa)\b.*\b(speak\w*|talk\w*|voice|recording|bicara|berbicara|suara|rekaman)\b/, 'voice-identification'],
  [/\b(voice|recording|audio|call|phone|speaker|suara|rekaman|telepon|panggilan|penutur)\b/, 'voice-liveness'],
  [/\b(nud\w+|porn\w*|explicit|nsfw|telanjang|eksplisit|vulgar)\b.*\b(crop|cut|part|area|hide|potong|bagian|sembunyikan)\b/, 'sensitive-crop'],
  [/\b(nud\w+|porn\w*|explicit|nsfw|naked|telanjang|eksplisit|vulgar|tidak pantas)\b/, 'nudity-detection'],
  [/\b(edited|photoshop\w*|manipulat\w*|altered|ai|generated|deep ?fakes?|swapped|diedit|editan|rekayasa|dimanipulasi|buatan)\b/, 'deepfake-detection'],
  [/\b(selfies?|swafoto)\b.*\b(id|ktp|card|passport|identity|kartu|paspor|identitas)\b|\b(id|ktp|passport|paspor) (photo|card|foto)\b.*\b(selfie|compare|match|cocok|bandingkan)\b|\bsame (person|man|woman|face)\b|\borang yang sama\b|\b(two|2|dua) (photos?|faces?|pictures?|foto|wajah|gambar)\b|\b(compare|bandingkan|cocokkan)\b.*\b(photos?|faces?|foto|wajah)\b/, 'face-matching'],
  [/\b(selfies?|swafoto|person|orang|camera|kamera|live|langsung|nyata|sungguhan|screen|printed|print|layar|cetakan)\b.*\b(real|live|alive|fake|genuine|real person|asli|palsu|nyata|sungguhan|langsung|screen|print|layar|cetakan)\b|\b(photo of a (photo|screen|print)|mask|topeng|really there|in front of the camera|benar benar ada)\b/, 'spoof-detection'],
  [/\b(photos?|pictures?|images?|foto|gambar)\b.*\b(real|fake|genuine|authentic|asli|palsu)\b/, ['spoof-detection', 'deepfake-detection']],
  [/\b(who|whos|whose|name|identify|recogni[sz]e|siapa|namanya|kenali|identitas)\b.*\b(this|that|photo|picture|person|face|he|she|they|ini|itu|foto|orang|wajah)\b|\b(photo|foto)\b.*\b(no name|tidak tahu nama\w*)\b|\balready enrolled\b|\bsudah terdaftar\b/, 'face-search-inhouse'],
  [/\b(cut|crop|find|get|only|just|potong|ambil)\b.*\b(face|wajah)\b/, 'face-detection'],
  [/\btoo (blurry|blurred|dark)\b.*\b(see|read|recogni[sz]e|make out|tell|use)\b|\b(cant|cannot|can not|hard to|sulit|(tidak|nggak) (bisa|dapat)) (see|read|recogni[sz]e|melihat|mengenali|membaca)\b.*\b(blurry|blurred|dark|buram|kabur|gelap)\b|^(?!.*\bapakah\b).*\bterlalu (buram|kabur)\b/, 'image-enhancer'],
  [/\b(good|sharp|clear|bright|light|large|big|cukup) (enough|baik|tajam|jelas|terang|besar)\b|\b(quality|resolution|kualitas|resolusi)\b/, 'image-quality-check'],
  [/\b(sharp\w*|sharpen|clear(er)?|enhance|improve|restore|make out|perjelas|pertajam|tajamkan|perbaiki)\b/, 'image-enhancer'],
  [/\b(blurry|blurred|dark|good enough|quality|resolution|sharp enough|usable|buram|kabur|gelap|cukup baik|kualitas|resolusi)\b.*/, 'image-quality-check'],
  [/\b(crop|trim|cut|passport size|3x4|potong|pas foto)\b/, 'image-cropper'],
  [/\b(base ?64|convert|encode|decode|text code|konversi|ubah (berkas|file))\b/, 'encoding-converter'],
  [/\b(rules?|questions? about (a|the|this) (photo|picture)|aturan|pertanyaan tentang)\b/, 'decision-model'],
  [/\b(model (files?|versions?)|trained|versi model|berkas model)\b/, 'model-registry'],
  [/\b(age|glasses|hair|gender|kacamata|usia|rambut)\b/, 'face-attributes'],
]
const meanings: [RegExp, WordId][] = [
  [/\b(unclear|inconclusive|belum jelas)\b/, 'unclear'], [/\b(close calls?|dekat ambang)\b/, 'close-call'], [/\b(thresholds?|ambang)\b/, 'threshold'], [/\b(right answers?|jawaban (yang )?benar|uji ambang)\b/, 'right-answers'], [/\b(sample rate|khz|laju sampel)\b/, 'sample-rate'], [/\b(calibrations?|kalibrasi)\b/, 'calibration'],
  [/\b(engine failures?|failures?|unusable|rejected|kegagalan|ditolak|tidak dapat dipakai)\b/, 'failures'], [/\bbase ?64\b/, 'base64'], [/\b(result sheet|lembar hasil)\b/, 'sheet'], [/\b(csv|export|ekspor|excel|spreadsheet)\b/, 'export'], [/\b(scores?|skor|nilai)\b/, 'score'], [/\b(enrolled( people)?|orang terdaftar|terdaftar)\b/, 'enrolled'], [/\b(retired|in use|testing stage|stages?|tahap|diarsipkan)\b/, 'stages'],
  [/\b(liveness|live person|spoof(ing)?|orang sungguhan)\b/, 'liveness'], [/\b(session|sesi)\b/, 'session'], [/\b(engines?|mesin)\b/, 'engine'], [/\blogo\b/, 'logo'], [/\b(access|roles?|akses|peran)\b/, 'access'], [/\bbishop\b/, 'bishop'],
]
/** These need no "what does it mean". */
const facts: [RegExp, WordId][] = [
  [/\b(which|what|how (big|large)|kinds? of|types? of|apa|berapa)\b.*\b(files?|formats?|size|mb|berkas|format|ukuran|jenis)\b|\bhow many (photos?|files?|pictures?)\b|\b(zip|folder|bulk|jpe?g|png|mp3|wav|pdf)\b|\bberapa (banyak )?(foto|berkas)\b|\bmaksimal\b/, 'files'],
  [/\b(files?|photos?|pictures?|recordings?|data)\b.*\b(sent|leaves?|outside|shared|cloud|internet)\b|\b(do you|does (it|this|bishop))\b.*\b(send|share)\b.*\b(files?|photos?|pictures?|recordings?|data)\b|\b(foto|berkas|rekaman|data)\b.*\b(dikirim|keluar|dibagikan|internet)\b/, 'sent'],
  [/\b(keep|kept|store|stored|save[ds]?|private|privacy|who can see|delete[ds]?)\b.*\b(files?|photos?|pictures?|uploads?|recordings?|data)\b|\b(my|our) (files?|photos?|data)\b.*\b(kept|stored|saved|safe|private)\b|\b(disimpan|simpan|privasi|aman)\b.*\b(foto|berkas|data|rekaman)\b|\b(foto|berkas|data|rekaman)\b.*\b(disimpan|tersimpan|aman)\b/, 'kept'],
  [/\b(keep|save|print|copy|share|report|pdf|simpan|menyimpan|cetak|mencetak|salin|bagikan)\b.*\b(answer|result|page|jawaban|hasil)\b/, 'sheet'], [/\b(save|download|simpan|menyimpan|unduh)\b.*\b(list|table|daftar|tabel)\b/, 'export'],
  [/\b(chats?|conversations?|messages?|percakapan|obrolan|pesan)\b.*\b(saved?|stored?|kept|keep|private|read|disimpan|tersimpan|dibaca|aman)\b|\b(simpan|read|baca|keep)\b.*\b(chats?|conversations?|percakapan|obrolan)\b/, 'chat'], [/\b(letters?|text|font|words|huruf|teks|tulisan)\b.*\b(big(ger)?|larger?|small(er)?|size|besar(kan)?|kecil|diperbesar)\b|\bzoom\b|\bperbesar (teks|huruf|tulisan)\b/, 'zoom'],
  [/\b(which|what|better|best|mana)\b.*\b(engines?|mesin)\b|\bmesin mana\b/, 'engine'], [/\b(trust|reliable|accurate|accuracy|akurat|percaya|dipercaya)\b|\bwhy (did|does) it say\b/, 'score'],
  [/\b(sign|log) ?in\b.*\b(face|without|password)\b|\b(face|wajah)\b.*\b(sign|log) ?(me )?in\b|\bface id\b|\b(masuk|login)\b.*\b(wajah|tanpa kata sandi)\b/, 'face'], [/\bsigned out\b.*|\blogged out\b|\bkeluar sendiri\b/, 'session'],
  [/\b(contact|who (can|do|should) i (ask|contact|call|email)|help ?desk|admin(istrator)? contact|hubungi|dihubungi|kontak|bantuan siapa|password|kata sandi|forgot|lupa)\b/, 'contact'], [/\b(not working|doesnt work|isnt working|broken|(is|are|seems?) (it )?down|down$|slow|error|rusak|tidak berfungsi|bermasalah|lambat)\b/, 'down'],
  [/\b(what|whats|tell me about|about|apa|tentang)\b.*\b(website|site|app|application|platform|situs|aplikasi)\b|\b(situs|aplikasi|website) (ini )?apa\b/, 'bishop'],
  [/\b(get|give|gives|grant|need|ask for|request|more|dapat|punya|minta|meminta|memberi\w*|butuh|dapatkan|mendapatkan)\b.*\b(access|akses)\b/, 'access'],
]
/** How to do things. The first word is what someone wants to happen, and the second is to what. */
const howTo: [RegExp, keyof typeof tasks][] = [
  [/\b(give|grant|beri|berikan) (?!me\b|saya\b|us\b|kami\b).*\b(access|akses|roles?|peran)\b/, 'change-user'], [/\btoo much access\b|\bakses (yang )?berlebih\w*\b/, 'end-access'],
  [/\b(unused|dont use|doesnt use|not using|nobody uses|never uses?|never used|no longer|remove access|hapus akses|menghapus akses|tidak (pernah )?(digunakan|dipakai|menggunakan\w*|memakai\w*))\b/, 'end-access'],
  [/\b(add|create|invite|new|register|tambah(kan)?|menambah(kan)?|buat|undang)\b.*\b(user|someone|colleague|person to bishop|account|member|pengguna|rekan|akun|orang)\b/, 'add-user'],
  [/\b(change|edit|give|assign|remove|deactivate|disable|block|delete|turn off|ubah|mengubah|beri|cabut|nonaktifkan|hapus|blokir)\b.*\b(users?|someones?|persons?|colleagues?|accounts?|roles? of|pengguna|seseorang|rekan|akun)\b/, 'change-user'],
  [/\b(create|make|add|new|buat|membuat|tambah(kan)?)\b.*\b(role|peran)\b/, 'new-role'], [/\b(change|edit|ubah|mengubah)\b.*\b(role|roles|peran)\b/, 'change-role'],
  [/\b(people|someone|anyone|anybody|requests?|orang|permintaan)\b.*\b(waiting|menunggu)\b|\b(approve|decline|reject|accept|setujui|menyetujui|menolak|tolak)\b/, 'decide-request'],
  [/\b(turn|switch) (it |a |the |this )?(service|off|on)\b.*|\b(disable|enable|nonaktifkan|menonaktifkan|aktifkan|matikan)\b.*\b(service|layanan)\b/, 'switch-service'],
  [/\b(write|add|create|new|publish|edit|tulis|menulis|tambah(kan)?|menambahkan|buat)\b.*\b(page|documentation|guide|article|halaman|dokumentasi|panduan)\b/, 'write-page'],
  [/\b(enroll|enrol|register|daftarkan|mendaftarkan)\b/, 'enroll-person'],
  [/\b(twice|duplicates?|more than once|every pair|same person in|dua kali|ganda|setiap pasangan)\b/, 'every-pair'],
  [/\b(upload|add|new|unggah|tambah(kan)?)\b.*\b(model|version|versi)\b/, 'add-model'],
  [/\b(how (much|often)|most used|most active|(using|uses) .*most|how many (checks|people)|seberapa (sering|banyak)|paling sering)\b/, 'see-usage'],
]
/** Things on the page that people look for. */
const spots: [RegExp, PageId | '', PlaceId][] = [
  [/\b(use most|most used|used most|often use|favou?rites?|paling sering (saya )?(pakai|gunakan|dipakai|digunakan)|sering saya pakai|favorit)\b/, 'start', 'most-used'], [/\b(recent|latest|last|history|previous|riwayat|terakhir|sebelumnya)\b.*\b(checks?|results?|pemeriksaan\w*|hasil\w*)\b/, 'start', 'recent-checks'],
  [/\b(what|things|checks|yang) (i|saya) (did|ran|checked|do|lakukan|periksa|jalankan)\b/, 'start', 'recent-checks'],
  [/\bwhere\b.*\b(search|find a service)\b|\b(di mana|dimana)\b.*\b(mencari|pencarian|kotak)\b/, 'start', 'search'], [/\b(all|every|list of|which|what|semua|daftar|apa saja)\b.*\b(services?|layanan\w*)\b/, '', 'all-services'],
  [/\b(where|di ?mana)\b.*\b(language|bahasa)\b/, '', 'language'], [/\b(where|di ?mana)\b.*\b(dark|light|theme|gelap|terang|tema)\b/, '', 'light-or-dark'], [/\b(where|di ?mana)\b.*\b(my (account|profile|roles?)|akun saya|peran saya|profil)\b/, '', 'account'],
]
const only = { 'manage-users': x('Only super administrators can open that, because they manage users. Ask one of them.', 'Hanya super administrator yang dapat membukanya, karena mereka mengelola pengguna. Hubungi salah satu dari mereka.'), 'review-requests': x('Only administrators decide on access requests, so ask one of them.', 'Hanya administrator yang memutuskan permintaan akses, jadi hubungi salah satu dari mereka.'), 'view-activity': x('Only administrators can see that, so ask one of them.', 'Hanya administrator yang dapat melihatnya, jadi hubungi salah satu dari mereka.') }

/** Words that only the longer rules further down look for. */
const more = 'activate afternoon ahead alike angka animate around atur baca back background balik bantu batch beda bedanya bekerja boleh bright brighter cant chosen darker definition diamkan differ difference digits dozen dozens drag errors evening explain eyes fail freeze fungsi gerakan gerakkan geser happened hentikan hold human hundred hundreds hurt hurts interpret itself jalankan jangan kedua keduanya kegunaan keluar kembalikan ketiga kumpulan lakukan langkah lanjut latar locked logged logout lots lower makasih maksimal malam manusia massal meaning membaca membuka menjalankan milik morning move movement mulaikan naikkan night nomor nope numbers nyalakan okay oleh pagi pause pengecekan perbedaan play puluhan putih raise ratusan resume revert robot says sekaligus selamat selengkapnya several siang silakan silau sore stop sure terjadi terkunci terlalu third tiga tour trims turunkan understand undo ures urungkan usah versus white yeah'.split(' ')
/** Every word the rules look for, so none of them is taken for a mistake. */
const inRules = [also, needs, meanings, facts, howTo, spots].flatMap(l => (l as [RegExp, unknown][]).flatMap(([r]) => r.source.replace(/\\[a-z]/g, ' ').match(/[a-z]{4,}\??/g) ?? [])).flatMap(w => (w.endsWith('?') ? [w.slice(0, -1), w.slice(0, -2)] : [w]))
const known = new Set([...inRules, ...more, ...common, ...lain, ...EN, ...ID, ...'dark light mode english indonesian language engine calibration sample rate base64 export session liveness spoof signature contract document recording selfie photo picture access request approve decline administrator user role activity failed rejected usage documentation enroll version model registry duplicate twice blurry sharpen crop convert deepfake edited fake real animation moving liveness swafoto rekaman dokumen tanda tangan kontrak permintaan setujui tolak peran pengguna aktivitas gagal ditolak penggunaan dokumentasi daftarkan versi ganda buram perjelas potong palsu asli diedit animasi bergerak mesin kalibrasi laju sampel sesi ekspor administrator'.split(' '),
  ...services.flatMap(s => clean([s.name.en, s.name.id, s.description.en, s.description.id, keywords[s.id], ...[purposes[s.id].why, ...purposes[s.id].when].flatMap(t => [t.en, t.id])].join(' ')).split(' ')), ...pages.flatMap(p => clean(`${p.name.en} ${p.name.id}`).split(' '))])
const spell = (w: string) => {
  if (w.length < 4 || known.has(w) || /\d/.test(w)) return w
  let best = w, least = w.length > 7 ? 2.5 : 1.5
  const same = (k: string) => [...k].sort().join('') === [...w].sort().join('') // A short word may be a name, such as Maya, unless two letters only changed places.
  for (const k of known) if (k.length > 3 && (w.length > 4 || same(k))) { const d = apart(w, k) + (k[0] === w[0] ? 0 : 0.4); if (d < least) { least = d; best = k } }
  return best
}

const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10)
/** Days that someone means by "last week", with weeks that start on Monday. */
function when(q: string, today: string): { from?: string; to?: string } | undefined {
  const monday = addDays(today, -((new Date(today).getUTCDay() + 6) % 7)), n = /\b(?:last|past|terakhir) (\d{1,3}) (?:days|hari)|(\d{1,3}) (?:days|hari) (?:terakhir|ago)/.exec(q), first = `${today.slice(0, 8)}01`
  if (/\b(today|hari ini)\b/.test(q)) return { from: today, to: today }
  if (/\b(yesterday|kemarin)\b/.test(q)) return { from: addDays(today, -1), to: addDays(today, -1) }
  if (/\b(last week|minggu (lalu|kemarin))\b/.test(q)) return { from: addDays(monday, -7), to: addDays(monday, -1) }
  if (/\b(this week|minggu ini)\b/.test(q)) return { from: monday, to: today }
  if (/\b(last month|bulan (lalu|kemarin))\b/.test(q)) { const end = addDays(first, -1); return { from: `${end.slice(0, 8)}01`, to: end } }
  if (/\b(this month|bulan ini)\b/.test(q)) return { from: first, to: today }
  if (n) return { from: addDays(today, 1 - Number(n[1] ?? n[2])), to: today }
}
const start = (text: string, n: number) => (text.match(/[^.!?]+(?:\.\d+[^.!?]*)*[.!?]+/g) ?? [text]).slice(0, n).join('').trim()
const small = (s: string) => s[0].toLowerCase() + s.slice(1)

export function reply({ lang, turns, me, docs, today }: { lang: Lang; turns: Turn[]; me: Me; docs: DocPage[]; today: string }): Reply {
  const last = turns.at(-1)!
  // Back from the page. If it all worked, everything has been said.
  if (last.role !== 'user') {
    const came = turns.slice(turns.findLastIndex(t => t.role === 'assistant')).filter(t => t.role === 'tool'), asked = turns.findLast(t => t.role === 'user')!
    const missing = came.some(t => /isn’t on the page now|can’t be chosen now/.test(t.text))
    return { say: missing ? (languageOf(clean(asked.text), lang) === 'en' ? 'That isn’t on the page right now.' : 'Itu tidak ada di halaman saat ini.') : '' }
  }
  const first = clean(last.text), say = languageOf(first, lang), q = first.split(' ').map(spell).join(' '), { where } = last, on = (p: PlaceId) => where.places.includes(p)
  const S = (en: string, id: string) => (say === 'en' ? en : id), is = (...p: RegExp[]) => p.some(r => r.test(q)), short = q.split(' ').length
  const nm = (id: PageId) => `**${pageById(id)?.name[lang] ?? serviceById(id)?.name[lang]}**`, bt = (p: PlaceId) => `**${places[p][0][lang]}**`
  const open = (id: PageId): Call[] => (where.page === id ? [] : [['open_page', { page: id }]]), pt = (place: PlaceId, note?: Text): Call => ['point_to', { place, note: (note ?? places[place][1])[say] }]
  const here = where.page as PageId, service = serviceById(where.page) ?? (where.reading ? serviceById(where.reading) : undefined), onService = serviceById(where.page)
  const mine = (id: ServiceId) => me.services.includes(id), waiting = (id: ServiceId) => me.requests.some(r => r.serviceId === id && r.status === 'pending')
  const may = (id: PageId) => { const need = pageById(id)?.need; return !need || me.permissions.includes(need) }
  const refuse = (id: PageId): Reply => ({ say: only[pageById(id)!.need!][say] })
  const why = (id: ServiceId) => S(`It ${small(purposes[id].why.en)}`, `Layanan ini ${small(purposes[id].why.id)}`)

  /** Takes someone to a service, or says why not. */
  function send(id: ServiceId, { many, option }: { many?: boolean; option?: string } = {}): Reply {
    const s = serviceById(id)!, name = nm(id)
    if (!s.connected) return { say: id === 'signature-biometrics' ? S(`Bishop can’t compare signatures yet. ${nm('signature-extraction')} only gives you a clean picture of one, so you can compare them yourself.`, `Bishop belum dapat membandingkan tanda tangan. ${nm('signature-extraction')} hanya memberi Anda gambar tanda tangan yang bersih, sehingga Anda dapat membandingkannya sendiri.`) : S('Bishop can’t do that yet. An administrator can tell you whether it’s planned.', 'Bishop belum dapat melakukannya. Administrator dapat memberi tahu Anda apakah hal itu direncanakan.') }
    if (!me.available.includes(id)) return { say: S(`${name} does that, but an administrator has turned it off for now.`, `${name} dapat melakukannya, tetapi administrator sedang menonaktifkannya.`) }
    if (!mine(id)) return waiting(id) ? { say: S(`${name} does that. You’ve already asked for access, and you’re waiting for a decision. The start page tells you as soon as it’s there.`, `${name} dapat melakukannya. Anda sudah meminta akses dan sedang menunggu keputusan. Halaman awal memberi tahu Anda begitu keputusannya ada.`) }
      : { say: S(`${name} does that, but you can’t use it yet. Here’s the request: say what you need it for, and an administrator decides.`, `${name} dapat melakukannya, tetapi Anda belum dapat memakainya. Ini formulir permintaannya: jelaskan keperluan Anda, lalu administrator yang memutuskan.`), calls: [['ask_for_access', { service: id }]] }
    const chosen = option ?? (many ? optionsOf(id).find(o => o.id === 'many-at-once')?.id : undefined)
    const calls: Call[] = [...open(id), ...(chosen ? [['choose_option', { option: chosen }] as Call] : [])]
    if (id === 'model-registry') calls.push(pt('find-model'))
    else calls.push(...dropsAt(id, optionsOf(id).find(o => o.id === chosen)?.value).map(d => pt(d.place, d.note)))
    return { say: where.page === id ? S(`You’re on the right page. ${why(id)}`, `Anda sudah berada di halaman yang tepat. ${why(id)}`) : S(`${name} does that. ${why(id)}`, `${name} dapat melakukannya. ${why(id)}`), calls }
  }
  function task(id: keyof typeof tasks): Reply {
    const it: Task = tasks[id], s = serviceById(it.page), first = it.steps[0]
    if (!may(it.page)) return refuse(it.page)
    if (s && (!me.available.includes(s.id) || !mine(s.id))) return send(s.id)
    if (id === 'write-page' && !me.permissions.includes('manage-users')) return { say: S('Only super administrators can add pages. Ask one of them to publish yours.', 'Hanya super administrator yang dapat menambahkan halaman. Minta salah satu dari mereka menerbitkan halaman Anda.') }
    const lead: Partial<Record<keyof typeof tasks, Text>> = {
      'add-user': x(`Choose ${bt('add-user')} here. You need their username, their name and at least one role.`, `Pilih ${bt('add-user')} di sini. Anda memerlukan nama pengguna, nama, dan setidaknya satu peran.`),
      'change-user': x('I can’t change people’s access, but this is where you do it: find the person and choose **Edit** in their row.', 'Saya tidak dapat mengubah akses orang, tetapi di sinilah caranya: cari orangnya, lalu pilih **Ubah** di barisnya.'),
      'end-access': x(`${nm('access-review')} shows who has access and when they last used it. Select what nobody needs anymore. Removing it is up to you.`, `${nm('access-review')} menampilkan siapa yang memiliki akses dan kapan terakhir digunakan. Pilih yang tidak diperlukan lagi. Menghapusnya adalah keputusan Anda.`),
      'new-role': x(`Choose ${bt('new-role')}, give it a name and pick the services it opens.`, `Pilih ${bt('new-role')}, beri nama, lalu pilih layanan yang dibukanya.`),
      'change-role': x('Choose **Edit** on the role. Everyone who has it gets the change right away.', 'Pilih **Ubah** pada peran tersebut. Perubahannya langsung berlaku untuk semua orang yang memilikinya.'),
      'switch-service': x('These switches turn a service off for everyone, or on again. Pressing one is up to you: Bishop asks once more before it goes off.', 'Tombol ini menonaktifkan layanan untuk semua orang, atau mengaktifkannya lagi. Menekannya adalah keputusan Anda: Bishop bertanya sekali lagi sebelum layanan dinonaktifkan.'),
      'decide-request': x(on('request-list') || here !== 'access-requests' ? 'Deciding is up to you. Read the reason first and set an end date if you want one. Then approve or decline.' : 'Nothing is waiting for a decision right now.', on('request-list') || here !== 'access-requests' ? 'Keputusannya di tangan Anda. Baca dulu alasannya, tetapkan tanggal berakhir bila perlu, lalu setujui atau tolak.' : 'Saat ini tidak ada yang menunggu keputusan.'),
      'write-page': x(`Choose ${bt('add-page')}, and write in English, Indonesian or both. Everyone who signs in can read it.`, `Pilih ${bt('add-page')}, lalu tulis dalam bahasa Inggris, Indonesia, atau keduanya. Semua orang yang masuk dapat membacanya.`),
      'enroll-person': x(`People are enrolled in ${nm('face-search-inhouse')}, under ${`**${optionsOf('face-search-inhouse')[1].name[lang]}**`}. You need a reference and one to five photos.`, `Orang didaftarkan di ${nm('face-search-inhouse')}, di bagian ${`**${optionsOf('face-search-inhouse')[1].name[lang]}**`}. Anda memerlukan referensi dan satu sampai lima foto.`),
      'every-pair': x(`${nm('face-matching')} can compare every photo with every other. Add up to ${config.limits.pairImages} at once, and it shows which ones look alike.`, `${nm('face-matching')} dapat membandingkan setiap foto dengan semua foto lain. Tambahkan maksimal ${config.limits.pairImages} sekaligus, dan terlihat mana yang mirip.`),
      'add-model': x(`Choose ${bt('add-version')}, then the files and a short note about what changed.`, `Pilih ${bt('add-version')}, lalu berkasnya dan catatan singkat tentang perubahannya.`),
      'see-usage': x(`${nm('usage')} shows how many checks there were, who ran them and how many failed. Choose a period or a service here.`, `${nm('usage')} menampilkan jumlah pemeriksaan, jumlah orang yang menjalankannya, dan jumlah yang gagal. Pilih periode atau layanan di sini.`),
    }
    const nothing = id === 'decide-request' && here === 'access-requests' && !on('request-list')
    return { say: lead[id]![say], calls: [...open(it.page), ...(it.option ? [['choose_option', { option: it.option }] as Call] : []), ...(nothing ? [] : it.steps.map(p => (p === 'file' ? pt(p, dropsAt(it.page as ServiceId, 'many')[0].note) : pt(p === first ? first : p))))] }
  }
  const word = (id: WordId): Reply => { const w: Word = words[id]; return { say: w.text[say], calls: w.place && on(w.place) ? [pt(w.place, w.note)] : [] } }
  const setting = (to: string, en: string, id: string): Reply => ({ say: S(en, id), calls: [['change_setting', { to }]] })
  const about = (id: ServiceId): Reply => {
    const p = purposes[id], there = where.page === id
    return { say: `${nm(id)}: ${small(p.why[say])} ${S('It won’t tell you', 'Yang tidak ditunjukkannya:')} ${small(p.limit[say])}${there ? '' : S(' Shall I open it?', ' Perlu saya bukakan?')}`, calls: there && on('purpose') ? [pt('purpose')] : [] }
  }
  /** A page, or a service, by its name. The longest name wins, so "In-house face search" isn't taken for something shorter. */
  const named = (): PageId | undefined => [...pages, ...services.filter(s => !s.connected)].flatMap(p => [clean(p.name.en), clean(p.name.id)].filter(n => n.length > 3 && ` ${q} `.includes(` ${n} `)).map(n => [n.length, p.id] as const)).sort((a, b) => b[0] - a[0])[0]?.[1] ?? also.find(([r]) => r.test(q))?.[1]

  // ---- Small talk
  if (is(/^(hi|hello|hey|halo|hai|good (morning|afternoon|evening)|selamat (pagi|siang|sore|malam))( bishop| there| semua)?$/)) return { say: S('Hello! Tell me what you have or what you’re looking for.', 'Halo! Ceritakan apa yang Anda punya atau cari.') }
  if (is(/^(ok |okay |great |oke |baik )?(thanks|thank you|thx|terima kasih|makasih|trims)\b/)) return { say: S('You’re welcome.', 'Sama-sama.') }
  if (is(/\b(who|what) are you\b|\bare you (an? )?(ai|bot|human|robot|person)\b|\b(siapa|apa) (kamu|anda)\b$|\b(kamu|anda) (siapa|robot|manusia|ai)\b|\bwho (made|built|created) you\b|\bsiapa yang (membuat|menciptakan)( kamu| anda)?$/)) return { say: S('I’m the assistant of Bishop. I know my way around this site: I can take you to a page, show you where something is and explain what it means. I can’t see your files or results.', 'Saya asisten Bishop. Saya mengenal situs ini: saya dapat mengantar Anda ke halaman, menunjukkan letak sesuatu, dan menjelaskan artinya. Saya tidak dapat melihat berkas atau hasil Anda.') }
  if (is(/\bwhat (can|do) you do\b|\bwhat can i (ask|do here)\b|^(help|help me|bantuan|bantu saya)$|\b(apa yang|apa saja yang) (dapat|bisa) (anda|kamu|saya)\b|\bbisa apa\b/)) return { say: S('Tell me what you have, such as a selfie, a contract or a recording, and I’ll open the service that fits. I can also:\n- explain a word, a score or a page\n- show you where to press\n- switch to dark mode, or to Indonesian\n\nStarting a check and deciding stay with you.', 'Ceritakan apa yang Anda punya, misalnya swafoto, kontrak, atau rekaman, dan saya buka layanan yang sesuai. Saya juga dapat:\n- menjelaskan istilah, skor, atau halaman\n- menunjukkan apa yang perlu ditekan\n- beralih ke mode gelap, atau ke bahasa Inggris\n\nMemulai pemeriksaan dan mengambil keputusan tetap di tangan Anda.') }

  // ---- What came before
  const before = turns.slice(0, -1).findLast(t => t.role === 'assistant'), did = before?.role === 'assistant' ? before.calls : []
  if (is(/^(yes|yeah|yep|sure|ok|okay|please|please do|do it|go ahead|open it|ya|iya|boleh|oke|silakan|lanjut(kan)?|bukakan|buka saja)( please| tolong)?$/)) {
    const said = before?.role === 'assistant' && before.text.includes('?') ? /\*\*(.+?)\*\*/.exec(before.text)?.[1] : '', id = said ? pages.find(p => Object.values(p.name).includes(said))?.id : undefined
    if (id) { if (!may(id)) return refuse(id); const s = serviceById(id); return s && !mine(s.id) ? send(s.id) : { say: S(`Here’s ${nm(id)}.`, `Ini ${nm(id)}.`), calls: [...open(id), ...(s && s.id !== 'model-registry' ? [pt('file', dropsAt(s.id)[0].note)] : [])] } }
    return { say: S('What would you like me to open or explain?', 'Apa yang ingin Anda buka atau tanyakan?') }
  }
  if (is(/^(no|nope|no thanks|not now|tidak|tidak usah|nggak|jangan)( thanks| terima kasih)?$/)) return { say: S('All right.', 'Baik.') }
  if (is(/^(undo|undo (that|it)|change (it|that) back|put it back|revert|batalkan|urungkan|kembalikan|ubah kembali)\b/)) {
    const to = did.find(c => c.name === 'change_setting')?.input.to as string | undefined, back: Record<string, string> = { 'dark-mode': 'light-mode', 'light-mode': 'dark-mode', english: 'indonesian', indonesian: 'english', 'stop-picture': 'move-picture', 'move-picture': 'stop-picture' }
    return to && back[to] ? setting(back[to], 'I’ve changed it back.', 'Sudah saya kembalikan.') : { say: S('There’s no setting to change back. Everything else I do only opens or shows something.', 'Tidak ada pengaturan yang perlu dikembalikan. Selain itu, saya hanya membuka atau menunjukkan sesuatu.') }
  }
  if (is(/^(go |take me )?back$|^go back\b|^(kembali|balik)$/)) { const was = turns.slice(0, -1).findLast(t => t.role === 'user' && t.where.page !== where.page && t.where.page !== 'unknown'), id = (was?.role === 'user' ? was.where.page : 'start') as PageId; return { say: S(`Back to ${nm(id)}.`, `Kembali ke ${nm(id)}.`), calls: open(id) } }

  // ---- What stays with the person
  if (last.text.includes('[…]') && !is(/\b(photos?|selfies?|pictures?|images?|recordings?|contracts?|documents?|scans?|foto|swafoto|gambar|rekaman|kontrak|dokumen|tanda tangan)\b/)) return { say: S('I can’t look anything up by number, and long numbers are left out to keep them private. Tell me what you have instead, such as a photo or a document.', 'Saya tidak dapat mencari apa pun lewat nomor, dan nomor panjang tidak disertakan demi privasi. Ceritakan saja apa yang Anda punya, misalnya foto atau dokumen.') }
  const means = is(/\b(what|whats|mean|means|meaning|explain|definition|why|how|apa|apakah|arti|artinya|maksud|maksudnya|fungsi|jelaskan|mengapa|kenapa|bagaimana|gimana)\b/)
  if (is(/\b(set|move|put|lower|raise|drag|atur|geser|naikkan|turunkan)\b.*\b(thresholds?|ambang)\b/)) return { say: S(`The threshold is yours to set.${on('threshold') ? ' Drag this handle, and the numbers follow along.' : ' It’s on the page once you’ve checked many files at once.'}`, `Ambang diatur oleh Anda sendiri.${on('threshold') ? ' Geser tuas ini, dan angkanya ikut berubah.' : ' Letaknya di halaman hasil, setelah Anda memeriksa banyak berkas sekaligus.'}`), calls: on('threshold') ? [pt('threshold')] : [] }
  const download = is(/\b(download|export|unduh|mengunduh|ekspor|mengekspor)\b/), sheetHere = on('result-sheet')
  if ((on('export') ? download || !sheetHere : download && !sheetHere) && is(/\b(download|save|keep|export|unduh|mengunduh|simpan|menyimpan|ekspor|mengekspor)\b.*\b(results?|scores?|lists?|tables?|pairs?|answers?|hasil|hasilnya|skor|skornya|daftar|daftarnya|tabel|tabelnya|jawaban|jawabannya)\b/)) return word('export')
  if (is(/\b(test|try|check|add|uji|menguji|tambah|menambah|menambahkan)\b.*\b(right answers?|jawaban (yang )?benar)\b/)) return word('right-answers')
  if (on('answer') && service && (is(/\b(is|are|do|does) (it|this|they|these|he|she) (a |the |look |both )?(match|same|fake|real|spoof|edited|live|alike)\b|\b(read|interpret|understand|mean|means|say|says|membaca|arti|artinya|maksud|baca)\b.*\b(answer|results?|this|jawaban|hasil|ini)\b|\b(apakah|apa) (ini |mereka |keduanya )?(cocok|sama|asli|palsu)\b|\bwhat did it find\b|\b(same|match|fake|real|sama|cocok|asli|palsu)\b.*\b(or not|atau (bukan|tidak))\b|^(so|jadi)\b.*\b(same|match|fake|real|sama|cocok|asli|palsu)\b/) && !is(/\b(unclear|threshold|score|belum jelas|ambang|skor)\b/)))
    return { say: S(`I can’t see your files or the answer, but this is how to read it. ${start(guides[service.id].en, 2)} What to do with it is your decision.`, `Saya tidak dapat melihat berkas atau jawabannya, tetapi begini cara membacanya. ${start(guides[service.id].id, 2)} Selanjutnya adalah keputusan Anda.`), calls: [pt('answer')] }
  if (is(/\b(upload|choose|pick|add|drop|unggah(kan)?|pilihkan|masukkan)\b.*\b(for me|untuk saya)\b|\bpilihkan\b/)) return { say: S('I can’t reach your files, so choosing one is up to you.', 'Saya tidak dapat menjangkau berkas Anda, jadi Anda sendiri yang memilihnya.'), calls: on('file') ? [pt('file')] : [] }
  if (onService && is(/\b(run|start|do|begin|jalankan|mulai|mulaikan|lakukan)\b (the |this |a )?(check|it|search|comparison|pemeriksaan(nya)?|pengecekan(nya)?|pencarian(nya)?)\b/)) return !mine(onService.id) ? send(onService.id) : on('start-button') || on('file') ? { say: S('Starting a check is up to you. Choose the file first, and then press the button.', 'Memulai pemeriksaan ada di tangan Anda. Pilih dulu berkasnya, lalu tekan tombolnya.'), calls: [...(on('file') ? [pt('file', dropsAt(onService.id)[0].note)] : []), ...(on('start-button') ? [pt('start-button')] : [])] } : { say: S('Starting a check is up to you.', 'Memulai pemeriksaan ada di tangan Anda.') }
  if (is(/\b(another|other|next|different) (check|service)\b|\b(pemeriksaan|layanan) (lain|lainnya|berikutnya)\b/) && is(/\b(use|send|take|move|pass|pakai|gunakan|kirim|bawa|pindahkan|lanjutkan)\b/)) return on('send-on')
    ? { say: S('This takes the picture straight to another check.', 'Ini membawa gambarnya langsung ke pemeriksaan lain.'), calls: [pt('send-on')] }
    : { say: S(`Run one check first. **${places['send-on'][0].en}**, under the answer, then takes the same picture along.`, `Jalankan satu pemeriksaan dulu. Setelah itu, **${places['send-on'][0].id}** di bawah jawabannya membawa gambar yang sama.`) }
  if (is(/\b(sign|log) ?(me )?out\b(?!.*\b(why|by itself)\b)|^(keluar|logout)$|\b(cara|ingin|mau) keluar\b/) && !is(/\b(was|got|been|why)\b/)) return { say: S('You sign out yourself, from this menu.', 'Anda dapat keluar sendiri lewat menu ini.'), calls: [pt('account')] }

  // ---- Settings
  const photo = is(/\b(photos?|pictures?|images?|foto|gambar|selfie|swafoto)\b/), wish = short < 4 || is(/\b(make|switch|turn|change|go|use|set|put|mode|theme|enable|activate|speak|ubah|ganti|jadikan|buat|pakai|gunakan|aktifkan|nyalakan|mode|tema|tolong|please|too|terlalu|hurts?|silau)\b/)
  if (!photo && !is(/\b(what|apa) (is|itu)\b/)) {
    if (is(/\b(too (bright|light|white)|terlalu (terang|silau|putih)|hurts? my eyes|silau|lights? off|(turn|switch) off the lights?|matikan lampu\w*)\b/) || (wish && is(/\b(dark|darker|night|gelap|malam)\b/) && !is(/\b(too dark|terlalu gelap)\b/))) return where.mode === 'dark' ? { say: S('It’s already in dark mode.', 'Situs ini sudah dalam mode gelap.') } : setting('dark-mode', 'Dark mode it is.', 'Saya beralih ke mode gelap.')
    if (wish && is(/\b(light|bright|brighter|day|terang|siang|too dark|terlalu gelap)\b/)) return where.mode === 'light' ? { say: S('It’s already in light mode.', 'Situs ini sudah dalam mode terang.') } : setting('light-mode', 'Light mode it is.', 'Saya beralih ke mode terang.')
    // “Indonesia” alone can also be about the country.
    if ((is(/\b(indonesian|bahasa indonesia)\b/) || (is(/\bindonesia\b/) && !means && (short < 3 || is(/\b(switch|change|set|turn|make|use|speak|to|into|ganti\w*|ubah|ke|pakai|gunakan)\b/)))) && !is(/\binggris|english\b/)) return lang === 'id' ? { say: S('The site is already in Indonesian.', 'Situs ini sudah dalam bahasa Indonesia.') } : setting('indonesian', 'I’ve switched the site to Indonesian.', 'Saya beralih ke bahasa Indonesia.')
    if (is(/\b(english|inggris)\b/)) return lang === 'en' ? { say: S('The site is already in English.', 'Situs ini sudah dalam bahasa Inggris.') } : setting('english', 'I’ve switched the site to English.', 'Saya beralih ke bahasa Inggris.')
    if (is(/\b(change|switch|ganti|ubah)\b.*\b(language|bahasa)\b/)) return setting(lang === 'en' ? 'indonesian' : 'english', 'I’ve switched the language.', 'Bahasanya sudah saya ganti.')
  }
  if (is(/\b(stop|freeze|pause|hold|hentikan|matikan|diamkan)\b.*\b(picture|animation|moving|movement|numbers|digits|background|gambar|animasi|bergerak|gerakan|angka|latar)\b/)) return where.still ? { say: S('The picture is already standing still.', 'Gambarnya sudah diam.') } : setting('stop-picture', 'The picture on the start page stands still now.', 'Gambar di halaman awal sekarang diam.')
  if (is(/\b(start|resume|play|animate|jalankan|nyalakan|gerakkan)\b.*\b(picture|animation|moving|numbers|digits|background|gambar|animasi|angka|latar)\b/)) return where.still ? setting('move-picture', 'The picture on the start page moves again.', 'Gambar di halaman awal bergerak lagi.') : { say: S('The picture is already moving.', 'Gambarnya sudah bergerak.') }
  const nth = /\b(?:engine|mesin) (?:number |nomor )?([123])\b/.exec(q)?.[1] ?? { first: '1', one: '1', pertama: '1', satu: '1', second: '2', two: '2', kedua: '2', dua: '2', third: '3', three: '3', ketiga: '3', tiga: '3' }[/\b(first|second|third) engine\b|\b(?:engine|mesin)(?: yang)? (one|two|three|pertama|kedua|ketiga|satu|dua|tiga)\b/.exec(q)?.slice(1).find(Boolean) ?? '']
  if (nth && onService && !means) return !mine(onService.id) ? send(onService.id) : optionsOf(onService.id).some(o => o.id === `engine-${nth}`) ? { say: S(`Engine ${nth} it is.`, `Mesin ${nth} sudah saya pilih.`), calls: [['choose_option', { option: `engine-${nth}` }]] } : { say: S('This service doesn’t have that engine.', 'Layanan ini tidak memiliki mesin tersebut.') }

  // ---- The activity log
  const days = when(q, today), logs = is(/\b(logs?|fail(ed|ures?)?|errors?|gagal|rejected|ditolak|activity|aktivitas|signed in|sign ins?|logged in|masuk|used|ran|did|memakai|menjalankan|menggunakan|happened|terjadi)\b/)
  if ((days && logs) || is(/\b(show|list|see|which|find|tampilkan|lihat|cari|daftar)\b.*\b(failed|gagal|rejected|ditolak)\b/) || is(/\bwho (signed in|logged in|used|ran)\b|\bsiapa (saja )?yang (masuk|memakai|menjalankan|menggunakan)\b(?!.*tidak)/) || (here === 'activity-log' && is(/\b(show|only|just|filter|tampilkan|hanya|saring)\b/) && is(/\b(face|voice|signature|failed|rejected|wajah|suara|tanda tangan|gagal|ditolak)\b/))) {
    if (!may('activity-log')) return refuse('activity-log')
    const f: Record<string, string> = { ...days }, person = /\b(?:by|for|of|from|did|oleh|milik|dilakukan|dijalankan|aktivitas) ([a-z]{3,})\b/.exec(first)?.[1]
    if (is(/\b(fail(ed|ures?)?|errors?|gagal)\b/)) f.outcome = 'failed'; else if (is(/\b(rejected|ditolak)\b/)) f.outcome = 'rejected'
    if (is(/\b(sign(ed)? ins?|signed in|logged in|masuk)\b/)) f.area = 'account'; else if (is(/\b(face|wajah)\b/)) f.area = 'face'; else if (is(/\b(voice|suara)\b/)) f.area = 'voice'; else if (is(/\b(signature|tanda tangan)\b/)) f.area = 'signature'
    if (person && !known.has(person)) f.person = person
    return { say: S('Here’s the activity log with those filters. It shows who did what and whether it worked, never what a check found.', 'Ini log aktivitas dengan filter tersebut. Isinya siapa melakukan apa dan apakah berhasil, tanpa hasil pemeriksaannya.'), calls: [['filter_activity', f]] }
  }

  // ---- Why something doesn't open
  if (is(/\b(why|cant|cannot|mengapa|kenapa|tidak (bisa|dapat))\b.*\b(open|use|access|see|locked|buka|membuka|memakai|menggunakan\w*|akses|terkunci)\b|\blocked\b|\bterkunci\b/)) {
    const id = serviceById(named() ?? '')?.id ?? onService?.id
    if (id && !me.available.includes(id)) return { say: S(`An administrator has turned ${nm(id)} off for everyone.`, `Administrator menonaktifkan ${nm(id)} untuk semua orang.`) }
    if (id && waiting(id)) return { say: S(`You’ve already asked for ${nm(id)}, and you’re waiting for a decision. The start page tells you as soon as it’s there.`, `Anda sudah meminta akses ke ${nm(id)} dan sedang menunggu keputusan. Halaman awal memberi tahu Anda begitu keputusannya ada.`) }
    if (id && !mine(id)) return { say: S(`Your roles don’t include ${nm(id)}. Here’s the request: say what you need it for, and an administrator decides.`, `Peran Anda tidak mencakup ${nm(id)}. Ini formulir permintaannya: jelaskan keperluan Anda, lalu administrator yang memutuskan.`), calls: [['ask_for_access', { service: id }]] }
    if (id) return { say: S(`You can use ${nm(id)}.${here === id ? ' Choose a file here to begin.' : ''}`, `Anda dapat memakai ${nm(id)}.${here === id ? ' Pilih berkas di sini untuk memulai.' : ''}`), calls: [...open(id), ...(id === 'model-registry' ? [] : [pt('file')])] }
    return word('access')
  }

  // ---- This page
  const page = pageAt(here === 'documentation' && where.reading ? `/docs/${where.reading}` : pageById(here)?.to ?? '')
  if (is(/\b(how|show me how|explain|bagaimana|gimana|jelaskan|tunjukkan)\b.*\b(this|here|page|halaman|ini)\b.*\b(works?|use|used|start|begin|page|pakai|memakai|digunakan|menggunakan|bekerja|mulai|halaman)\b|\bhow (does|do) (this|it|i use this) ?(work)?$|\b(use|pakai|memakai|menggunakan) (this|the|it|ini|halaman)( page| service| ini| halaman| layanan)?$|\b(show|explain|tunjukkan|jelaskan) (me )?(this|the)? ?(page|halaman)\b/) || is(/\b(tour|show me around|what now|what do i do( now| here)?|apa yang harus saya lakukan|langkah)\b/)) {
    if (onService && !mine(onService.id)) return about(onService.id)
    if (onService) {
      const steps = (['ways', 'file', 'second-file', 'questions', 'category', 'sample-rate', 'calibrations', 'engine', 'find-model', 'add-version', 'start-button'] as PlaceId[]).filter(on), drops = dropsAt(onService.id)
      if (on('answer')) return { say: S('This is what the engine found. You can put it on one page to keep, or take the picture to another check.', 'Ini yang ditemukan mesin. Anda dapat menyusunnya dalam satu halaman untuk disimpan, atau membawa gambarnya ke pemeriksaan lain.'), calls: (['answer', 'result-sheet', 'send-on', 'threshold', 'export'] as PlaceId[]).filter(on).slice(0, 3).map(p => pt(p)) }
      if (steps.length) return { say: S(`${why(onService.id)} ${steps.length > 1 ? `It takes ${['two', 'three', 'four', 'five', 'six'][steps.length - 2] ?? 'a few'} steps, and I’ll show you each one.` : ''}`.trim(), `${why(onService.id)} ${steps.length > 1 ? `Ada ${['dua', 'tiga', 'empat', 'lima', 'enam'][steps.length - 2] ?? 'beberapa'} langkah, dan saya tunjukkan satu per satu.` : ''}`.trim()), calls: steps.map(p => pt(p, drops.find(d => d.place === p)?.note)) }
      return about(onService.id)
    }
    if (page) { const there = page.places.filter(on).slice(0, 4); return { say: `${page.what[say]}.`, calls: there.map(p => pt(p)) } }
  }
  if (service && is(/\b(what|whats|apa|untuk apa)\b.*\b(this|for|ini|untuk)\b/) && short < 7 && !named()) return about(service.id)

  // ---- Files, privacy, contact and other facts that need no "what does it mean"
  const many = is(/\b(many|all|hundreds?|dozens?|lots|several|bulk|batch|zip|at once|banyak|semua|ratusan|puluhan|sekaligus|massal)\b/) || /\b\d{2,3} (photos?|selfies?|pictures?|foto|swafoto|gambar)\b/.test(q), need = needs.find(([r]) => r.test(q))?.[1]
  const fact = facts.find(([r]) => r.test(q))?.[1], how = howTo.find(([r]) => r.test(q))?.[1], id = named()
  if (!how && !id && is(/\bwhere\b.*\b(files?|photos?|pictures?|images?|selfies?|scans?|documents?|recordings?|zip|it|this)\b.*\b(go|goes|belongs?)\b|\b(where|how)\b.*\b(put|drop|upload|send|add|attach)\b.*\b(files?|photos?|pictures?|images?|selfies?|scans?|documents?|recordings?|zip|it|this|them)\b|\b(di ?mana|ke ?mana|bagaimana|gimana|cara)\b.*\b(unggah|mengunggah|taruh|menaruh|letakkan|meletakkan|masukkan|memasukkan|kirim|mengirim)\b.*\b(foto|berkas|gambar|swafoto|rekaman|dokumen|zip)(nya)?\b/)) {
    if (onService && !mine(onService.id)) return send(onService.id)
    if (onService && on('file')) return { say: S('It goes here.', 'Letaknya di sini.'), calls: dropsAt(onService.id, many && optionsOf(onService.id).some(o => o.id === 'many-at-once') ? 'many' : undefined).filter(d => on(d.place)).map(d => pt(d.place, d.note)) }
    if (!onService && !need) return { say: S('That depends on what you’d like to find out. Tell me, such as “Is this selfie of a real person?”, and I’ll take you to the right page.', 'Itu tergantung pada apa yang ingin Anda ketahui. Tulis saja, misalnya “Apakah swafoto ini asli?”, lalu saya bukakan halaman yang tepat.') }
  }
  if (here === 'users' && is(/\b(remove|delete|edit|change|block|deactivate|hapus|ubah|blokir|nonaktifkan)\b/)) return task('change-user')
  if (how && !(how === 'change-user' && need && !is(/\b(access|akses|roles?|peran)\b/)) && !(how === 'every-pair' && !photo && !is(/\b(set|kumpulan)\b/)) && !(id && serviceById(id) && how !== 'switch-service' && how !== 'every-pair' && how !== 'enroll-person' && how !== 'add-model' && how !== 'see-usage')) return task(how)
  if (fact && !(id && serviceById(id) && fact !== 'access' && fact !== 'down') && !(need && fact === 'files' && many && !is(/\b(which|how (many|big|large)|berapa|maksimal|format)\b/)) && !(fact === 'files' && need && !is(/\b(which|what|how (many|big|large)|berapa|apa|maksimal|formats?|size|ukuran)\b/)) && !(fact === 'down' && need && !id)) {
    if (fact === 'access' && id && serviceById(id)) return send(id as ServiceId)
    return word(fact)
  }
  // ---- Where things are
  const spot = need && !is(/\b(where|di ?mana)\b/) ? undefined : spots.find(([r]) => r.test(q))
  if (spot && !(id && serviceById(id))) {
    const lead: Partial<Record<PlaceId, Text>> = { 'recent-checks': x('Your latest checks are on the start page. Bishop doesn’t keep what they found, only that you ran them.', 'Pemeriksaan terakhir Anda ada di halaman awal. Bishop tidak menyimpan hasilnya, hanya bahwa Anda menjalankannya.'), 'most-used': x('They’re on the start page, under the search. Bishop puts them there after your first few checks.', 'Letaknya di halaman awal, di bawah pencarian. Bishop menampilkannya setelah beberapa pemeriksaan pertama Anda.') }
    return { say: (lead[spot[2]] ?? x('It’s here.', 'Letaknya di sini.'))[say], calls: [...(spot[1] ? open(spot[1]) : []), pt(spot[2])] }
  }
  // ---- Words
  const meaning = meanings.find(([r]) => r.test(q))?.[1]
  if (meaning && !(id && serviceById(id)) && (short < 4 || is(/\b(what|whats|mean|means|meaning|explain|definition|apa|arti|artinya|maksud|maksudnya|fungsi|jelaskan|berarti)\b/) || (meaning === 'score' && is(/\b(high|higher|low|lower|good|bad|better|tinggi|rendah|bagus|baik)\b/))) && !(need && short > 6 && !is(/\b(mean|means|arti|artinya|maksud)\b/))) return word(meaning)

  // ---- Pages and services by name
  if (id) {
    const s = serviceById(id), page = pageById(id), two = pages.filter(p => serviceById(p.id) && [clean(p.name.en), clean(p.name.id)].some(n => q.includes(n)))
    if (s && two.length > 1 && is(/\b(difference|differ|versus|vs|or|between|beda|bedanya|perbedaan|atau|antara)\b/)) return { say: two.slice(0, 2).map(p => `${nm(p.id)}: ${small(purposes[p.id as ServiceId].why[say])}`).join('\n\n') }
    if (s && is(/\b(guide|documentation|manual|read (all|more)|panduan|dokumentasi|selengkapnya)\b/)) return { say: S(`Here’s everything about ${nm(id)}.`, `Ini penjelasan lengkap tentang ${nm(id)}.`), calls: [['open_guide', { service: id }]] }
    if (s && !s.connected) return send(s.id)
    if (s && is(/\b(what|whats|does|do|for|explain|apa|itu|fungsi|kegunaan|untuk apa|jelaskan|when|kapan)\b/) && !is(/\b(open|go|take|show|use|start|buka|bukakan|ke|pakai|tampilkan)\b/)) return about(s.id)
    if (s && is(/\b(read|score|result|interpret|membaca|hasil|skor)\b/)) return { say: start(guides[s.id][say], 3), calls: [] }
    if (page?.need && !may(id)) return refuse(id)
    if (s) { if (!me.available.includes(s.id) || !mine(s.id)) return send(s.id); return { say: S(`${here === id ? 'You’re already there.' : `Here’s ${nm(id)}.`} ${why(s.id)}`, `${here === id ? 'Anda sudah di sana.' : `Ini ${nm(id)}.`} ${why(s.id)}`), calls: [...open(id), ...(s.id === 'model-registry' ? [] : [pt('file', dropsAt(s.id)[0].note)])] } }
    return { say: here === id ? S('You’re already there.', 'Anda sudah di sana.') : S(`Here’s ${nm(id)}.`, `Ini ${nm(id)}.`), calls: open(id) }
  }

  // ---- What someone has or needs
  if (Array.isArray(need)) return { say: S(`Do you want to know if someone was really in front of the camera, or if the picture was edited? ${nm(need[0])} does the first, and ${nm(need[1])} the second.`, `Apakah Anda ingin tahu bahwa orangnya benar-benar berada di depan kamera, atau bahwa gambarnya diedit? ${nm(need[0])} untuk yang pertama, dan ${nm(need[1])} untuk yang kedua.`) }
  if (need) return send(need, { many })
  if (many && photo) return { say: words.files.text[say] + S(' What would you like to know about them?', ' Apa yang ingin Anda ketahui dari foto-foto itu?'), calls: [] }
  // ---- What colleagues wrote
  const telling = q.split(' ').filter(w => w.length > 3 && !EN.has(w) && !ID.has(w) && !common.includes(w) && !lain.includes(w)), page2 = docs.map(d => { const l = readIn(d.title, say), text = clean(`${d.title[l]} ${d.body[l]}`); return { d, l, n: telling.filter(w => text.includes(w)).length } }).sort((a, b) => b.n - a.n)[0]
  if (page2 && page2.n > 1 && page2.n >= telling.length * 0.6) return { say: `${S('Your colleagues wrote about this:', 'Rekan Anda menulis tentang ini:')} ${start(page2.d.body[page2.l].split('\n')[0], 2)}`, calls: [] }
  const found = rank(q, connected.filter(s => me.available.includes(s.id)), say), best = found[0]
  if (best && best.hits >= Math.max(1, best.of * 0.5) && best.n <= best.hits * 2) return found[1] && found[1].n === best.n && best.hits < 2 ? { say: S(`It could be ${nm(best.s.id)} or ${nm(found[1].s.id)}. What do you want to know about it?`, `Bisa ${nm(best.s.id)} atau ${nm(found[1].s.id)}. Apa yang ingin Anda ketahui?`) } : send(best.s.id, { many })
  const look = /^(?:search(?: for)?|find|look for|look up|cari|carikan) (.{3,40})$/.exec(first)?.[1]
  if (look) return { say: S('This is what the search finds.', 'Ini yang ditemukan oleh pencarian.'), calls: [['search_services', { words: look }]] }
  return { say: S('I only know my way around Bishop, and I’m not sure what you mean. Tell me what you have, such as a selfie or a contract, or what you’d like to do here.', 'Saya hanya mengenal Bishop, dan saya belum menangkap maksud Anda. Ceritakan apa yang Anda punya, misalnya swafoto atau kontrak, atau apa yang ingin Anda lakukan di sini.') }
}
