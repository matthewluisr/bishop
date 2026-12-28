import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, LayoutGrid, Lock, Moon, ScanFace, Search, Sun, TriangleAlert, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { api, type AccessRequest } from './api'
import { config } from './config'
import { categories, pathOf, type Place, type Service } from './data/services'
import { AskButton, Assistant, AssistantCtx, TalkingCtx, useAssistant } from './features/assistant'
import { useAccess, useFind, usePlaces } from './features/catalog/find'
import { FaceSetup } from './features/auth/FaceSetup'
import { RequestAccess } from './features/catalog/RequestAccess'
import { Perch, SquareName } from './features/service/Frame'
import { StatusProvider, useStatus } from './features/status'
import { useTour, useTouring } from './features/tour'
import { useI18n, type Key } from './i18n'
import { useLeaving } from './leaving'
import { setMode, useMode } from './lib/mode'
import { useModal } from './lib/motion'
import { useTitle } from './lib/title'
import { useMe, useSession } from './session'
import { ChessBishop, Follow, Logo } from './ui'
import { BoardMap, type MapPage } from './table/BoardMap'
import { PageIcon, ServiceIcon } from './ui/ServiceIcon'

/** Language, and light or dark. */
export function Preferences({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n(), dark = useMode() === 'dark', name = t(dark ? 'lightMode' : 'darkMode'), Icon = dark ? Sun : Moon
  return <div className={`flex shrink-0 ${className}`}><div role="group" data-ask="language" aria-label="Language / Bahasa" className="flex">{(['id', 'en'] as const).map(l => (
    <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} aria-label={l === 'id' ? 'ID, Bahasa Indonesia' : 'EN, English'} className={`h-11 w-9 rounded-xl font-semibold ${lang === l ? '' : 'text-quiet hover:text-strong'}`}>{l.toUpperCase()}</button>
  ))}</div><button type="button" data-ask="light-or-dark" onClick={() => setMode(dark ? 'light' : 'dark')} aria-label={name} title={name} className="flex size-11 items-center justify-center rounded-xl hover:bg-tint"><Icon size={19} strokeWidth={2} aria-hidden="true" /></button></div>
}

const WaitingCtx = createContext<{ list: AccessRequest[]; reload: () => void }>({ list: [], reload: () => {} })
/** Requests this person could decide on now. Always empty for anyone who can't. */
export const useWaiting = () => useContext(WaitingCtx).list
export const useWaitingReload = () => useContext(WaitingCtx).reload

/** The pages this person may open, besides the services. One that's `inside` another is a tab there, so the top bar leaves it out. */
export function useLinks() {
  const me = useMe(), manage = me.permissions.includes('manage-users')
  return ([['/users', 'users', 'usersLead', manage], ['/users/review', 'review', 'reviewLead', manage], ['/roles', 'roles', 'rolesLead', manage], ['/requests', 'requests', 'requestsLead', me.permissions.includes('review-requests') && config.features.accessRequests], ['/activity', 'activity', 'activityLead', me.permissions.includes('view-activity')], ['/activity/usage', 'usage', 'usageLead', me.permissions.includes('view-activity')], ['/docs', 'docs', 'docsLead', true]] as [string, Key, Key, boolean][]).filter(l => l[3]).map(([to, key, lead]) => ({ to, key, lead, inside: to.lastIndexOf('/') > 0 }))
}

