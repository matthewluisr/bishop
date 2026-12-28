import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, LayoutGrid, Lock, Moon, ScanFace, Search, Sun, TriangleAlert, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { api, type AccessRequest } from './api'
import { config } from './config'
import { categories, services, type Service } from './data/services'
import { useAccess, useFind } from './features/catalog/find'
import { FaceSetup } from './features/auth/FaceSetup'
import { RequestAccess } from './features/catalog/RequestAccess'
import { StatusProvider, useStatus } from './features/status'
import { useI18n, type Key } from './i18n'
import { setMode, useMode } from './lib/mode'
import { useModal } from './lib/motion'
import { useMe, useSession } from './session'
import { Logo } from './ui'

/** Language, and light or dark. */
export function Preferences({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n(), dark = useMode() === 'dark', name = t(dark ? 'lightMode' : 'darkMode'), Icon = dark ? Sun : Moon
  return <div className={`flex ${className}`}><div role="group" aria-label="Language / Bahasa" className="flex">{(['id', 'en'] as const).map(l => (
    <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} aria-label={l === 'id' ? 'ID, Bahasa Indonesia' : 'EN, English'} className={`size-11 rounded-xl font-semibold ${lang === l ? 'underline decoration-2 underline-offset-4' : 'hover:underline'}`}>{l.toUpperCase()}</button>
  ))}</div><button type="button" onClick={() => setMode(dark ? 'light' : 'dark')} aria-label={name} title={name} className="flex size-11 items-center justify-center rounded-xl hover:bg-strong/12"><Icon size={20} strokeWidth={2.2} aria-hidden="true" /></button></div>
}

export function useTitle(title: string) { useEffect(() => { document.title = `${title} · ${config.productName}` }, [title]) }

const WaitingCtx = createContext<{ list: AccessRequest[]; reload: () => void }>({ list: [], reload: () => {} })
/** Requests this person could decide on now. Always empty for anyone who can't. */
export const useWaiting = () => useContext(WaitingCtx).list
export const useWaitingReload = () => useContext(WaitingCtx).reload

/** The pages this person may open, besides the services. One that's `inside` another is a tab there, so the top bar leaves it out. */
export function useLinks() {
  const me = useMe(), manage = me.permissions.includes('manage-users')
  return ([['/users', 'users', 'usersLead', manage], ['/users/review', 'review', 'reviewLead', manage], ['/roles', 'roles', 'rolesLead', manage], ['/requests', 'requests', 'requestsLead', me.permissions.includes('review-requests') && config.features.accessRequests], ['/activity', 'activity', 'activityLead', me.permissions.includes('view-activity')], ['/activity/usage', 'usage', 'usageLead', me.permissions.includes('view-activity')], ['/docs', 'docs', 'docsLead', true]] as [string, Key, Key, boolean][]).filter(l => l[3]).map(([to, key, lead]) => ({ to, key, lead, inside: to.lastIndexOf('/') > 0 }))
}

