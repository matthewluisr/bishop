import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, type Me } from './api'
import { hold, letGo } from './api/again'
import { useI18n } from './i18n'
import { glide } from './lib/motion'
import { Button, Logo, QuietPage } from './ui'

interface Value {
  me: Me | null; setMe: (m: Me | null) => void; refresh: () => Promise<void>; signOut: () => Promise<void>
  /** The session ran out, rather than the person signing out. If they were on a page, it stays, and they sign in again on top of it: see `features/auth/Again.tsx`. */
  ended: boolean
  /** They're no longer signed in, or not all the way. */
  lost: () => void
  /** They'd rather sign in again before that happens. */
  early: boolean; setEarly: (on: boolean) => void
}
const Ctx = createContext<Value>(null!)
export function Session({ children }: { children: ReactNode }) {
  const { t } = useI18n(), [me, set] = useState<Me | null | undefined>(), [ended, setEnded] = useState(false), [early, setEarly] = useState(false), [down, setDown] = useState(false), last = useRef<Me | null>(null)
  const setMe = useCallback((m: Me | null) => { const same = !!m && m.id === last.current?.id; last.current = m; setEnded(false); setEarly(false); set(m); letGo(same) }, [])
  const lost = useCallback(() => {
    const who = last.current
    if (who?.termsAccepted) { hold(); setEnded(true); return }
    letGo(false)
    if (who) { last.current = null; glide(() => { setEnded(true); set(null) }, { whole: 'slow' }) }
  }, [])
  const refresh = useCallback(async () => {
    try { const m = await api.me(); setDown(false); if (m || !last.current) setMe(m); else lost() }
    catch { if (last.current === null) setDown(true) }
  }, [setMe, lost])
  const signOut = useCallback(async () => { await api.signOut().catch(() => {}); glide(() => setMe(null), { whole: 'slow', then: () => { scrollTo(0, 0); location.hash = '/' } }) }, [setMe])
  useEffect(() => { refresh(); addEventListener('bishop-signed-out', lost); return () => removeEventListener('bishop-signed-out', lost) }, [refresh, lost])
  // When the time is up, it asks first: this computer's clock can be wrong, and they may have signed in again in another tab.
  useEffect(() => {
    if (!me || ended) return
    let live = true, id = 0
    const ask = async () => {
      const m = await api.me().catch(() => null)
      if (!live) return
      if (m?.id !== me.id || (me.termsAccepted && !m.termsAccepted)) lost(); else if (m.sessionEndsAt !== me.sessionEndsAt || m.termsAccepted !== me.termsAccepted) setMe(m); else id = window.setTimeout(ask, 30_000)
    }
    id = window.setTimeout(ask, Math.max(0, Date.parse(me.sessionEndsAt) - Date.now()))
    return () => { live = false; clearTimeout(id) }
  }, [me, ended, lost, setMe])
  // Signing in again in another tab counts here too.
  useEffect(() => {
    if (!me || !ended) return
    let live = true
    const look = () => { if (!document.hidden) api.me().then(m => { if (live && m?.id === me.id && m.termsAccepted) setMe(m) }, () => {}) }
    addEventListener('focus', look); document.addEventListener('visibilitychange', look)
    return () => { live = false; removeEventListener('focus', look); document.removeEventListener('visibilitychange', look) }
  }, [me, ended, setMe])
  if (me === undefined && !down) return null
  return <Ctx value={{ me: me ?? null, setMe, refresh, signOut, ended, lost, early, setEarly }}>{me === undefined ? <><header className="topbar sticky top-0 z-20 flex h-(--barh) items-center px-(--gutter)"><Logo /></header><main><QuietPage title={t('loadFailed')} action={<Button big onClick={refresh}>{t('retry')}</Button>}>{t('loadFailedBody')}</QuietPage></main></> : children}</Ctx>
}
export const useSession = () => useContext(Ctx)
/** For pages behind sign-in, where a user is always present. */
export const useMe = () => useSession().me!
