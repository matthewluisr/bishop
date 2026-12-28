import { useCallback, useState } from 'react'
import type { AccessRequest } from '../api'
import { useMe } from '../session'

const KEY = 'bishop-read', DAYS = 14
/** What each person has read on this computer: the number of a request and when it was decided, because a decision can be taken back and made again. */
let read: Record<string, string[]> = {}
try { read = { ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { /* Then it's remembered until the page closes. */ }
const mark = (q: AccessRequest) => `${q.id} ${q.decidedAt}`

/** Decisions about this person's own requests that they haven't read yet. Only the latest one about a service counts, and only while it still says how things are. */
export function useAnswers() {
  const me = useMe(), [, draw] = useState(0), since = Date.now() - DAYS * 86_400_000
  const latest = me.requests.filter((q, i, all) => all.findIndex(x => x.serviceId === q.serviceId) === i) // The newest come first.
  const fresh = latest.filter(q => q.decidedAt && Date.parse(q.decidedAt) > since && !read[me.id]?.includes(mark(q)))
  const putAway = useCallback((...done: AccessRequest[]) => {
    read[me.id] = [...new Set([...(read[me.id] ?? []), ...done.map(mark)])].slice(-40)
    try { localStorage.setItem(KEY, JSON.stringify(read)) } catch { /* as above */ }
    draw(n => n + 1)
  }, [me.id])
  return { approved: fresh.filter(q => q.status === 'approved' && me.services.includes(q.serviceId)), declined: fresh.filter(q => q.status === 'declined' && me.available.includes(q.serviceId) && !me.services.includes(q.serviceId)), putAway }
}