/** Every service on one sheet, from any page. Typing narrows it down, and Enter opens the best match. */
function AllServices({ onClose, onAsk }: { onClose: () => void; onAsk: (s: Service) => void }) {
  const { t, tx } = useI18n(), me = useMe(), find = useFind(), access = useAccess(), status = useStatus(), go = useNavigate(), ref = useModal(), [q, setQ] = useState('')
  const found = find(q), shown = q.trim() ? found : services.filter(s => me.available.includes(s.id)), best = q.trim() ? found[0] : undefined
  const pick = (s: Service) => { const a = access(s); if (a.open) { onClose(); go(`/s/${s.id}`) } else if (a.can) onAsk(s) }
  const row = (s: Service) => { const a = access(s), cls = `-mx-3 flex w-[calc(100%+1.5rem)] items-center justify-between gap-2 rounded-lg px-3 py-2 text-left leading-snug font-semibold hover:bg-white/12 ${s === best ? 'ring-2 ring-white' : ''}`, name = <span>{tx(s.name)}</span>
    return a.open ? <Link to={`/s/${s.id}`} onClick={onClose} className={cls}>{name}{status[s.id] && <TriangleAlert size={16} strokeWidth={2.4} role="img" aria-label={t(status[s.id]!.state === 'down' ? 'isDown' : 'isSlow')} className={`shrink-0 ${status[s.id]!.state === 'down' ? '' : 'opacity-60'}`} />}</Link> : <button type="button" aria-disabled={!a.can} onClick={() => pick(s)} className={`${cls} text-quiet font-normal!`}>{name}<Lock size={14} role="img" aria-label={t(a.pending ? 'requested' : a.can ? 'requestAccess' : 'noAccess')} /></button> }
  return (
    <dialog ref={ref} aria-label={t('backToServices')} onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }} className="sheet on-rind m-0 max-h-dvh w-full max-w-none overflow-y-auto bg-rind p-0 text-white!">
      <div className="wrap pt-4 pb-10">
        <div className="flex items-center gap-4"><form role="search" className="max-w-[36rem] flex-1" onSubmit={e => { e.preventDefault(); if (best) pick(best) }}><label className="on-paper flex h-13 items-center gap-3 rounded-2xl bg-paper px-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-white"><Search size={20} strokeWidth={2.4} aria-hidden="true" /><input type="search" autoFocus autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder={t('findService')} aria-label={t('search')} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-quiet" /></label></form>
          <button type="button" onClick={onClose} aria-label={t('close')} className="ml-auto flex size-11 items-center justify-center rounded-xl hover:bg-white/12"><X /></button></div>
        <p role="status" className="sr-only">{q.trim() && t('foundCount', { n: found.length })}</p>
        {shown.length ? <div className="mt-9 grid gap-x-10 gap-y-9 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">{categories.map(c => { const items = shown.filter(s => s.category === c.id); return items.length > 0 && <section key={c.id}><h2 className="say mb-2 text-xl">{tx(c.name)}</h2><ul>{items.map(s => <li key={s.id}>{row(s)}</li>)}</ul></section> })}</div>
          : <p className="mt-9 text-lg">{t('noResults', { q: q.trim() })} {t('findTip')}</p>}
      </div>
    </dialog>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, time } = useI18n(), { me, signOut } = useSession(), { pathname } = useLocation(), links = useLinks().filter(l => !l.inside)
  const [open, setOpen] = useState(false), [all, setAll] = useState(false), [asking, setAsking] = useState<Service | null>(null), [ending, setEnding] = useState(false), [face, setFace] = useState(false), box = useRef<HTMLDivElement>(null)
  const [list, setList] = useState<AccessRequest[]>([]), id = me?.id, reviews = !!me?.permissions.includes('review-requests') && config.features.accessRequests
  const reload = useCallback(() => { if (reviews) api.listRequests().then(l => setList(l.filter(q => q.status === 'pending' && q.userId !== id)), () => {}); else setList([]) }, [reviews, id])
  useEffect(() => { setOpen(false); reload() }, [pathname, reload])
  useEffect(() => {
    if (!open) return
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', away); addEventListener('keydown', away)
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away) }
  }, [open])
  const ends = me?.sessionEndsAt
  useEffect(() => {
    if (!ends) return
    setEnding(false)
    const id = setTimeout(() => setEnding(true), Math.max(0, Date.parse(ends) - Date.now() - 5 * 60_000))
    return () => clearTimeout(id)
  }, [ends])
  if (!me) return null
  const count = list.length > 0 && <span className="grid h-[1.4rem] min-w-[1.4rem] place-items-center rounded-full bg-marker px-1.5 text-sm leading-none font-semibold text-ink"><span aria-hidden="true">{list.length}</span><span className="sr-only">{t('waitingCount', { n: list.length })}</span></span>
  const nav = (cls: string) => links.map(l => <NavLink key={l.to} to={l.to} className={`nav-line flex items-center gap-2 whitespace-nowrap ${cls}`}>{t(l.key)}{l.to === '/requests' && count}</NavLink>)
  return (
    <StatusProvider><WaitingCtx value={{ list, reload }}><div className="flex min-h-dvh flex-col">
      <a href="#content" onClick={e => { e.preventDefault(); document.getElementById('content')?.focus() }} className="sr-only z-50 rounded-xl bg-paper px-5 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t('skip')}</a>
      <header className="on-rind sticky top-0 z-20 bg-rind">
        <div className="flex h-(--barh) items-center gap-[clamp(.9rem,1.5vw,1.7rem)] px-(--gutter)">
          <Link to="/" aria-label={`${config.productName}: ${t('startPage')}`} className="rounded-xl"><Logo /></Link>
          <button type="button" aria-haspopup="dialog" onClick={() => setAll(true)} className="flex min-h-11 items-center gap-2 rounded-xl border-[1.5px] border-white/55 px-4 font-semibold whitespace-nowrap hover:bg-white/12 lg:ml-3"><LayoutGrid size={18} strokeWidth={2.4} aria-hidden="true" />{t('backToServices')}</button>
          <nav className="hidden gap-[clamp(.9rem,1.5vw,1.7rem)] xl:flex">{nav('h-11')}</nav>
          <div ref={box} className="relative ml-auto flex items-center gap-2"><Preferences className="max-sm:hidden" />
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-mr-3 flex min-h-12 items-center gap-2.5 rounded-xl px-3 text-right leading-tight hover:bg-white/12">
              <span className="max-w-52 min-w-0"><span className="block truncate font-semibold">{me.displayName}</span><span className="block text-quiet truncate text-sm">{me.roleNames.join(', ') || t('noRole')}</span></span>
              <ChevronDown size={18} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" /><span className="sr-only">{t('menu')}</span>
            </button>
            {open && <div className="on-paper raised fade absolute top-full right-0 mt-2 w-80 rounded-3xl p-5 shadow-[0_1.2rem_3rem_-1rem_#0009,0_0_0_1px_var(--line)]">
              <nav className="mb-3 grid border-b border-line pb-3 xl:hidden">{links.map(l => <NavLink key={l.to} to={l.to} className="flex min-h-11 items-center gap-2 font-semibold hover:underline aria-[current]:underline">{t(l.key)}{l.to === '/requests' && count}</NavLink>)}</nav>
              <p className="text-lg font-semibold break-words">{me.displayName}</p><p className="text-quiet">{me.department ?? t('noDepartment')}</p><p className="text-quiet">{me.roleNames.join(', ') || t('noRole')}</p>
              {me.face && <button type="button" onClick={() => { setOpen(false); setFace(true) }} className="textlink mt-3 flex h-11 items-center gap-2"><ScanFace size={20} strokeWidth={2.2} aria-hidden="true" />{t(me.face === 'on' ? 'faceMenuOn' : 'faceMenu')}</button>}
              <Preferences className="mt-2 -ml-3 sm:hidden" />
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><button type="button" onClick={signOut} className="min-h-11 rounded-xl bg-strong px-5 font-semibold text-ground hover:bg-strong-soft">{t('signOut')}</button><Link to="/about" className="textlink flex h-11 items-center">{t('about', { name: config.productName })}</Link></div>
            </div>}
          </div>
        </div>
      </header>
      <div role="status">{ending && <p className="bg-marker px-5 py-3 text-center font-semibold">{t('sessionEnding', { time: time(me.sessionEndsAt) })}</p>}</div>
      <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">{children}</main>
      {all && <AllServices onClose={() => setAll(false)} onAsk={s => { setAll(false); setAsking(s) }} />}{face && <FaceSetup onClose={() => setFace(false)} />}{asking && <RequestAccess service={asking} onClose={() => setAsking(null)} />}
    </div></WaitingCtx></StatusProvider>
  )
}

/** The heading of a list page. */
export function PageHead({ title, lead, action, tabs }: { title: string; lead: string; action?: ReactNode; /** The pages that belong with this one, itself included. */ tabs?: [string, Key][] }) {
  const { t } = useI18n(), links = useLinks()
  useTitle(title)
  return <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-[clamp(2rem,6vh,4rem)] pb-[clamp(1.5rem,4vh,2.6rem)]"><div><h1 className="say title">{title}</h1><p className="mt-2.5 text-lg text-quiet">{lead}</p>{tabs && <nav aria-label={t('views')} className="mt-5 inline-flex flex-wrap rounded-2xl bg-paper ring-[1.5px] ring-strong ring-inset">{tabs.filter(([to]) => links.some(l => l.to === to)).map(([to, key]) => <NavLink key={to} to={to} end className={({ isActive }) => `flex min-h-11 items-center rounded-2xl px-4 font-semibold ${isActive ? 'bg-strong text-ground' : 'text-strong hover:bg-strong/8'}`}>{t(key)}</NavLink>)}</nav>}</div>{action}</div>
}
export const Page = ({ children }: { children: ReactNode }) => <div className="wrap pb-32">{children}</div>
