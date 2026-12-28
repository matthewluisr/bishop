import { portraits } from '../../art/samples'
import { connected, serviceById, type ServiceId } from '../../data/services'
import { day } from '../../lib/dates'
import type { AccessRequest, ActivityRecord, DocPage, ModelVersion, Person, Role, User } from '../types'

type StoredVersion = Omit<ModelVersion, 'moves'>
export interface Db { users: User[]; roles: Role[]; requests: AccessRequest[]; log: ActivityRecord[]; people: Person[]; models: { name: string; description: string; versions: StoredVersion[] }[]; off: ServiceId[]; /** Who turned on signing in by face. The demo keeps no photo. */ faces: Record<string, { passwordAt: string; tries: number }>; docs: DocPage[]; /** When someone got a role or a service, if it was after their account was made. */ given: Record<string, string>; next: number }
const DAY = 86_400_000
/** Everyone the pretend company directory knows, including one person who isn't set up in Bishop. */
export const directory: Record<string, string> = { 'dodi.r': 'Operations' }

export function seed(): Db {
  const now = Date.now(), ago = (days: number, minutes = 0) => new Date(now - days * DAY - minutes * 60_000).toISOString()
  const engines = connected.filter(s => s.runsIn === 'engine').map(s => s.id)
  const one = (id: string, name: string, ...services: ServiceId[]): Role => ({ id, name, description: `Only ${services.map(x => serviceById(x)!.name.en.toLowerCase()).join(', ').replace(/, ([^,]+)$/, ' and $1')}`, permissions: [], services })
  const roles: Role[] = [
    { id: 'r1', name: 'Super administrator', description: 'Every service, plus people, roles, switches and documentation', permissions: ['manage-users', 'review-requests', 'view-activity'], services: engines },
    { id: 'r2', name: 'Administrator', description: 'Every service, plus access requests and the log', permissions: ['review-requests', 'view-activity'], services: engines },
    { id: 'r3', name: 'User', description: 'File tools only', permissions: [], services: [] },
    one('r4', 'Face matching', 'face-matching', 'face-detection'), one('r5', 'Face search', 'face-search-inhouse'), one('r6', 'Liveness', 'spoof-detection', 'face-liveness'),
    one('r7', 'Voice', 'voice-liveness'), one('r8', 'Signature', 'signature-extraction'), one('r9', 'Content screening', 'nudity-detection', 'sensitive-crop', 'deepfake-detection'), one('r10', 'Image enhancer', 'image-enhancer'),
  ]
  const u = (id: number, username: string, displayName: string, department: string | null, roleIds: string[], more: Partial<User> = {}): User =>
    ({ id: `u${id}`, username, displayName, department, status: 'active', roleIds, extraServices: [], createdAt: ago(200 - id * 9), lastSignInAt: ago(id % 5, id * 47), ...more })
  const users = [
    u(1, 'sari.w', 'Sari Wulandari', 'Compliance', ['r4', 'r8', 'r9'], { extraServices: [{ serviceId: 'voice-liveness', expiresOn: day(45) }] }),
    u(2, 'rina.k', 'Rina Kartikasari', 'IT Administration', ['r1']), u(3, 'budi.s', 'Budi Santoso', 'Investigations', ['r2']), u(4, 'tri.h', 'Tri Hartono', null, ['r3'], { lastSignInAt: null }),
    u(5, 'dewi.a', 'Dewi Anggraini Kusumawardhani Prasetyaningtyas Hadiwijaya', 'Risk & Safety Operations (South-East Regional Joint Committee)', ['r9'], { status: 'disabled' }),
    u(6, 'agus.p', 'Agus Pranoto', 'Operations', ['r8']), u(7, 'maya.l', 'Maya Lestari', 'Investigations', ['r4', 'r5', 'r6']), u(8, 'yoga.n', 'Yoga Nugraha', 'Risk', ['r9', 'r10']),
    u(9, 'lina.m', 'Lina Marlina', 'Compliance', ['r4']), u(10, 'hendra.g', 'Hendra Gunadi', 'Operations', ['r3'], { status: 'disabled' }), u(11, 'putri.r', 'Putri Rahmawati', 'Compliance', ['r4', 'r10']),
    u(12, 'eko.w', 'Eko Widodo Saputra', 'Investigations', ['r5', 'r7']), u(13, 'nadia.f', 'Nadia Fitriani', 'Risk', ['r9']), u(14, 'bayu.a', 'Bayu Adiputra', 'IT Administration', ['r1']),
  ]
  users.forEach(x => { directory[x.username] = x.department ?? 'Operations' })
  const q = (id: string, userId: string, userName: string, serviceId: ServiceId, reason: string, createdAt: string, more: Partial<AccessRequest> = {}): AccessRequest =>
    ({ id, userId, userName, department: null, roleNames: [], serviceId, reason, createdAt, status: 'pending', decidedBy: null, decidedAt: null, note: '', expiresOn: null, ...more })
  const requests = [
    q('q1', 'u9', 'Lina Marlina', 'face-search-inhouse', 'Checking duplicate enrollments for the quarterly audit.', ago(0, 95)), q('q2', 'u6', 'Agus Pranoto', 'voice-liveness', 'Phone verification pilot.', ago(1, 40)),
    q('q3', 'u1', 'Sari Wulandari', 'voice-liveness', 'Checking caller recordings for compliance cases.', ago(6), { status: 'approved', decidedBy: 'Budi Santoso', decidedAt: ago(5), expiresOn: day(45) }),
    q('q4', 'u13', 'Nadia Fitriani', 'face-search-external', 'Would like to try it.', ago(9), { status: 'declined', decidedBy: 'Bayu Adiputra', decidedAt: ago(8), note: 'Please add the case or project this is for.' }),
  ]
  const p = (ref: string, description: string, tags: string[], photos: string[], days: number): Person => ({ ref, description, tags, photos: photos.map((url, i) => ({ id: `${ref}-${i}`, url })), createdAt: ago(days) })
  const people = [
    p('P-77812', 'Ratna Wijayanti', ['branch-04', 'teller'], [portraits.sariId, portraits.sariCasual], 40), p('P-77813', 'Fitri Handayani', ['branch-02'], [portraits.bobTwo], 38), p('P-77900', 'Nur Aisyah', ['branch-04', 'supervisor'], [portraits.veil], 21),
    p('P-78114', 'Joko Prasetyo', ['vendor'], [portraits.man], 12), p('P-78120', 'Slamet Riyanto', [], [portraits.elder], 3),
  ]
  const v = (version: string, stage: ModelVersion['stage'], note: string): StoredVersion => ({ version, stage, note, asked: null })
  const models = [
    { name: 'face-matcher', description: 'Compares two faces', versions: [v('4', 'testing', 'Trained with more photos taken in low light.'), v('3', 'live', 'Better with glasses and head coverings.'), v('2', 'retired', '')] },
    { name: 'spoof-checker', description: 'Tells a live face from a print or a screen', versions: [v('2', 'live', 'Fewer false alarms from reflections.'), v('1', 'retired', 'First version.')] },
    { name: 'signature-finder', description: '', versions: [v('1', 'new', 'First version.')] },
  ]
  const docs: DocPage[] = [
    { id: 'd1', serviceId: null, version: 1, updatedAt: ago(12), updatedBy: 'Rina Kartikasari', title: { en: 'Your first day with Bishop', id: 'Hari pertama Anda dengan Bishop' }, body: {
      en: `Bishop helps you check faces, voices, signatures and images. It gives you a reason to look closer. **The decision stays yours.**

## Before your first check

1. Open **All services** and see which ones you can use.
2. If one is locked, ask for access and say what it’s for.
3. Read the guide of the service you’ll use most.

## Good habits

- Only check files that belong to a case you’re working on.
- Write down what you saw yourself, not just the score.
- Ask a colleague to look when a result says **unclear**.`,
      id: `Bishop membantu Anda memeriksa wajah, suara, tanda tangan, dan gambar. Hasilnya menjadi alasan untuk melihat lebih teliti. **Keputusan tetap di tangan Anda.**

## Sebelum pemeriksaan pertama

1. Buka **Semua layanan** dan lihat mana yang dapat Anda gunakan.
2. Jika ada yang terkunci, minta akses dan jelaskan keperluannya.
3. Baca panduan layanan yang paling sering akan Anda gunakan.

## Kebiasaan baik

- Periksa hanya berkas yang terkait dengan kasus Anda.
- Catat apa yang Anda lihat sendiri, bukan hanya skornya.
- Minta rekan ikut melihat bila hasilnya **belum jelas**.` } },
    { id: 'd2', serviceId: 'face-matching', version: 1, updatedAt: ago(4), updatedBy: 'Bayu Adiputra', title: { en: 'Which two photos to compare', id: 'Dua foto mana yang dibandingkan' }, body: {
      en: `Start with the newest photo you have, and compare it with the one on the ID card.

- Choose photos where the person looks straight at the camera.
- Leave out photos with a filter or strong shadows.
- If the ID photo is more than ten years old, look for a newer one first.`,
      id: `Mulailah dengan foto terbaru yang Anda miliki, lalu bandingkan dengan foto di kartu identitas.

- Pilih foto dengan wajah yang menghadap lurus ke kamera.
- Jangan gunakan foto dengan filter atau bayangan yang kuat.
- Jika foto identitas berumur lebih dari sepuluh tahun, cari foto yang lebih baru dahulu.` } },
  ]
  let r = 7
  const rand = (n: number) => (r = (r * 48271) % 2147483647) % n // A repeatable spread of past activity.
  const active = users.filter(x => x.status === 'active' && x.id !== 'u4')
  /** Access nobody has used, so the access review has something to find. */
  const idle = (username: string, id: string, days: number) => (username === 'agus.p' && id === 'signature-extraction') || (username === 'yoga.n' && id === 'image-enhancer') || (username === 'lina.m' && id !== 'encoding-converter' && days < 97)
  const log: ActivityRecord[] = Array.from({ length: 640 }, (_, i) => {
    const who = active[rand(active.length)], mine = roles.filter(x => who.roleIds.includes(x.id)), allowed = [...new Set([...mine.flatMap(x => x.services), 'encoding-converter' as ServiceId])], roll = rand(20), days = i < 64 ? Math.floor(i / 6) : 11 + Math.floor(rand(110) ** 1.02)
    const base = { id: `l${i}`, at: ago(days, 25 + (i % 6) * 70 + rand(50)), username: who.username, displayName: who.displayName, roles: mine.map(x => x.name), subject: null, serviceId: null }
    if (roll === 0) return { ...base, username: 'unknown.try', displayName: null, roles: [], area: 'account', action: 'signIn', outcome: 'rejected', code: 'badCredentials', seconds: 0 }
    if (roll < 4) return { ...base, area: 'account', action: 'signIn', outcome: 'success', code: 'ok', seconds: 1 }
    const serviceId = allowed[rand(allowed.length)], run = { ...base, serviceId, area: serviceById(serviceId)!.category, action: 'run' as const }
    if (idle(who.username, serviceId, days)) return { ...base, area: 'account', action: 'signIn', outcome: 'success', code: 'ok', seconds: 1 }
    if (serviceId === 'face-matching' && roll > 13) return { ...run, action: 'pairs', subject: '66/66', outcome: 'success', code: 'ok', seconds: 41 }
    if (serviceId === 'deepfake-detection' && roll > 12) return { ...run, action: 'batch', subject: '9/10', outcome: 'partial', code: 'partial', seconds: 62 }
    if ((i < 64 ? i % 9 === 4 || roll === 5 : i % 37 === 4) && serviceId !== 'encoding-converter') return { ...run, outcome: 'failed', code: 'unavailable', seconds: 60 }
    if (roll === 6) return { ...run, outcome: 'rejected', code: 'invalidFile', seconds: 1 }
    return { ...run, outcome: 'success', code: 'ok', seconds: 1 + rand(9) }
  })
  return { users, roles, requests, log, people, models, off: [], faces: {}, docs, given: { 'u1 voice-liveness': ago(5) }, next: 1000 }
}