/** Every service on one sheet, from any page. Typing narrows it down, and Enter opens the best match. On a wide screen, the board stands beside the list as a map of the site. */
function AllServices({ onClose, onAsk }: { onClose: () => void; onAsk: (s: Service) => void }) {
  const { t, tx } = useI18n(), find = useFind(), places = usePlaces(), access = useAccess(), status = useStatus(), go = useNavigate(), ref = useModal(), [q, setQ] = useState(''), links = useLinks(), { pathname } = useLocation(), [aim, setAim] = useState<string>()
  const found = find(q), shown = q.trim() ? found : places, best = q.trim() ? found[0] : undefined
  const pick = (s: Place) => { const a = access(s); if (a.open) { onClose(); go(pathOf(s)) } else if (a.can) onAsk(s as Service) }
  // Everything this person can open. Pages that share a square are tabs of one another, and the first one leads to them.
  const map: MapPage[] = [...places.map(s => ({ path: pathOf(s), name: tx(s.name), icon: <ServiceIcon id={s.id} className="size-full" />, shut: !access(s).open, off: !shown.includes(s) })),
    ...[['/', t('startPage')], ...links.filter(l => !l.inside).map(l => [l.to, t(l.key)]), ['/about', t('about', { name: config.productName })]].map(([path, name]) => ({ path, name, icon: <PageIcon to={path} className="size-full" />, off: !!q.trim() }))]
  const visit = (path: string) => { const s = places.find(x => pathOf(x) === path); if (s) pick(s); else { onClose(); go(path) } }, point = (s: Place) => ({ onPointerEnter: () => setAim(pathOf(s)), onFocus: () => setAim(pathOf(s)) })
  const row = (s: Place) => { const a = access(s), down = s.id === 'full-check' ? undefined : status[s.id], cls = `flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left leading-snug font-semibold ${s === best ? 'ring-2 ring-strong ring-inset' : ''}`, name = <><ServiceIcon id={s.id} className={`size-[1.4rem] ${a.open ? '' : 'opacity-55'}`} /><span className="min-w-0 flex-1">{tx(s.name)}</span></>
    return a.open ? <Link data-stop to={pathOf(s)} onClick={onClose} {...point(s)} className={cls}>{name}{down && <TriangleAlert size={16} strokeWidth={2.2} role="img" aria-label={t(down.state === 'down' ? 'isDown' : 'isSlow')} className={`shrink-0 ${down.state === 'down' ? 'text-danger' : 'text-quiet'}`} />}</Link> : <button type="button" data-stop aria-disabled={!a.can} onClick={() => pick(s)} {...point(s)} className={`${cls} text-quiet font-normal!`}>{name}<Lock size={14} role="img" aria-label={t(a.pending ? 'requested' : a.can ? 'requestAccess' : 'noAccess')} /></button> }
  return (
    <dialog ref={ref} aria-label={t('backToServices')} onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }} className="sheet m-0 max-h-dvh w-full max-w-none overflow-y-auto rounded-b-3xl bg-paper p-0">
      <div className="wrap pt-3.5 pb-12">
        <div className="flex items-center gap-4"><form role="search" className="max-w-[36rem] flex-1" onSubmit={e => { e.preventDefault(); if (best) pick(best) }}><label className="flex h-13 items-center gap-3 rounded-xl border border-edge inset-field px-5 has-focus-visible:border-(--focus) has-focus-visible:ring-3 has-focus-visible:ring-(--glow)"><Search size={19} strokeWidth={2.2} aria-hidden="true" /><input type="search" autoFocus autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder={t('findService')} aria-label={t('search')} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-quiet" /></label></form>
          <button type="button" onClick={onClose} aria-label={t('close')} className="ml-auto flex size-11 items-center justify-center rounded-xl hover:bg-tint"><X /></button></div>
        <p role="status" className="sr-only">{q.trim() && t('foundCount', { n: found.length })}</p>
        <div className="mt-9 flex items-start gap-(--col)"><div className="min-w-0 flex-1" onPointerLeave={() => setAim(undefined)}>{shown.length ? <Follow hover plate="rounded-2xl tile" className="-mx-3 grid gap-x-4 gap-y-9 sm:grid-cols-2 md:grid-cols-3">{categories.map(c => { const items = shown.filter(s => s.category === c.id); return items.length > 0 && <section key={c.id}><h2 className="mb-1.5 px-3 text-sm text-quiet">{tx(c.name)}</h2><ul>{items.map(s => <li key={s.id}>{row(s)}</li>)}</ul></section> })}</Follow>
          : <p className="text-lg">{t('noResults', { q: q.trim() })} {t('findTip')}</p>}</div>
          <BoardMap pages={map} here={pathname} lit={aim ?? (best && pathOf(best))} onPoint={setAim} onPick={visit} /></div>
      </div>
    </dialog>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, clock } = useI18n(), { me, signOut, ended, setEarly, refresh } = useSession(), { pathname } = useLocation(), links = useLinks().filter(l => !l.inside), { leave } = useLeaving(), tour = useTour()
  const [open, setOpen] = useState(false), [all, setAll] = useState(false), [asking, setAsking] = useState<Service | null>(null), [ending, setEnding] = useState(false), [face, setFace] = useState(false), box = useRef<HTMLDivElement>(null)
  const [talking, setTalking] = useState(false), answers = useAssistant(() => setTalking(false)), [met, setMet] = useState(false) // The conversation stays, even when the assistant is away for a moment.
  useEffect(() => { if (answers) setMet(true) }, [answers])
  const touring = useTouring()
  useEffect(() => { if (touring) setTalking(false) }, [touring]) // One at a time.
  const [list, setList] = useState<AccessRequest[]>([]), id = me?.id, reviews = !!me?.permissions.includes('review-requests') && config.features.accessRequests
  const reload = useCallback(() => { if (reviews) api.listRequests().then(l => setList(l.filter(q => q.status === 'pending' && q.userId !== id)), () => {}); else setList([]) }, [reviews, id])
  useEffect(() => { setOpen(false); setAll(false); reload() }, [pathname, reload])
  // While something is waiting for a decision, on either side, it looks again every minute and whenever someone comes back to this tab.
  const asked = !!me?.requests.some(q => q.status === 'pending')
  useEffect(() => {
    if (ended || !(asked || reviews)) return
    const look = () => { if (document.hidden) return; if (asked) refresh(); reload() }, timer = setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [asked, reviews, ended, refresh, reload])
  // Whether the page has moved, for the soft edge below the bar. On a page that fits the screen, the browser would leave that as it was on the page before.
  useEffect(() => {
    const see = () => { document.documentElement.toggleAttribute('data-moved', scrollY > 0) }
    see(); addEventListener('scroll', see, { passive: true })
    return () => removeEventListener('scroll', see)
  }, [])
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
  return (
    <StatusProvider><AssistantCtx value={answers}><TalkingCtx value={!!answers && talking}><WaitingCtx value={{ list, reload }}><div className="flex min-h-dvh flex-col">
      <a href="#content" onClick={e => { e.preventDefault(); document.getElementById('content')?.focus() }} className="sr-only z-50 rounded-xl bg-paper px-5 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3 lifted">{t('skip')}</a>
      <header className="topbar sticky top-0 z-20">
        <div className="flex h-(--barh) items-center gap-[clamp(.8rem,1.4vw,1.6rem)] px-(--gutter)">
          <Link to="/" aria-label={`${config.productName}: ${t('startPage')}`} className="rounded-xl"><Logo /></Link>
          <button type="button" data-ask="all-services" data-place="all" aria-haspopup="dialog" onClick={() => setAll(true)} className="btn btn-line flex min-h-10 items-center gap-2 rounded-xl px-4 font-semibold whitespace-nowrap ring-1 ring-edge ring-inset hover:bg-strong/7 hover:ring-strong lg:ml-3"><LayoutGrid size={17} strokeWidth={2.1} aria-hidden="true" />{t('backToServices')}</button>
          <Follow as="nav" hover rest plate="rounded-xl tile" className="hidden xl:flex">{links.map(l => <NavLink key={l.to} data-stop data-place={l.to === '/docs' ? undefined : 'manage'} to={l.to} className="flex h-10 items-center gap-2 rounded-xl px-[clamp(.7rem,.95vw,1rem)] whitespace-nowrap text-quiet transition-colors hover:text-strong aria-[current]:text-strong">{t(l.key)}{l.to === '/requests' && count}</NavLink>)}</Follow>
          <div ref={box} className="relative ml-auto flex min-w-0 items-center gap-1.5">{(answers || talking) && <AskButton open={talking} onClick={() => setTalking(!talking)} />}<Preferences className="max-sm:hidden" />
            <button type="button" data-ask="account" data-place="account" aria-expanded={open} onClick={() => setOpen(!open)} className="-mr-3 flex min-h-12 min-w-0 items-center gap-2.5 rounded-2xl px-3 text-right leading-tight hover:bg-tint">
              <span className="max-w-52 min-w-0"><span className="block truncate font-semibold">{me.displayName}</span><span className="flex justify-end gap-1 text-sm text-quiet"><span className="truncate">{me.roleNames[0] ?? t('noRole')}</span>{me.roleNames.length > 1 && <span><span aria-hidden="true">+{me.roleNames.length - 1}</span><span className="sr-only">, {me.roleNames.slice(1).join(', ')}</span></span>}</span></span>
              <ChevronDown size={17} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" /><span className="sr-only">{t('menu')}</span>
            </button>
            {open && <div className="on-paper raised lifted fade absolute top-full right-0 mt-2 w-80 rounded-3xl p-5">
              <nav className="mb-3 grid border-b border-line pb-3 xl:hidden">{links.map(l => <NavLink key={l.to} to={l.to} className="flex min-h-11 items-center gap-2 font-semibold hover:underline aria-[current]:underline">{t(l.key)}{l.to === '/requests' && count}</NavLink>)}</nav>
              <p className="text-lg font-semibold break-words">{me.displayName}</p><p className="text-quiet">{me.department ?? t('noDepartment')}</p><p className="text-quiet">{me.roleNames.join(', ') || t('noRole')}</p>
              {me.face && <button type="button" onClick={() => { setOpen(false); setFace(true) }} className="textlink mt-3 flex h-11 items-center gap-2"><ScanFace size={20} strokeWidth={2.2} aria-hidden="true" />{t(me.face === 'on' ? 'faceMenuOn' : 'faceMenu')}</button>}
              {config.features.tour && <button type="button" onClick={() => { setOpen(false); tour('welcome') }} className={`textlink flex h-11 items-center gap-2 ${me.face ? '' : 'mt-3'}`}><span className="grid w-5 place-items-center"><ChessBishop className="h-5" /></span>{t('tour_show')}</button>}
              <Preferences className="mt-2 -ml-3 sm:hidden" />
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><button type="button" onClick={() => leave(signOut)} className="btn min-h-11 rounded-xl bg-strong px-5 font-semibold text-ground hover:bg-strong-soft">{t('signOut')}</button><Link to="/about" className="textlink flex h-11 items-center">{t('about', { name: config.productName })}</Link></div>
            </div>}
          </div>
        </div>
      </header>
      <div role="status">{ending && !ended && <p className="bg-marker px-5 py-1.5 text-center font-semibold">{t('sessionEnding', { time: clock(me.sessionEndsAt) })} <button type="button" onClick={() => setEarly(true)} className="textlink ml-2 h-9 rounded-sm">{t('signInAgain')}</button></p>}</div>
      <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">{children}</main>
      {all && <AllServices onClose={() => setAll(false)} onAsk={s => { setAll(false); setAsking(s) }} />}{face && <FaceSetup onClose={() => setFace(false)} />}{asking && <RequestAccess service={asking} onClose={() => setAsking(null)} />}
      {met && <Assistant open={talking} ready={answers} onOpen={setTalking} onAsk={setAsking} />}
    </div></WaitingCtx></TalkingCtx></AssistantCtx></StatusProvider>
  )
}

