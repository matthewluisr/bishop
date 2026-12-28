import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { config } from '../config'
import type { Lang, Text } from '../data/services'
import { dict, type Key } from './dict'

export type { Key }
type Vars = Record<string, string | number>
interface Value { lang: Lang; setLang: (l: Lang) => void; t: (k: Key, v?: Vars) => string; /** Names can be the same in both languages, and are then plain text. */ tx: (v: Text | string) => string; num: (n: number, digits?: number) => string; size: (bytes: number) => string; time: (iso: string) => string; short: (day: string) => string; date: (day: string) => string }
const Ctx = createContext<Value>(null!)
const stored = () => { try { return localStorage.getItem('bishop-lang') } catch { return null } }

export function I18n({ children }: { children: ReactNode }) {
  const [lang, set] = useState<Lang>(() => (stored() ?? (navigator.language.startsWith('id') ? 'id' : 'en')) as Lang)
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  const setLang = useCallback((l: Lang) => { set(l); try { localStorage.setItem('bishop-lang', l) } catch { /* not remembered */ } }, [])
  const value = useMemo<Value>(() => {
    const locale = lang === 'id' ? 'id-ID' : 'en-GB'
    const clock = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: config.timeZone })
    const brief = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
    const calendar = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    return {
      lang, setLang, tx: v => (typeof v === 'string' ? v : v[lang]),
      // {n} is the value. {n|image|images} picks a word by it, and the activity log's "1/12" goes by the total.
      t: (k, v = {}) => dict[k][lang === 'en' ? 0 : 1].replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, n, one, many) => (one === undefined ? String(v[n] ?? '') : /^(.*\/)?1$/.test(String(v[n])) ? one : many)),
      num: (n, digits = 0) => n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }),
      size: b => { const [n, unit] = b >= 1e9 ? [b / 1e9, 'GB'] : b >= 1e6 ? [b / 1e6, 'MB'] : [Math.max(1, b / 1e3), 'KB']; return `${n.toLocaleString(locale, { maximumFractionDigits: n < 10 ? 1 : 0 })} ${unit}` },
      short: d => brief.format(new Date(`${d}T00:00:00Z`)).replace(/ /g, '\u00a0'),
      date: d => calendar.format(new Date(`${d}T00:00:00Z`)),
      // Breaks only between the date and the time, so WIB is never left on a line of its own.
      time: iso => `${clock.format(new Date(iso))} ${config.timeZoneLabel}`.replace(/ /g, '\u00a0').replace(',\u00a0', ', '),
    }
  }, [lang, setLang])
  return <Ctx value={value}>{children}</Ctx>
}
export const useI18n = () => useContext(Ctx)
