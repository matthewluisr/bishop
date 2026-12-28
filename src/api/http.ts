/** Talks to the Bishop server. Long checks stream one JSON object per line, so progress shows and idle connections stay open. */
import { onHold, signedInAgain } from './again'
import { canKeepPhotos, dropPhoto, keepPhoto, lockedPhotos, type LockedPhoto } from '../lib/lockedPhotos'
import { ApiError, errorCodes, type BishopApi, type ErrorCode, type ItemEvent, type Sample, type UploadEvent } from './types'

const known = (c: unknown): ErrorCode => (errorCodes.includes(c as ErrorCode) ? (c as ErrorCode) : 'unavailable')
/** Signing in is the one thing that doesn't wait for someone to sign in. */
const signingIn = /^\/session(\/(terms|face))?$/
async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const waits = !signingIn.test(path), back = async () => { if (!(await signedInAgain(init.signal))) throw new ApiError(init.signal?.aborted ? 'cancelled' : 'signedOut') }
  if (waits && onHold()) await back()
  let r: Response
  try { r = await fetch(`/api${path}`, { credentials: 'same-origin', ...init, headers: { 'X-Bishop': '1', ...init.headers } }) }
  catch { throw new ApiError(init.signal?.aborted ? 'cancelled' : 'unavailable') }
  if (r.ok) return r
  const code = known(await r.json().then(b => b.code, () => (r.status === 413 ? 'tooLarge' : 'unavailable')))
  if (code === 'signedOut' && waits) { await back(); return call(path, init) }
  throw new ApiError(code)
}
const send = (method: string, path: string, body?: unknown) => call(path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
const get = async <T,>(path: string, q: object = {}): Promise<T> => {
  const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== '' && v !== false).map(([k, v]) => [k, String(v)]))
  return (await call(`${path}${p.size ? `?${p}` : ''}`)).json()
}
async function form(files: [string, Sample][], fields: Record<string, unknown> = {}) {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.set(k, typeof v === 'string' ? v : JSON.stringify(v))
  for (const [k, s] of files) {
    if (s.example) throw new ApiError('invalidFile') // Every file goes through here, and an example has no business at an engine, whatever page it got to.
    f.append(k, await (await fetch(s.url)).blob(), s.name)
  }
  return f
}
async function* lines<T>(path: string, body?: FormData | string, signal?: AbortSignal): AsyncGenerator<T> {
  const reader = (await call(path, { method: 'POST', body, signal, headers: typeof body === 'string' ? { 'Content-Type': 'application/json' } : undefined })).body!.pipeThrough(new TextDecoderStream()).getReader()
  let rest = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      const parts = (rest + value).split('\n')
      rest = parts.pop()!
      for (const p of parts) if (p.trim()) { const e = JSON.parse(p); if (e.error) throw new ApiError(known(e.error)); yield e as T } // Blank lines only keep the connection open.
    }
  } catch (e) { throw e instanceof ApiError ? e : new ApiError(signal?.aborted ? 'cancelled' : 'unavailable') } finally { reader.cancel().catch(() => {}) }
}
const enc = encodeURIComponent
/** Clears the locked photos whose key is gone, such as after someone turned it off on another computer. Gives back whether one of the rest can be used now. */
async function facesHere() {
  const here = await lockedPhotos()
  if (!here.length) return false
  const { able, kept } = await get<{ able: string[]; kept: string[] }>('/session/face')
  await Promise.all(here.filter(p => !kept.includes(p.slot)).map(p => dropPhoto(p.slot)))
  return here.some(p => able.includes(p.slot))
}
/** Uploads stay small enough to finish before the network's cut-off. */
const GROUP = 10

