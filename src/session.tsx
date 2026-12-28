import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, type Me } from './api'
import { useI18n } from './i18n'
import { glide } from './lib/motion'
import { Button, Notice } from './ui'

interface Value { me: Me | null; setMe: (m: Me | null) => void; refresh: () => Promise<void>; signOut: () => Promise<void>; /** The session ran out, rather than the person signing out. */ ended: boolean }
const Ctx = createContext<Value>(null!)
export function Session({ children }: { children: ReactNode }) {
  const { t } = useI18n(), [me, set] = useState<Me | null | undefined>(), [ended, setEnded] = useState(false), [down, setDown] = useState(false), last = useRef<Me | null>(null)
  const setMe = useCallback((m: Me | null) => { last.current = m; setEnded(false); set(m) }, [])
  const lost = useCallback(() => { if (last.current) { last.current = null; glide(() => { setEnded(true); set(null) }, { whole: 'slow' }) } }, [])
  const refresh = useCallback(async () => {
    try { const m = await api.me(); setDown(false); if (m || !last.current) setMe(m); else lost() }
    catch { if (last.current === null) setDown(true) }
  }, [setMe, lost])
  const signOut = useCallback(async () => { await api.signOut().catch(() => {}); glide(() => setMe(null), { whole: 'slow', then: () => { scrollTo(0, 0); location.hash = '/' } }) }, [setMe])
  useEffect(() => { refresh(); addEventListener('bishop-signed-out', lost); return () => removeEventListener('bishop-signed-out', lost) }, [refresh, lost])
  useEffect(() => { if (me) { const id = setTimeout(lost, Math.max(0, Date.parse(me.sessionEndsAt) - Date.now())); return () => clearTimeout(id) } }, [me, lost])
  if (me === undefined) return down ? <div className="mx-auto max-w-[56rem] px-(--gutter) py-20"><Notice tone="bg-alarm" title={t('loadFailed')} action={<Button onClick={refresh}>{t('retry')}</Button>}>{t('loadFailedBody')}</Notice></div> : null
  return <Ctx value={{ me, setMe, refresh, signOut, ended }}>{children}</Ctx>
}
export const useSession = () => useContext(Ctx)
/** For pages behind sign-in, where a user is always present. */
export const useMe = () => useSession().me!
