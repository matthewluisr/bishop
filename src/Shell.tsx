import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Alert, Bishop, ChevronDown, Grid, Lock, Moon, ScanFace, Sun, X } from './ui/icons'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { api, type AccessRequest } from './api'
import { config } from './config'
import { categories, pathOf, type Place, type Service } from './data/services'
import { AskButton, Assistant, AssistantCtx, useAssistant } from './features/assistant'
import { SearchBox, useAccess, useFind, usePlaces } from './features/catalog/find'
import { FaceSetup } from './features/auth/FaceSetup'
import { RequestAccess } from './features/catalog/RequestAccess'
import { StatusProvider, useStatus } from './features/status'
import { useTour } from './features/tour'
import { useI18n, type Key } from './i18n'
import { useLeaving } from './leaving'
import { setMode, useMode } from './lib/mode'
import { useModal } from './lib/motion'
import { useTitle } from './lib/title'
import { useMe, useSession } from './session'
import { Button, Follow, Logo } from './ui'
import { ServiceIcon } from './ui/ServiceIcon'

/** Language, and light or dark. */
export function Preferences({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n(), dark = useMode() === 'dark', name = t(dark ? 'lightMode' : 'darkMode'), Icon = dark ? Sun : Moon
  return <div className={`flex shrink-0 ${className}`}><div role="group" data-ask="language" aria-label="Language / Bahasa" className="flex">{(['id', 'en'] as const).map(l => (
    <button key={l} type="button" onClick={() => setLang(l)} aria-pressed={lang === l} aria-label={l === 'id' ? 'ID, Bahasa Indonesia' : 'EN, English'} className={`h-11 w-9 font-semibold ${lang === l ? '' : 'text-quiet hover:text-strong'}`}>{l.toUpperCase()}</button>
  ))}</div><button type="button" data-ask="light-or-dark" onClick={() => setMode(dark ? 'light' : 'dark')} aria-label={name} title={name} className="key"><Icon /></button></div>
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

/** Every service on one sheet, from any page. Typing narrows it down, and Enter opens the best match. */
function AllServices({ onClose, onAsk }: { onClose: () => void; onAsk: (s: Service) => void }) {
  const { t, tx } = useI18n(), find = useFind(), places = usePlaces(), access = useAccess(), status = useStatus(), go = useNavigate(), ref = useModal(), [q, setQ] = useState('')
  const found = find(q), shown = q.trim() ? found : places, best = q.trim() ? found[0] : undefined
  const pick = (s: Place) => { const a = access(s); if (a.open) { onClose(); go(pathOf(s)) } else if (a.can) onAsk(s as Service) }
  const row = (s: Place) => { const a = access(s), cls = `flex w-full items-center gap-3.5 px-3 py-2 text-left leading-snug font-semibold ${s === best ? 'ring-2 ring-strong ring-inset' : ''}`, name = <><ServiceIcon id={s.id} className={a.open ? '' : 'opacity-55'} /><span className="min-w-0 flex-1">{tx(s.name)}</span></>
    const down = s.id !== 'full-check' && status[s.id]
    return a.open ? <Link data-stop to={pathOf(s)} onClick={onClose} className={cls}>{name}{down && <Alert role="img" aria-label={t(down.state === 'down' ? 'isDown' : 'isSlow')} className={down.state === 'down' ? 'text-danger' : 'text-quiet'} />}</Link> : <button type="button" data-stop aria-disabled={!a.can} onClick={() => pick(s)} className={`${cls} text-quiet font-normal!`}>{name}<Lock role="img" aria-label={t(a.pending ? 'requested' : a.can ? 'requestAccess' : 'noAccess')} /></button> }
  return (
    <dialog ref={ref} aria-label={t('backToServices')} onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }} className="sheet on-wall m-0 max-h-dvh w-full max-w-none overflow-y-auto bg-wall p-0">
      <div className="wrap pb-12">
        <div className="flex h-(--barh) items-center justify-between gap-4"><SearchBox autoFocus value={q} onType={setQ} onGo={() => { if (best) pick(best) }} className="w-[min(36rem,70%)]" />
          <button type="button" onClick={onClose} aria-label={t('close')} className="key"><X /></button></div>
        <p role="status" className="sr-only">{q.trim() && t('foundCount', { n: found.length })}</p>
        {shown.length ? <Follow plate="bg-tint" className="-mx-3 mt-6 grid gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3">{categories.map(c => { const items = shown.filter(s => s.category === c.id); return items.length > 0 && <section key={c.id}><h2 className="mb-1.5 px-3 text-quiet">{tx(c.name)}</h2><ul>{items.map(s => <li key={s.id}>{row(s)}</li>)}</ul></section> })}</Follow>
          : <p className="mt-9 text-lg">{t('noResults', { q: q.trim() })} {t('findTip')}</p>}
      </div>
    </dialog>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, clock } = useI18n(), { me, signOut, ended, setEarly, refresh } = useSession(), { pathname } = useLocation(), links = useLinks().filter(l => !l.inside), { leave } = useLeaving(), tour = useTour()
  const [open, setOpen] = useState(false), [all, setAll] = useState(false), [asking, setAsking] = useState<Service | null>(null), [ending, setEnding] = useState(false), [face, setFace] = useState(false), box = useRef<HTMLDivElement>(null)
  const [talking, setTalking] = useState(false), answers = useAssistant(() => setTalking(false)), [met, setMet] = useState(false) // The conversation stays, even when the assistant is away for a moment.
  useEffect(() => { if (answers) setMet(true) }, [answers])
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
  const count = list.length > 0 && <span className="grid h-[1.4rem] min-w-[1.4rem] place-items-center bg-marker px-1.5 text-sm leading-none font-semibold"><span aria-hidden="true">{list.length}</span><span className="sr-only">{t('waitingCount', { n: list.length })}</span></span>
  return (
    <StatusProvider><AssistantCtx value={answers}><WaitingCtx value={{ list, reload }}><div className="flex min-h-dvh flex-col">
      <a href="#content" onClick={e => { e.preventDefault(); document.getElementById('content')?.focus() }} className="sr-only z-50 bg-paper px-5 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3 lifted">{t('skip')}</a>
      <header className="topbar on-wall sticky top-0 z-20">
        <div className="flex h-(--barh) items-center gap-[clamp(.8rem,1.5vw,1.8rem)] px-(--gutter) max-[1366px]:gap-3 max-[480px]:gap-2">
          <Link to="/" aria-label={`${config.productName}: ${t('startPage')}`}><Logo /></Link>
          <Button cap={Grid} data-ask="all-services" data-place="all" aria-haspopup="dialog" onClick={() => setAll(true)} className="shrink-0 whitespace-nowrap min-[1366px]:ml-3">{t('backToServices')}</Button>
          <nav className="strip shrink-0 max-xl:hidden">{links.map(l => <NavLink key={l.to} to={l.to} data-place={l.to === '/docs' ? undefined : 'manage'}>{t(l.key)}{l.to === '/requests' && count}</NavLink>)}</nav>
          <div ref={box} className="relative ml-auto flex min-w-0 items-center gap-1.5 max-sm:gap-0">{(answers || talking) && <AskButton open={talking} onClick={() => setTalking(!talking)} />}<Preferences className="max-sm:hidden" />
            <button type="button" data-ask="account" data-place="account" aria-expanded={open} onClick={() => setOpen(!open)} className="-mr-3 flex min-h-12 min-w-0 items-center gap-2 px-3 text-right leading-tight hover:bg-tint">
              <span aria-hidden="true" className="grid size-9 place-items-center bg-tint font-semibold md:hidden">{me.displayName.split(/\s+/).slice(0, 2).map(w => w[0]).join('')}</span>
              <span className="max-w-52 min-w-0 max-md:sr-only"><span className="block truncate font-semibold">{me.displayName}</span><span className="flex justify-end gap-1 text-sm text-quiet"><span className="truncate">{me.roleNames[0] ?? t('noRole')}</span>{me.roleNames.length > 1 && <span><span aria-hidden="true">+{me.roleNames.length - 1}</span><span className="sr-only">, {me.roleNames.slice(1).join(', ')}</span></span>}</span></span>
              <ChevronDown className={open ? 'rotate-180' : ''} /><span className="sr-only">{t('menu')}</span>
            </button>
            {open && <div className="on-paper raised lifted fade absolute top-full right-0 mt-2 w-80 p-5">
              <nav className="mb-3 grid border-b border-line pb-3 xl:hidden">{links.map(l => <NavLink key={l.to} to={l.to} className="flex min-h-11 items-center gap-2 font-semibold hover:underline aria-[current]:underline">{t(l.key)}{l.to === '/requests' && count}</NavLink>)}</nav>
              <p className="text-lg font-semibold break-words">{me.displayName}</p><p className="text-quiet">{me.department ?? t('noDepartment')}</p><p className="text-quiet">{me.roleNames.join(', ') || t('noRole')}</p>
              {me.face && <button type="button" onClick={() => { setOpen(false); setFace(true) }} className="textlink mt-3 flex h-11 items-center gap-2"><ScanFace />{t(me.face === 'on' ? 'faceMenuOn' : 'faceMenu')}</button>}
              {config.features.tour && <button type="button" onClick={() => { setOpen(false); tour('welcome') }} className={`textlink flex h-11 items-center gap-2 ${me.face ? '' : 'mt-3'}`}><Bishop />{t('tour_show')}</button>}
              <Preferences className="mt-2 -ml-3 sm:hidden" />
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2"><Button onClick={() => leave(signOut)}>{t('signOut')}</Button><Link to="/about" className="textlink flex h-11 items-center">{t('about', { name: config.productName })}</Link></div>
            </div>}
          </div>
        </div>
      </header>
      <div role="status">{ending && !ended && <p className="bg-marker px-5 py-1.5 text-center font-semibold">{t('sessionEnding', { time: clock(me.sessionEndsAt) })} <button type="button" onClick={() => setEarly(true)} className="textlink ml-2 h-9">{t('signInAgain')}</button></p>}</div>
      <main id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">{children}</main>
      {all && <AllServices onClose={() => setAll(false)} onAsk={s => { setAll(false); setAsking(s) }} />}{face && <FaceSetup onClose={() => setFace(false)} />}{asking && <RequestAccess service={asking} onClose={() => setAsking(null)} />}
      {met && <Assistant open={talking} ready={answers} onOpen={setTalking} onAsk={setAsking} />}
    </div></WaitingCtx></AssistantCtx></StatusProvider>
  )
}

/** The top of a page: a piece of the wall that belongs with the bar over it. It scrolls away, but its lower edge of squares stays below the bar. */
export const Band = ({ children, className = '' }: { children: ReactNode; className?: string }) => <><div className="band on-wall"><div className={`wrap ${className}`}>{children}</div></div><i aria-hidden="true" className="fringe" /></>

/** The heading of a list page. */
export function PageHead({ title, lead, action, tabs }: { title: string; lead: string; action?: ReactNode; /** The pages that belong with this one, itself included. */ tabs?: [string, Key][] }) {
  const { t } = useI18n(), links = useLinks()
  useTitle(title)
  return <Band className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pt-[clamp(1.4rem,4vh,2.8rem)] pb-[calc(var(--s)*.6)]"><div><h1 className="say title">{title}</h1><p className="mt-2.5 text-lg text-quiet">{lead}</p>{tabs && <nav aria-label={t('views')} className="strip mt-6">{tabs.filter(([to]) => links.some(l => l.to === to)).map(([to, key]) => <NavLink key={to} to={to} end>{t(key)}</NavLink>)}</nav>}</div>{action}</Band>
}
export const Page = ({ children }: { children: ReactNode }) => <div className="wrap below pb-32">{children}</div>
