import { strToU8, zipSync } from 'fflate'
import { blankPaper, casualPoints, emptyRoom, letterSignature, portraits } from '../../art/samples'
import { connected, openToAll, serviceById, type ServiceId } from '../../data/services'
import { day, dayOf, expired } from '../../lib/dates'
import { crop, enhance, loadImage } from '../../lib/images'
import { groupOf } from '../../lib/scores'
import { onHold, signedInAgain } from '../again'
import { reply } from './assistant'
import { ApiError, type AccessReview, type ActivityRecord, type BishopApi, type ErrorCode, type Me, type Options, type Outcome, type Permission, type PhotoEvent, type RecentCheck, type RunResult, type Sample, type Stage, type Statuses, type Tally, type User, type Verdict } from '../types'
import { demo, scenarios } from './demo'
import { directory, seed, type Db } from './seed'

const KEY = 'bishop-demo-7', SESSION = 'bishop-session-5', PASSWORD = 'bishop', HOUR = 3_600_000
interface Session { userId: string; endsAt: number; terms: boolean }
const load = <T,>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } }
const store = (key: string, v: unknown) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage blocked: stay in memory */ } }
seed() // Fills the pretend directory.
let db: Db = load<Db>(KEY) ?? seed(), session = load<Session>(SESSION)
const save = () => store(KEY, db)
const setSession = (s: Session | null) => { session = s; store(SESSION, s) }
export const resetDemo = () => { db = seed(); save(); setSession(null) }
/** What an hour does. */
export const endDemoSession = () => { if (session) setSession({ ...session, endsAt: Date.now() }); dispatchEvent(new Event('bishop-signed-out')) }

/** Three failures in a row within fifteen minutes. Choosing "Service unavailable" or "Slow answer" in the demo panel shows the same at once. */
function statuses(): Statuses {
  const out: Statuses = {}
  for (const { id, runsIn } of connected) {
    if (runsIn === 'browser' || db.off.includes(id)) continue
    const last = db.log.filter(l => l.serviceId === id && CHECKS.includes(l.action) && Date.parse(l.at) > Date.now() - 900_000 && (l.outcome !== 'rejected' || l.code.startsWith('no'))).slice(0, 3)
    if (demo.get(id) === 'unavailable') out[id] = { state: 'down', at: null }
    else if (last.length === 3 && last.every(l => l.outcome === 'failed')) out[id] = { state: 'down', at: last[0].at }
    else if (demo.get(id) === 'slow') out[id] = { state: 'slow', at: now(), seconds: 21, usual: 4 }
  }
  return out
}
const CHECKS: string[] = ['run', 'batch', 'pairs']
const median = (n: number[]) => (n.length ? n.sort((a, b) => a - b)[Math.floor((n.length - 1) / 2)] : null)

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((ok, no) => {
  const stop = () => { clearTimeout(t); no(new ApiError('cancelled')) }, t = setTimeout(() => { signal?.removeEventListener('abort', stop); ok() }, ms)
  if (signal?.aborted) stop(); else signal?.addEventListener('abort', stop, { once: true })
})
const FACE_DAYS = 14
/** Whoever can sign in by face now, the latest to turn it on first. */
const faces = () => Object.entries(db.faces).filter(([, f]) => f.tries < 5 && Date.parse(f.passwordAt) > Date.now() - FACE_DAYS * 24 * HOUR).map(([id]) => db.users.find(u => u.id === id)!).filter(u => u?.status === 'active' && view(u).face === 'on')
const newId = (p: string) => `${p}${db.next++}`, now = () => new Date().toISOString()
const available = () => connected.map(s => s.id).filter(id => !db.off.includes(id))

function view(u: User): Me {
  const roles = db.roles.filter(r => u.roleIds.includes(r.id)), on = available()
  const mine = new Set([...openToAll, ...roles.flatMap(r => r.services), ...u.extraServices.filter(x => !expired(x.expiresOn)).map(x => x.serviceId)])
  const byRole = new Set(roles.flatMap(r => r.services))
  return structuredClone({
    ...u, extraServices: u.extraServices.filter(x => !byRole.has(x.serviceId) && !expired(x.expiresOn)), roleNames: roles.map(r => r.name), permissions: [...new Set(roles.flatMap(r => r.permissions))], face: roles.some(r => r.permissions.includes('manage-users')) ? 'blocked' : db.faces[u.id] ? 'on' : 'off', requests: db.requests.filter(q => q.userId === u.id),
    services: on.filter(id => mine.has(id)), available: on, termsAccepted: session?.terms ?? false, sessionEndsAt: new Date(session?.endsAt ?? 0).toISOString(),
  })
}
const signedIn = () => (session && session.endsAt > Date.now() ? db.users.find(x => x.id === session!.userId && x.status === 'active') : undefined)
function current(permission?: Permission): Me {
  const u = signedIn()
  if (!u) throw new ApiError('signedOut')
  const me = view(u)
  if (permission && !me.permissions.includes(permission)) throw new ApiError('forbidden')
  return me
}
const may = (id: ServiceId) => { const me = current(); if (db.off.includes(id)) throw new ApiError('serviceOff'); if (!me.services.includes(id)) throw new ApiError('forbidden'); return me }
function log(action: ActivityRecord['action'], area: ActivityRecord['area'], e: Partial<ActivityRecord> = {}) {
  const u = signedIn()
  db.log.unshift({ id: newId('l'), at: now(), username: u?.username ?? '', displayName: u?.displayName ?? null, roles: u ? view(u).roleNames : [], area, action, serviceId: null, subject: null, outcome: 'success', code: 'ok', seconds: 0, ...e })
  save()
}
const page = <T,>(all: T[], n = 1, size = 10) => { const at = Math.min(Math.max(1, n), Math.max(1, Math.ceil(all.length / size))); return { items: structuredClone(all.slice((at - 1) * size, at * size)), total: all.length, page: at, pageSize: size } }
const hasManager = () => db.users.some(u => u.status === 'active' && db.roles.some(r => u.roleIds.includes(r.id) && r.permissions.includes('manage-users')))
/** Applies a change, and takes it back if nobody would be left to manage users. */
function guarded(change: () => void) { const before = structuredClone(db); change(); if (!hasManager()) { db = before; throw new ApiError('lastAdmin') } }

