import type { Me } from '../../api'
import { serviceById, type ServiceId, type Text } from '../../data/services'
import { partOf } from './page'
import { pageAt, x } from './places'

/** To begin with, something about a service they can use. */
const firsts: [ServiceId, Text][] = [
  ['signature-extraction', x('I have a scanned contract and need the signature', 'Saya punya hasil pindai kontrak dan perlu tanda tangannya')], ['spoof-detection', x('Is this selfie of a real person?', 'Apakah swafoto ini dari orang sungguhan?')],
  ['face-matching', x('Do two photos show the same person?', 'Apakah dua foto menunjukkan orang yang sama?')], ['voice-liveness', x('Is this recording a real voice?', 'Apakah rekaman ini suara orang sungguhan?')], ['deepfake-detection', x('Was this photo edited?', 'Apakah foto ini diedit?')],
]
/** A few questions that suit the page someone is on, for when they don't know what to ask. */
export function suggestions(path: string, me: Me): Text[] {
  const page = pageAt(path), s = page && serviceById(page.id)
  if (s) {
    if (!me.services.includes(s.id as ServiceId)) return [x('Why can’t I use this?', 'Mengapa saya tidak dapat menggunakannya?'), x('What is this for?', 'Ini untuk apa?')]
    if (partOf('answer')) return [...(partOf('threshold') ? [x('What does the threshold do?', 'Apa fungsi ambang?')] : [x('How do I read this answer?', 'Bagaimana cara membaca jawaban ini?')]), ...(partOf('result-sheet') ? [x('How can I keep this answer?', 'Bagaimana cara menyimpan jawaban ini?')] : []), ...(partOf('export') ? [x('How do I save this list?', 'Bagaimana cara menyimpan daftar ini?')] : [])]
    return [x('How does this page work?', 'Bagaimana cara memakai halaman ini?'), x('What does the score mean?', 'Apa arti skornya?'), x('Which files can I use?', 'Berkas apa yang dapat saya gunakan?')]
  }
  switch (page?.id) {
    case 'full-check': return [x('How does this page work?', 'Bagaimana cara memakai halaman ini?'), x('What does each step check?', 'Apa yang diperiksa setiap langkah?')]
    case 'users': return [x('How do I add someone?', 'Bagaimana cara menambahkan orang?'), x('How do I change someone’s roles?', 'Bagaimana cara mengubah peran seseorang?'), x('Who has access they don’t use?', 'Siapa yang punya akses tetapi tidak menggunakannya?')]
    case 'access-review': return [x('How do I remove access?', 'Bagaimana cara menghapus akses?')]
    case 'roles': return [x('How do I create a role?', 'Bagaimana cara membuat peran?'), x('How do I turn off a service?', 'Bagaimana cara menonaktifkan layanan?'), x('How do I turn you off?', 'Bagaimana cara menonaktifkan Anda?')]
    case 'access-requests': return [x('How do I approve a request?', 'Bagaimana cara menyetujui permintaan?')]
    case 'activity-log': return [x('Show me what failed last week', 'Tampilkan yang gagal minggu lalu'), x('Who signed in today?', 'Siapa yang masuk hari ini?')]
    case 'usage': return [x('What counts as an engine failure?', 'Apa yang dihitung sebagai kegagalan mesin?')]
    case 'documentation': case 'first-day': return [...(me.permissions.includes('manage-users') ? [x('How do I add a page?', 'Bagaimana cara menambahkan halaman?')] : []), x('Which service checks if a photo is real?', 'Layanan mana yang memeriksa apakah foto asli?')]
    default: { const mine = firsts.filter(([id]) => me.services.includes(id)); return [...(mine.length ? mine.slice(0, 2) : firsts.slice(0, 1)).map(f => f[1]), ...(mine.length ? [] : [x('How do I get access?', 'Bagaimana cara mendapatkan akses?')]), x('What can you do?', 'Apa yang dapat Anda lakukan?')] }
  }
}
