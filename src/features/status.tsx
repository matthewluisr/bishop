import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Clock, TriangleAlert } from 'lucide-react'
import { useLocation } from 'react-router'
import { api, type Statuses } from '../api'
import type { ServiceId } from '../data/services'
import { useI18n } from '../i18n'
import { useSession } from '../session'
import { Sign } from '../ui'

const Ctx = createContext<Statuses>({})
export const useStatus = () => useContext(Ctx)
const CHANGED = 'bishop-status', EVERY = 60_000
/** Asks again at once, after a check that says something new about an engine. */
export const statusChanged = () => dispatchEvent(new Event(CHANGED))

/** Keeps track of which services have a problem, so people know before they choose a file. When it can't be read, nothing is said. */
export function StatusProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<Statuses>({}), { pathname } = useLocation(), { ended } = useSession()
  useEffect(() => {
    if (ended) return
    let live = true
    const ask = () => { if (!document.hidden) api.status().then(s => live && setNow(s), () => {}) }, timer = setInterval(ask, EVERY)
    ask(); addEventListener(CHANGED, ask); document.addEventListener('visibilitychange', ask)
    return () => { live = false; clearInterval(timer); removeEventListener(CHANGED, ask); document.removeEventListener('visibilitychange', ask) }
  }, [pathname, ended])
  return <Ctx value={now}>{children}</Ctx>
}

/** Beside a service's name in a list. */
export function StatusMark({ id, className = '' }: { id: ServiceId; className?: string }) {
  const { t } = useI18n(), s = useStatus()[id], Icon = s?.state === 'down' ? TriangleAlert : Clock
  return s ? <span className={`mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold ${s.state === 'down' ? 'text-danger' : 'text-quiet'} ${className}`}><Icon size={15} strokeWidth={2.4} aria-hidden="true" />{t(s.state === 'down' ? 'isDown' : 'isSlow')}</span> : null
}

export function useStatusText() {
  const { t, num, time } = useI18n()
  return (s: Statuses[ServiceId] & object) => (s.state === 'slow' ? t('isSlow_body', { now: num(s.seconds!), usual: num(s.usual!) }) : t(s.at ? 'isDown_checks' : 'isDown_engine', { time: s.at ? time(s.at) : '' }))
}
/** At the top of the service's own page, before anyone chooses a file. */
export function StatusNote({ id }: { id: ServiceId }) {
  const { t } = useI18n(), s = useStatus()[id], text = useStatusText()
  return <div role="status">{s && <div className={`fade mt-4 flex max-w-[62rem] items-center gap-4 rounded-2xl px-5 py-3.5 ${s.state === 'down' ? 'bg-alarm' : 'bg-tint'}`}><Sign tone={s.state === 'down' ? 'bad' : 'info'} className="size-8" /><p><b className="font-semibold">{t(s.state === 'down' ? 'isDown' : 'isSlow')}.</b> {text(s)}{s.state === 'down' && ` ${t('isDown_try')}`}</p></div>}</div>
}