const speakers = [{ id: 'V-201', name: 'Ratna Wijayanti', score: 0.91 }, { id: 'V-187', name: 'Joko Prasetyo', score: 0.64 }]
const scores: Partial<Record<Verdict, number>> = { match: 0.93, noMatch: 0.24, inconclusive: 0.58 }
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
/** The registry's own rules. Putting a version in use needs someone else's approval there. */
const moves: Record<Stage, Stage[]> = { new: ['testing', 'live'], testing: ['live'], live: [], retired: [] }
const failures: string[] = ['noFace', 'noFaceB', 'noSignature', 'noArea']

async function compute(id: ServiceId, a: Sample, options: Options, scenario: string): Promise<RunResult> {
  const two = options.engine === '2', verdict = scenario as Verdict
  switch (id) {
    case 'face-detection': { const c = await crop(a.url, a.isSample ? { x: 0.17, y: 0.16, w: 0.62, h: 0.49 } : { x: 0.25, y: 0.12, w: 0.5, h: 0.6 }); return { kind: 'face', url: c.url, points: a.isSample ? casualPoints : [] } }
    case 'spoof-detection': { return { kind: 'verdict', verdict, score: null, parts: spoofParts(verdict === 'real' ? 0.96 : 0.09, two) } }
    case 'deepfake-detection': {
      const fake = verdict === 'manipulated'
      return two ? { kind: 'verdict', verdict, score: null, parts: [{ key: 'genuine', value: fake ? 0.11 : 0.94 }, { key: 'altered', value: fake ? 0.89 : 0.06 }] }
        : { kind: 'verdict', verdict, score: null, parts: [{ key: 'faceSwap', value: fake ? 0.91 : 0.04 }, { key: 'aiGenerated', value: fake ? 0.22 : 0.07 }, { key: 'combined', value: fake ? 0.92 : 0.08 }] }
    }
    case 'nudity-detection': return { kind: 'verdict', verdict, score: null, parts: [] }
    case 'sensitive-crop': return { kind: 'image', ...(await crop(a.url, { x: 0.2, y: 0.55, w: 0.6, h: 0.4 })) }
    case 'signature-extraction': return { kind: 'image', ...(await crop(a.url, a.isSample ? letterSignature : { x: 0.45, y: 0.62, w: 0.5, h: 0.25 })) }
    case 'image-enhancer': return { kind: 'image', ...(await enhance(a.url)) }
    case 'voice-liveness': return { kind: 'score', score: options.sampleRate === 8000 ? 0.9312 : 0.6127, probability: options.sampleRate === 8000 ? 0.9705 : null }
    case 'face-search-inhouse': return { kind: 'candidates', items: scenario === 'zero' ? [] : db.people.slice(0, 3).map((p, i) => ({ ref: p.ref, description: p.description, tags: p.tags, photo: p.photos[0]?.url ?? null, score: [0.93, 0.81, 0.68][i] })) }
    // 99 is not a real region code, so these can't be anyone's number.
    case 'face-search-external': return { kind: 'candidates', items: scenario === 'zero' ? [] : [portraits.sariId, portraits.bobTwo].map((photo, i) => ({ ref: `C-${i + 1}`, photo, nationalId: { ending: String(2000 + i * 317).slice(-3), sealed: btoa(`999900000${200 + i}${2000 + i * 317}`) }, score: [0.9, 0.77][i] })) }
    case 'voice-identification': return { kind: 'candidates', items: scenario === 'zero' ? [] : speakers.map(s => ({ ref: s.id, name: s.name, score: s.score, photo: null })) }
    case 'face-attributes': return { kind: 'attributes', items: [{ key: 'glasses', value: 'yes', confidence: 0.98 }, { key: 'headCover', value: 'no', confidence: 0.97 }] }
    case 'decision-model': return { kind: 'answers', items: (options.questions ?? []).map((q, i, all) => {
      const names = q.kind === 'yesNo' ? ['yes', 'no'] : q.options, silent = scenario === 'partial' && i === all.length - 1, h = hash(q.text) % 20, top = 0.62 + h / 100, rest = (1 - top) / (names.length - 1)
      return { kind: q.kind, question: q.text, rating: q.kind === 'rating' && !silent ? +(top + 0.1).toFixed(2) : null, chances: q.kind === 'rating' || silent ? [] : names.map((name, n) => ({ name, value: +(n ? rest : top).toFixed(2) })) }
    }) }
    case 'signature-simulation': { const at = Math.floor(Date.now() / 1000), hex = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); return { kind: 'signed', signature: hex, signKey: 'demo-sign-key', secret: 'demo-secret-not-real', timestamp: String(at), expires: String(at + 900) } }
    case 'face-liveness': {
      const img = await loadImage(a.url), h = hash(a.name)
      return { kind: 'liveness', width: img.naturalWidth, height: img.naturalHeight, rows: (options.calibrations ?? []).map((calibration, i) => { const v = spreadOut(named(a), a.name + calibration.repeat(i + 1) + (options.model === '2' ? 'm' : '') + (options.pipeline === '2' ? 'p' : '')); return { calibration, probability: +v.toFixed(2), score: +(v * 0.96).toFixed(4), quality: +(0.6 + (h % 35) / 100).toFixed(2) } }) }
    }
    default: return { kind: 'verdict', verdict, score: scores[verdict] ?? 0.9, thresholds: { match: 0.7, unclear: 0.4 }, parts: [] }
  }
}
const typical: Partial<Record<ServiceId, string[]>> = { 'spoof-detection': ['real', 'real', 'spoof'], 'deepfake-detection': ['authentic', 'manipulated', 'authentic'], 'signature-biometrics': ['match', 'match', 'noMatch', 'inconclusive'] }
/** Engine 1 stops at a print or a screen. Past that, it only looks for a mask, and says nothing about how sure it was before. */
const spoofParts = (live: number, two: boolean): (RunResult & { kind: 'verdict' })['parts'] => { const rest = +(1 - live).toFixed(2); return !two && live >= 0.4 ? [{ key: 'mask', value: rest }] : [{ key: 'live', value: live }, { key: 'copy', value: rest }] }
/** The two drawn samples without a face or signature. */
const unusable = (s: Sample) => s.url === emptyRoom || s.url === blankPaper
/** Made-up scores that mostly agree with the file name and sometimes don't, as real ones would. */
const spreadOut = (truth: boolean, seed: string) => { const h = (hash(seed) % 997) / 997; return +(truth ? 0.97 - h ** 2 * 0.5 : 0.03 + h ** 2 * 0.72).toFixed(2) }
const named = (s: Sample) => (/^(copy|edited)/i.test(s.name) ? false : /^(live|original)/i.test(s.name) ? true : hash(s.name) % 3 !== 0)
function vary(id: ServiceId, s: Sample, two: boolean): RunResult | null {
  if (id === 'spoof-detection') { const live = spreadOut(named(s), s.name + two); return { kind: 'verdict', verdict: live >= 0.5 ? 'real' : 'spoof', score: null, parts: spoofParts(live, two) } }
  if (id !== 'deepfake-detection') return null
  const fake = spreadOut(!named(s), s.name + two), rest = +(1 - fake).toFixed(2), verdict = fake >= 0.5 ? 'manipulated' : 'authentic'
  return two ? { kind: 'verdict', verdict, score: null, parts: [{ key: 'genuine', value: rest }, { key: 'altered', value: fake }] } : { kind: 'verdict', verdict, score: null, parts: [{ key: 'faceSwap', value: +(fake * 0.97).toFixed(2) }, { key: 'aiGenerated', value: +(fake * 0.3).toFixed(2) }, { key: 'combined', value: fake }] }
}