/** The heading of a page without a stage. It stands on the wall, with the bishop beside it on a low strip of the board, and the page's own sheet lies in front. */
export function PageHead({ title, lead, action, tabs }: { title: string; lead: string; action?: ReactNode; /** The pages that belong with this one, itself included. */ tabs?: [string, Key][] }) {
  const { t } = useI18n(), links = useLinks(), { pathname } = useLocation()
  useTitle(title)
  return <div className="wrap relative flex min-h-[calc(28vh-var(--barh))] flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-6 pb-[clamp(1rem,2.8vh,2rem)]"><Perch /><div className="min-w-0"><div className="flex items-center gap-3.5"><h1 className="say title">{title}</h1><SquareName of={pathname} /></div><p className="mt-2 text-lg text-quiet">{lead}</p>{tabs && <Follow as="nav" rest name="tab" aria-label={t('views')} plate="rounded-lg block-on" className="groove mt-4 inline-flex flex-wrap rounded-xl p-1">{tabs.filter(([to]) => links.some(l => l.to === to)).map(([to, key]) => <NavLink key={to} data-stop to={to} end className={({ isActive }) => `flex min-h-10 items-center rounded-lg px-4 font-semibold transition-colors ${isActive ? 'text-ground' : 'text-quiet hover:text-strong'}`}>{t(key)}</NavLink>)}</Follow>}</div>{action}</div>
}
/** A page's own sheet of paper. */
export const Page = ({ children }: { children: ReactNode }) => <div className="leaf"><div className="wrap">{children}</div></div>