export const httpApi: BishopApi = {
  signIn: async (username, password) => (await send('POST', '/session', { username, password })).json(),
  faceReady: facesHere,
  signInByFace: async photo => {
    const body = await form([['photo', photo]])
    for (const p of await lockedPhotos()) body.append('sealed', new Blob([p.sealed]), p.slot)
    return (await call('/session/face', { method: 'POST', body })).json()
  },
  faceState: async () => {
    const { slot, ...s } = await get<{ slot: string | null; computers: number; days: number }>('/face'), here = !!slot && (await lockedPhotos()).some(p => p.slot === slot)
    return { ...s, here, computers: s.computers - (slot && !here ? 1 : 0) } // Without the photo, the key alone does nothing: this browser's data was cleared.
  },
  faceOn: async (photo, password) => {
    if (!(await canKeepPhotos())) throw new ApiError('noStorage')
    const locked: LockedPhoto = await (await call('/face', { method: 'POST', body: await form([['photo', photo]], { password: JSON.stringify(password) }) })).json()
    try { await keepPhoto({ slot: locked.slot, sealed: locked.sealed }) } catch { throw new ApiError('noStorage') }
    await facesHere().catch(() => {}) // The one it replaces.
  },
  faceOff: async () => { await call('/face', { method: 'DELETE' }); await facesHere().catch(() => {}) },
  signOut: async () => { await send('DELETE', '/session') },
  me: async () => { try { return await get('/session') } catch (e) { if (e instanceof ApiError && e.code === 'signedOut') return null; throw e } },
  acceptTerms: async () => (await send('POST', '/session/terms')).json(),
  markSeen: async what => { await send('POST', '/session/seen', { what }) },

  async *run(id, { a, b, options = {} }, signal) {
    yield { type: 'progress', step: 'uploading' }
    yield* lines(`/checks/${id}`, await form([...(a ? [['a', a] as [string, Sample]] : []), ...(b ? [['b', b] as [string, Sample]] : [])], { options }), signal)
  },
  async *runBatch(id, samples, options, signal) {
    for (let start = 0; start < samples.length; start += GROUP) {
      const group = samples.slice(start, start + GROUP)
      for await (const e of lines<ItemEvent>(`/checks/${id}/batch`, await form(group.map(s => ['files', s]), { options }), signal)) yield { ...e, index: e.index + start }
    }
  },
  async *runPairs(samples, options, signal) { yield* lines('/checks/face-matching/pairs', await form(samples.map(s => ['files', s]), { options }), signal) },
  logLocal: async (id, code, seconds) => { await send('POST', `/checks/${id}/local`, { code, seconds }) },
  revealId: async (id, ref, sealed) => (await (await send('POST', `/checks/${id}/reveal`, { ref, sealed })).json()).nationalId,
  listSpeakers: async () => [],

  listPeople: q => get('/people', q),
  async *enrolPerson(p, photos) { yield* lines('/people', await form(photos.map(s => ['photos', s]), { person: p })) },
  async *addPhotos(ref, photos) { yield* lines(`/people/${enc(ref)}/photos`, await form(photos.map(s => ['photos', s]))) },
  updatePerson: async (ref, p) => { await send('PUT', `/people/${enc(ref)}`, p) },
  removePhoto: async (ref, photo) => { await send('DELETE', `/people/${enc(ref)}/photos/${enc(photo)}`) },
  deletePerson: async ref => { await send('DELETE', `/people/${enc(ref)}`) },

  listModels: q => get('/models', q),
  listVersions: model => get('/models/versions', { model }),
  async *addVersion(d, files, signal) {
    const total = files.reduce((n, f) => n + f.size, 0), json = JSON.stringify({ ...d, files: files.map(f => ({ name: f.name, size: f.size })) })
    const { id, pieceBytes } = await (await call('/models/uploads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, signal })).json()
    try {
      let sent = 0
      for (const [n, f] of files.entries()) for (let piece = 0; piece * pieceBytes < f.size; piece++) {
        const body = f.slice(piece * pieceBytes, (piece + 1) * pieceBytes)
        for (let attempt = 1; ; attempt++) {
          try { await call(`/models/uploads/${id}/${n}/${piece}`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body, signal }); break }
          catch (e) { if (attempt === 4 || !(e instanceof ApiError && e.code === 'unavailable')) throw e; await new Promise(r => setTimeout(r, 1000 * attempt)) } // A dropped connection shouldn't cost the whole upload.
        }
        yield { type: 'sent', sent: (sent += body.size), total }
      }
    } catch (e) { call(`/models/uploads/${id}`, { method: 'DELETE' }).catch(() => {}); throw e }
    yield { type: 'saving' }
    yield* lines<UploadEvent>(`/models/uploads/${id}/finish`)
  },
  setStage: async (model, version, stage, reason) => { await send('PUT', '/models/stage', { model, version, stage, reason }) },
  versionUrl: async (model, version) => {
    for await (const e of lines<{ type: 'done'; id: string }>('/models/downloads', JSON.stringify({ model, version }))) return `/api/models/downloads/${e.id}`
    throw new ApiError('unavailable')
  },

  recentChecks: () => get('/session/recent'),
  mostUsed: () => get('/session/most-used'),

  requestAccess: async (serviceId, reason) => { await send('POST', '/requests', { serviceId, reason }) },
  listRequests: () => get('/requests'),
  decideRequest: async (id, d) => { await send('POST', `/requests/${enc(id)}/decision`, d) },
  undoDecision: async id => { await send('POST', `/requests/${enc(id)}/undo`) },

  listUsers: q => get('/users', q),
  listDepartments: () => get('/departments'),
  saveUser: async ({ id, ...d }) => (await send(id ? 'PUT' : 'POST', id ? `/users/${enc(id)}` : '/users', d)).json(),
  listRoles: () => get('/roles'),
  saveRole: async ({ id, ...d }) => (await send(id ? 'PUT' : 'POST', id ? `/roles/${enc(id)}` : '/roles', d)).json(),
  deleteRole: async id => { await send('DELETE', `/roles/${enc(id)}`) },
  setServiceOn: async (id, on) => { await send('PUT', `/services/${id}`, { on }) },
  listDocs: () => get('/docs'),
  saveDoc: async ({ id, version, ...d }) => (await send(id ? 'PUT' : 'POST', id ? `/docs/${enc(id)}` : '/docs', id ? { ...d, version } : d)).json(),
  deleteDoc: async id => { await send('DELETE', `/docs/${enc(id)}`) },
  listActivity: q => get('/activity', q),
  // An empty department means something here, so it's sent too.
  usage: async ({ days, service, department }) => (await call(`/usage?${new URLSearchParams({ days: String(days), ...(service && { service }), ...(department !== undefined && { department }) })}`)).json(),
  status: () => get('/status'),
  assistantSwitch: () => get('/assistant/switch'),
  setAssistantOn: async on => { await send('PUT', '/assistant/switch', { on }) },
  assistantReady: async again => (await get<{ on: boolean }>(`/assistant${again ? '?again=true' : ''}`)).on,
  async *talk(lang, turns, signal) { yield* lines('/assistant', JSON.stringify({ lang, turns }), signal) },
  reviewAccess: () => get('/access-review'),
  removeAccess: async items => (await (await send('POST', '/access-review/remove', { items: items.map(({ userId, roleId, serviceId }) => (roleId ? { userId, roleId } : { userId, serviceId })) })).json()).removed,
}