async function* photoJob(ref: string, photos: Sample[]): AsyncGenerator<PhotoEvent, number> {
  let ok = 0
  for (const [index, s] of photos.entries()) {
    yield { index, status: 'working' }
    await wait(700)
    if (unusable(s)) { yield { index, status: 'failed', code: 'noFace' }; continue }
    const { url } = await crop(s.url, { x: 0, y: 0, w: 1, h: 1 }).catch(() => ({ url: '' }))
    if (!url) { yield { index, status: 'failed', code: 'invalidFile' }; continue }
    db.people.find(p => p.ref === ref)?.photos.push({ id: newId('ph'), url: s.isSample ? s.url : url }); ok++
    yield { index, status: 'done' }
  }
  return ok
}

const sample: BishopApi = {
  async signIn(username, password) {
    await wait(500)
    const name = username.trim(), key = name.toLowerCase(), u = db.users.find(x => x.username.toLowerCase() === key)
    const refuse = (code: ErrorCode) => { log('signIn', 'account', { outcome: 'rejected', code, username: name }); return new ApiError(code) }
    // One message for a wrong name or password. Anything more specific waits until the password is proven.
    if (!(key in directory) || password !== PASSWORD) throw refuse('badCredentials')
    if (!u) throw refuse('notSetUp')
    if (u.status === 'disabled') throw refuse('accountDisabled')
    u.department = directory[key]; u.lastSignInAt = now()
    if (db.faces[u.id]) db.faces[u.id] = { passwordAt: now(), tries: 0 }
    setSession({ userId: u.id, endsAt: Date.now() + HOUR, terms: false }); log('signIn', 'account')
    return view(u)
  },
  async faceReady() { return faces().length > 0 },
  async signInByFace() {
    await wait(1900)
    const all = faces(), scenario = demo.get('face'), username = all.length === 1 ? all[0].username : ''
    const refuse = (code: ErrorCode, outcome: Outcome = 'rejected') => { log('faceSignIn', 'account', { outcome, code, username }); return new ApiError(code) }
    if (!all.length) throw new ApiError('faceNeedsPassword')
    if (scenario === 'unavailable') throw refuse('unavailable', 'failed')
    if (scenario === 'noFace') throw refuse('noFace')
    if (scenario === 'notRecognized') { all.forEach(u => { db.faces[u.id].tries++ }); throw refuse('faceNotRecognized') }
    const u = all[0]
    db.faces[u.id].tries = 0; u.lastSignInAt = now()
    setSession({ userId: u.id, endsAt: Date.now() + HOUR, terms: false }); log('faceSignIn', 'account')
    return view(u)
  },
  async faceState() { const on = !!db.faces[current().id]; return { computers: on ? 1 : 0, here: on, days: FACE_DAYS } },
  async faceOn(_, password) {
    const me = current()
    if (me.face === 'blocked') throw new ApiError('forbidden')
    await wait(1900)
    if (password !== PASSWORD) { log('signIn', 'account', { outcome: 'rejected', code: 'badCredentials' }); throw new ApiError('badCredentials') }
    db.faces = { [me.id]: { passwordAt: now(), tries: 0 }, ...Object.fromEntries(Object.entries(db.faces).filter(([id]) => id !== me.id)) }; log('faceOn', 'account')
  },
  async faceOff() { const me = current(); if (db.faces[me.id]) { delete db.faces[me.id]; log('faceOff', 'account') } },
  async signOut() { if (signedIn()) log('signOut', 'account'); setSession(null) },
  async me() { const u = signedIn(); return u ? view(u) : null },
  async acceptTerms() { current(); setSession({ ...session!, terms: true }); log('acceptTerms', 'account'); return current() },

  async *run(id, input, signal) {
    may(id)
    const start = Date.now(), chosen = demo.get(id), scenario = chosen === 'slow' ? scenarios[id]![0] : chosen, finish = (outcome: Outcome, code: ActivityRecord['code']) => log('run', serviceById(id)!.category, { serviceId: id, outcome, code, seconds: Math.round((Date.now() - start) / 1000) })
    try {
      yield { type: 'progress', step: 'uploading' }; await wait(600, signal)
      yield { type: 'progress', step: 'analysing' }; await wait(2400, signal) // About what a real engine takes.
      if (scenario === 'unavailable' || chosen === 'slow' || id === 'deepfake-detection') { yield { type: 'progress', step: 'slow' }; await wait(chosen === 'slow' ? 4000 : 1200, signal) }
      if (scenario === 'unavailable') throw new ApiError('unavailable')
      if (failures.includes(scenario)) throw new ApiError(scenario as ErrorCode)
      const result = await compute(id, input.a!, input.options ?? {}, scenario)
      finish('success', 'ok')
      yield { type: 'done', result, at: now() }
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'invalidFile'
      finish(code === 'unavailable' ? 'failed' : 'rejected', code)
      if (code !== 'cancelled') yield { type: 'failed', code }
    }
  },
  async *runBatch(id, samples, options, signal) {
    may(id)
    const start = Date.now(), kinds = typical[id] ?? ['found']
    let ok = 0, seen = 0
    try {
      for (const [index, s] of samples.entries()) {
        yield { index, status: 'working' }
        await wait(300, signal); seen++
        if (unusable(s)) { yield { index, status: 'failed', code: s.kind === 'signature' ? 'noSignature' : 'noFace' }; continue }
        try { await loadImage(s.url); const result = vary(id, s, options.engine === '2') ?? (await compute(id, s, options, kinds[hash(s.name) % kinds.length])); ok++; yield { index, status: 'done', result } } catch { yield { index, status: 'failed', code: 'invalidFile' } }
      }
    } finally { log('batch', serviceById(id)!.category, { serviceId: id, subject: `${ok}/${samples.length}`, outcome: ok === samples.length ? 'success' : ok ? 'partial' : 'rejected', code: ok === samples.length ? 'ok' : seen < samples.length ? 'cancelled' : ok ? 'partial' : 'noFace', seconds: Math.round((Date.now() - start) / 1000) }) }
  },
  async *runPairs(samples, options, signal) {
    may('face-matching')
    const start = Date.now(), usable = samples.map((s, i) => ({ s, i })).filter(x => !unusable(x.s)), total = (samples.length * (samples.length - 1)) / 2
    let done = 0
    try {
      await wait(600, signal)
      for (const [a, s] of samples.entries()) if (unusable(s)) yield { a, code: 'noFace' }
      for (let x = 0; x < usable.length; x++) for (let y = x + 1; y < usable.length; y++) {
        await wait(50, signal); done++
        const [p, q] = [usable[x], usable[y]]
        yield { a: p.i, b: q.i, score: p.s.url === q.s.url ? 0.98 : +(spreadOut(groupOf(p.s.name) === groupOf(q.s.name), p.s.name + q.s.name + (options.engine ?? '')) * 0.97).toFixed(2) }
      }
    } finally { log('pairs', 'face', { serviceId: 'face-matching', subject: `${done}/${total}`, outcome: done === total ? 'success' : 'partial', code: done === total ? 'ok' : signal.aborted ? 'cancelled' : 'partial', seconds: Math.round((Date.now() - start) / 1000) }) }
  },
  async logLocal(id, code, seconds) { may(id); log('run', serviceById(id)!.category, { serviceId: id, outcome: code === 'ok' ? 'success' : 'rejected', code, seconds }) },
  async revealId(id, ref, sealed) { await wait(200); may(id); log('revealId', serviceById(id)!.category, { serviceId: id, subject: ref }); return atob(sealed) },
  async listSpeakers() { current(); return speakers.map(({ id, name }) => ({ id, name })) },

  async listPeople({ search = '', page: n }) { await wait(250); may('face-search-inhouse'); const s = search.trim().toLowerCase(); return page(db.people.filter(p => `${p.ref} ${p.description} ${p.tags.join(' ')}`.toLowerCase().includes(s)), n, 12) },
  async *enrolPerson(p, photos) {
    may('face-search-inhouse')
    const ref = p.ref.trim() || `P-${78200 + db.next}`
    if (db.people.some(x => x.ref.toLowerCase() === ref.toLowerCase())) throw new ApiError('personExists')
    db.people.unshift({ ref, description: p.description.trim(), tags: p.tags, photos: [], createdAt: now() })
    const ok = yield* photoJob(ref, photos)
    if (!ok) db.people = db.people.filter(x => x.ref !== ref)
    log('enrolPerson', 'face', { serviceId: 'face-search-inhouse', subject: ref, outcome: ok === photos.length ? 'success' : ok ? 'partial' : 'rejected', code: ok === photos.length ? 'ok' : ok ? 'partial' : 'noFace' })
  },
  async *addPhotos(ref, photos) { may('face-search-inhouse'); const ok = yield* photoJob(ref, photos); log('updatePerson', 'face', { serviceId: 'face-search-inhouse', subject: ref, outcome: ok === photos.length ? 'success' : ok ? 'partial' : 'rejected', code: ok === photos.length ? 'ok' : ok ? 'partial' : 'noFace' }) },
  async updatePerson(ref, p) { await wait(250); may('face-search-inhouse'); Object.assign(db.people.find(x => x.ref === ref)!, p); log('updatePerson', 'face', { serviceId: 'face-search-inhouse', subject: ref }) },
  async removePhoto(ref, id) { await wait(200); may('face-search-inhouse'); const p = db.people.find(x => x.ref === ref)!; p.photos = p.photos.filter(x => x.id !== id); log('updatePerson', 'face', { serviceId: 'face-search-inhouse', subject: ref }) },
  async deletePerson(ref) { await wait(250); may('face-search-inhouse'); db.people = db.people.filter(x => x.ref !== ref); log('deletePerson', 'face', { serviceId: 'face-search-inhouse', subject: ref }) },

  async listModels({ search = '', page: n }) {
    await wait(250); may('model-registry')
    const s = search.trim().toLowerCase()
    return page(db.models.filter(m => `${m.name} ${m.description}`.toLowerCase().includes(s)).map(m => ({ name: m.name, description: m.description, versions: m.versions.length, live: m.versions.find(v => v.stage === 'live')?.version ?? null })), n)
  },
  async listVersions(model) { await wait(200); may('model-registry'); return { needsApproval: true, items: (db.models.find(m => m.name === model)?.versions ?? []).map(v => ({ ...v, moves: moves[v.stage] })) } },
  async *addVersion({ model, note }, files, signal) {
    may('model-registry')
    const start = Date.now(), total = files.reduce((n, f) => n + f.size, 0), steps = 12
    const done = (code: 'ok' | 'cancelled', subject: string) => log('addModel', 'models', { serviceId: 'model-registry', subject, outcome: code === 'ok' ? 'success' : 'rejected', code, seconds: Math.round((Date.now() - start) / 1000) })
    try { for (let i = 1; i <= steps; i++) { await wait(220, signal); yield { type: 'sent', sent: Math.round((total * i) / steps), total } } } catch (e) { done('cancelled', model); throw e }
    yield { type: 'saving' }; await wait(900)
    let m = db.models.find(x => x.name.toLowerCase() === model.toLowerCase())
    if (!m) { m = { name: model, description: '', versions: [] }; db.models.unshift(m) }
    const version = String(Math.max(0, ...m.versions.map(v => +v.version)) + 1)
    m.versions.unshift({ version, stage: 'new', note, asked: null })
    done('ok', `${m.name}, ${version}`)
    yield { type: 'done', version }
  },
  async setStage(model, version, stage) {
    await wait(300); const me = may('model-registry')
    const v = db.models.find(m => m.name === model)?.versions.find(x => x.version === version)
    if (!v || !moves[v.stage].includes(stage)) throw new ApiError('forbidden')
    if (stage === 'live') v.asked = { by: me.displayName, at: now() }; else v.stage = stage
    log('stageModel', 'models', { serviceId: 'model-registry', subject: `${model}, ${version}: ${stage === 'live' ? 'requested' : stage}` })
  },
  async versionUrl(model, version) { await wait(1500); may('model-registry'); log('downloadModel', 'models', { serviceId: 'model-registry', subject: `${model}, ${version}` }); return URL.createObjectURL(new Blob([zipSync({ 'sample.txt': strToU8(`Sample file standing in for ${model} ${version}\n`) }) as BlobPart])) },

  async recentChecks() {
    await wait(120); const me = current()
    return db.log.filter(l => l.username === me.username && l.serviceId && (l.action === 'run' || l.action === 'batch' || l.action === 'pairs')).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5) as RecentCheck[]
  },
  async mostUsed() {
    await wait(120); const me = current(), since = new Date(Date.now() - 90 * 86_400_000).toISOString(), count = new Map<ServiceId, number>()
    // Newest first, and sorting keeps that order for services used equally often.
    for (const l of [...db.log].sort((a, b) => b.at.localeCompare(a.at))) if (l.username === me.username && l.at >= since && l.serviceId && me.services.includes(l.serviceId) && (l.action === 'run' || l.action === 'batch' || l.action === 'pairs')) count.set(l.serviceId, (count.get(l.serviceId) ?? 0) + 1)
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => id)
  },
  async requestAccess(serviceId, reason) {
    await wait(300)
    const me = current()
    if (me.services.includes(serviceId) || me.requests.some(q => q.serviceId === serviceId && q.status === 'pending')) return
    db.requests.unshift({ id: newId('q'), userId: me.id, userName: me.displayName, department: me.department, roleNames: me.roleNames, serviceId, reason: reason.trim(), createdAt: now(), status: 'pending', decidedBy: null, decidedAt: null, note: '', expiresOn: null })
    log('requestAccess', 'account', { serviceId })
  },
  async listRequests() {
    await wait(250); current('review-requests')
    return structuredClone(db.requests.map(q => { const u = db.users.find(x => x.id === q.userId); return u ? { ...q, department: u.department, roleNames: view(u).roleNames } : q }))
  },
  async decideRequest(id, { approve, note, expiresOn }) {
    await wait(250)
    const me = current('review-requests'), q = db.requests.find(x => x.id === id)
    if (!q || q.status !== 'pending') return
    if (q.userId === me.id) throw new ApiError('ownRequest')
    Object.assign(q, { status: approve ? 'approved' : 'declined', decidedBy: me.displayName, decidedAt: now(), note: note.trim(), expiresOn: approve ? expiresOn : null })
    const u = db.users.find(x => x.id === q.userId)
    if (approve && u) u.extraServices = [...u.extraServices.filter(x => x.serviceId !== q.serviceId), { serviceId: q.serviceId, expiresOn }]
    if (approve) db.given[`${q.userId} ${q.serviceId}`] = now()
    log(approve ? 'approveAccess' : 'declineAccess', 'admin', { serviceId: q.serviceId, subject: q.userName })
  },
  async undoDecision(id) {
    await wait(250)
    const me = current('review-requests'), q = db.requests.find(x => x.id === id)
    if (!q || q.status === 'pending' || q.decidedBy !== me.displayName || Date.parse(q.decidedAt!) < Date.now() - 600_000 || db.requests.some(x => x !== q && x.userId === q.userId && x.serviceId === q.serviceId && x.status === 'pending')) throw new ApiError('alreadyDecided')
    const u = db.users.find(x => x.id === q.userId)
    if (q.status === 'approved' && u) u.extraServices = u.extraServices.filter(x => x.serviceId !== q.serviceId)
    Object.assign(q, { status: 'pending', decidedBy: null, decidedAt: null, note: '', expiresOn: null })
    log('reopenRequest', 'admin', { serviceId: q.serviceId, subject: q.userName })
  },

  async listUsers({ search = '', department, roleId, status, page: n, descending }) {
    await wait(250); current('manage-users')
    const s = search.trim().toLowerCase()
    return page(db.users.filter(u => `${u.displayName} ${u.username}`.toLowerCase().includes(s) && (!department || u.department === department) && (!roleId || u.roleIds.includes(roleId)) && (!status || u.status === status)).sort((a, b) => a.displayName.localeCompare(b.displayName) * (descending ? -1 : 1)), n)
  },
  async listDepartments() { current('manage-users'); return [...new Set(db.users.flatMap(u => u.department ?? []))].sort() },
  async saveUser(draft) {
    await wait(350); current('manage-users')
    const username = draft.username.trim(), old = db.users.find(u => u.id === draft.id), clean = { ...draft, username, displayName: draft.displayName.trim() }
    if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase() && u !== old)) throw new ApiError('usernameTaken')
    const next: User = old ? { ...old, ...clean, id: old.id } : { ...clean, id: newId('u'), department: null, createdAt: now(), lastSignInAt: null }
    guarded(() => { db.users = old ? db.users.map(u => (u.id === old.id ? next : u)) : [...db.users, next] })
    for (const x of [...next.roleIds, ...next.extraServices.map(e => e.serviceId)]) if (!old || !(old.roleIds.includes(x) || old.extraServices.some(e => e.serviceId === x))) db.given[`${next.id} ${x}`] = now()
    directory[username.toLowerCase()] ??= 'Operations'
    log(old ? 'updateUser' : 'enrolUser', 'admin', { subject: next.displayName })
    return structuredClone(next)
  },
  async listRoles() { await wait(200); current('manage-users'); return structuredClone(db.roles.map(r => ({ ...r, members: db.users.filter(u => u.roleIds.includes(r.id)).length }))) },
  async saveRole(draft) {
    await wait(300); current('manage-users')
    const name = draft.name.trim(), old = db.roles.find(r => r.id === draft.id)
    if (db.roles.some(r => r.name.toLowerCase() === name.toLowerCase() && r !== old)) throw new ApiError('roleNameTaken')
    const next = { ...draft, name, id: old?.id ?? newId('r') }
    guarded(() => { db.roles = old ? db.roles.map(r => (r.id === next.id ? next : r)) : [...db.roles, next] })
    log(old ? 'updateRole' : 'createRole', 'admin', { subject: name })
    return structuredClone(next)
  },
  async deleteRole(id) {
    await wait(300); current('manage-users')
    const name = db.roles.find(r => r.id === id)?.name ?? ''
    guarded(() => { db.roles = db.roles.filter(r => r.id !== id); db.users.forEach(u => { u.roleIds = u.roleIds.filter(x => x !== id) }) })
    log('deleteRole', 'admin', { subject: name })
  },
  async assistantReady() { await wait(120); current(); return demo.get('assistant') !== 'off' },
  async *talk(lang, turns, signal) {
    const me = current(), how = demo.get('assistant'), again = turns.at(-1)?.role !== 'user'
    await wait(how === 'slow' ? 5000 : again ? 260 : 620, signal)
    if (how === 'unavailable' || how === 'off') throw new ApiError('unavailable')
    const { say, calls = [] } = reply({ lang, turns, me, docs: db.docs.filter(d => !d.serviceId || !db.off.includes(d.serviceId)), today: day() })
    for (const text of say.match(/\S+\s*/g) ?? []) { yield { type: 'text', text }; await wait(26, signal) }
    for (const [n, [name, input]] of calls.entries()) yield { type: 'call', id: `c${Date.now()}-${n}`, name, input }
  },
  async listDocs() { await wait(150); current(); return structuredClone(db.docs.filter(p => !p.serviceId || !db.off.includes(p.serviceId))) },
  async saveDoc({ id, version, ...draft }) {
    await wait(300)
    const me = current('manage-users'), old = db.docs.find(p => p.id === id)
    if (id && old?.version !== version) throw new ApiError('docChanged')
    const next = { ...structuredClone(draft), id: old?.id ?? newId('d'), version: (old?.version ?? 0) + 1, updatedAt: now(), updatedBy: me.displayName }
    db.docs = old ? db.docs.map(p => (p === old ? next : p)) : [...db.docs, next]
    log(old ? 'updateDoc' : 'addDoc', 'admin', { serviceId: next.serviceId, subject: next.title.en || next.title.id })
    return structuredClone(next)
  },
  async deleteDoc(id) {
    await wait(300); current('manage-users')
    const old = db.docs.find(p => p.id === id)
    if (!old) return
    db.docs = db.docs.filter(p => p !== old); log('deleteDoc', 'admin', { serviceId: old.serviceId, subject: old.title.en || old.title.id })
  },
  async setServiceOn(id, on) { await wait(200); current('manage-users'); db.off = on ? db.off.filter(x => x !== id) : [...new Set([...db.off, id])]; log(on ? 'switchOn' : 'switchOff', 'admin', { serviceId: id }) },
  async listActivity({ search = '', area, outcome, from, to, page: n, pageSize = 12 }) {
    await wait(250); current('view-activity')
    const s = search.trim().toLowerCase()
    return page(db.log.filter(l => `${l.displayName ?? ''} ${l.username}`.toLowerCase().includes(s) && (!area || l.area === area) && (!outcome || l.outcome === outcome) && (!from || dayOf(l.at) >= from) && (!to || dayOf(l.at) <= to)).sort((a, b) => b.at.localeCompare(a.at)), n, pageSize)
  },

  async usage({ days, service, department }) {
    await wait(300); current('view-activity')
    const first = day(1 - days), last = day(), before = day(1 - 2 * days), where = (l: ActivityRecord) => db.users.find(u => u.username === l.username)?.department ?? ''
    const all = db.log.filter(l => CHECKS.includes(l.action) && l.serviceId).map(l => ({ ...l, day: dayOf(l.at), department: where(l) })), inTime = all.filter(l => l.day >= first && l.day <= last)
    const by = (l: (typeof all)[number], a = service, b = department) => (a === undefined || l.serviceId === a) && (b === undefined || l.department === b), now = inTime.filter(l => by(l))
    const tally = (x: ActivityRecord[]): Tally => ({ n: x.length, people: new Set(x.map(l => l.username)).size, failed: x.filter(l => l.outcome === 'failed').length, rejected: x.filter(l => l.outcome === 'rejected' && l.code !== 'cancelled').length })
    const grouped = <K extends string>(x: typeof all, key: (l: (typeof all)[number]) => K) => [...x.reduce((m, l) => m.set(key(l), [...(m.get(key(l)) ?? []), l]), new Map<K, typeof all>())].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    return {
      ...tally(now), before: all.filter(l => by(l) && l.day >= before && l.day < first).length, first, last, recordsSince: db.log.reduce((a, l) => (l.at < a ? l.at : a), new Date().toISOString()),
      days: Array.from({ length: days }, (_, i) => day(i + 1 - days)).map(d => ({ day: d, n: now.filter(l => l.day === d).length })),
      services: grouped(inTime.filter(l => by(l, undefined)), l => l.serviceId!).map(([serviceId, x]) => ({ serviceId, ...tally(x), seconds: median(x.filter(l => l.action === 'run' && l.outcome === 'success').map(l => l.seconds)) })),
      departments: grouped(inTime.filter(l => by(l, service, undefined)), l => l.department).map(([name, x]) => ({ department: name, ...tally(x) })),
    }
  },
  async status() { await wait(60); const me = current(); return Object.fromEntries(Object.entries(statuses()).filter(([id]) => me.available.includes(id as ServiceId))) },
  async reviewAccess() {
    await wait(300); current('manage-users')
    const used = new Map<string, string>()
    for (const l of db.log) if (l.serviceId && l.area !== 'account' && l.area !== 'admin') { const k = `${l.username} ${l.serviceId}`; if (l.at > (used.get(k) ?? '')) used.set(k, l.at) }
    const items = db.users.filter(u => u.status === 'active').flatMap(u => {
      const at = (ids: ServiceId[]) => ids.filter(id => !db.off.includes(id)).map(serviceId => ({ serviceId, lastUsed: used.get(`${u.username} ${serviceId}`) ?? null })).sort((a, b) => (b.lastUsed ?? '').localeCompare(a.lastUsed ?? '') || a.serviceId.localeCompare(b.serviceId))
      const grant = (key: string, services: ReturnType<typeof at>, more: Partial<AccessReview['items'][number]>) => ({ userId: u.id, displayName: u.displayName, username: u.username, department: u.department, roleId: null, roleName: null, serviceId: null, since: db.given[`${u.id} ${key}`] ?? u.createdAt, expiresOn: null, lastUsed: services[0].lastUsed, services, permissions: [], ...more })
      return [...db.roles.filter(r => u.roleIds.includes(r.id)).flatMap(r => { const s = at(r.services); return s.length ? [grant(r.id, s, { roleId: r.id, roleName: r.name, permissions: r.permissions })] : [] }),
        ...u.extraServices.filter(x => !expired(x.expiresOn)).flatMap(x => { const s = at([x.serviceId]); return s.length ? [grant(x.serviceId, s, { serviceId: x.serviceId, expiresOn: x.expiresOn })] : [] })]
    })
    return structuredClone({ recordsSince: db.log.reduce((a, l) => (l.at < a ? l.at : a), now()), items: items.sort((a, b) => (a.lastUsed ?? '').localeCompare(b.lastUsed ?? '') || a.displayName.localeCompare(b.displayName)) })
  },
  async removeAccess(items) {
    await wait(350); current('manage-users')
    let done = 0
    for (const g of items) {
      const u = db.users.find(x => x.id === g.userId), role = db.roles.find(r => r.id === g.roleId)
      if (!u || (g.roleId ? !role || role.permissions.length > 0 || !u.roleIds.includes(role.id) : !u.extraServices.some(x => x.serviceId === g.serviceId))) continue
      if (role) u.roleIds = u.roleIds.filter(x => x !== role.id); else u.extraServices = u.extraServices.filter(x => x.serviceId !== g.serviceId)
      done++; log('removeAccess', 'admin', { serviceId: g.serviceId, subject: role ? `${u.displayName}, ${role.name}` : u.displayName })
    }
    return done
  },
}

/** A call waits when the session has ended, and goes on once the person is signed in again. `http.ts` does the same for the server. */
const signingIn = ['signIn', 'faceReady', 'signInByFace', 'signOut', 'me', 'acceptTerms'], streams = ['run', 'runBatch', 'runPairs', 'addVersion', 'enrolPerson', 'addPhotos', 'talk']
type Call<T> = (...a: unknown[]) => T
const back = async (a: unknown[]) => { const signal = a.find(x => x instanceof AbortSignal); if (!(await signedInAgain(signal))) throw new ApiError(signal?.aborted ? 'cancelled' : 'signedOut') }, out = (e: unknown) => e instanceof ApiError && e.code === 'signedOut'
const once = (f: Call<Promise<unknown>>): Call<Promise<unknown>> => async (...a) => { if (onHold()) await back(a); try { return await f(...a) } catch (e) { if (!out(e)) throw e; await back(a); return once(f)(...a) } }
const each = (f: Call<AsyncIterable<unknown>>): Call<AsyncIterable<unknown>> => async function* (...a) { if (onHold()) await back(a); try { yield* f(...a) } catch (e) { if (!out(e)) throw e; await back(a); yield* each(f)(...a) } }
export const mockApi = Object.fromEntries(Object.entries(sample).map(([name, f]) => [name, signingIn.includes(name) ? f : streams.includes(name) ? each(f as Call<AsyncIterable<unknown>>) : once(f as Call<Promise<unknown>>)])) as unknown as BishopApi
