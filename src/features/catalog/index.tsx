import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, Lock, X } from 'lucide-react'
import { Link } from 'react-router'
import { api, type AccessRequest, type Outcome, type RecentCheck } from '../../api'
import { config } from '../../config'
import { firstDay } from '../../data/firstDay'
import { categories, full, fullNeeds, openToAll, pathOf, serviceById, services, type Service, type ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useAnswers } from '../../lib/answers'
import { calm, comesBack, glideTo, useArrival } from '../../lib/motion'
import { useTitle } from '../../lib/title'
import { useMe, useSession } from '../../session'
import { useLinks, useWaiting } from '../../Shell'
import { along, leap, Stand, type Stop } from '../../table/Table'
import { Badge, buttonClass, Follow, Notice, Sign, type Tone } from '../../ui'
import { Still } from '../../ui/AtWork'
import { PageIcon, ServiceIcon } from '../../ui/ServiceIcon'
import { useTalking } from '../assistant'
import { StatusMark } from '../status'
import { useTouring } from '../tour'
import { Offer, useOffer } from '../tour/Offer'
import { FindBox, useAccess, usePlaces } from './find'
import { RequestAccess } from './RequestAccess'

export const levels = Array.from({ length: 56 }, (_, i) => Math.max(0.06, Math.abs(Math.sin(i * 0.47) * Math.sin(i * 0.13 + 0.5)) * (0.65 + 0.35 * Math.sin(i * 2.1))))
export const Wave = ({ levels: list = levels, className, played = 1 }: { levels?: number[]; className?: string; played?: number }) => (
  <svg viewBox={`0 0 ${list.length * 6} 120`} preserveAspectRatio="none" className={className} aria-hidden="true" fill="currentColor">{list.map((h, i) => <rect key={i} x={i * 6} y={60 - h * 58} width="3.4" height={h * 116} rx="1.7" opacity={i / list.length < played ? 1 : 0.35} />)}</svg>
)

const tone: Partial<Record<Outcome, Tone>> = { partial: 'info', rejected: 'info', failed: 'bad' }
const plot = 'flex h-full w-full items-start gap-3.5 rounded-2xl px-4 py-3.5 text-left leading-snug'

/** The full check goes over the whole width, because it takes in several of the services below it. */
function Whole() {
  const { t, tx } = useI18n(), me = useMe(), mine = fullNeeds.filter(id => me.services.includes(id)).length + 1 // Anyone can have the quality checked.
  return <li className="col-span-full"><Link data-stop to={pathOf(full)} className={plot}><span data-icon={full.id} className="mt-[.1rem] shrink-0"><ServiceIcon id={full.id} className="size-[1.6rem]" /></span><span className="min-w-0 flex-1"><b data-service={full.id} className="block w-fit text-xl leading-snug font-semibold">{tx(full.name)}</b><span className="mt-0.5 block text-balance text-quiet">{tx(full.description)}</span>{mine <= fullNeeds.length && <span className="mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold"><Lock size={15} strokeWidth={2.2} aria-hidden="true" />{t('full_open', { n: mine, total: fullNeeds.length + 1 })}</span>}</span></Link></li>
}
function Row({ s, onAsk }: { s: Service; onAsk: (s: Service) => void }) {
  const { t, tx, date } = useI18n(), { open, pending, can, until } = useAccess()(s), note = 'mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold'
  const body = (more: ReactNode) => <><span data-icon={s.id} className={`mt-[.1rem] shrink-0 ${open ? '' : 'opacity-60'}`}><ServiceIcon id={s.id} className="size-[1.6rem]" /></span><span className="min-w-0 flex-1"><b data-service={s.id} className="block w-fit text-xl leading-snug font-semibold">{tx(s.name)}</b><span className="mt-0.5 block text-pretty text-quiet">{tx(s.description)}</span>{more}</span></>
  if (open) return <li><Link data-stop to={`/s/${s.id}`} className={plot}>{body(<>{until && <span className={note}>{t('until', { date: date(until) })}</span>}<StatusMark id={s.id} /></>)}</Link></li>
  return <li><button type="button" data-stop={can || undefined} disabled={!can} onClick={() => onAsk(s)} className={plot}>{body(<span className={`${note} ${can ? 'text-strong' : 'text-quiet'}`}><Lock size={15} strokeWidth={2.2} aria-hidden="true" />{t(pending ? 'requested' : can ? 'requestAccess' : 'noAccess')}</span>)}</button></li>
}

/** What was decided about this person's own requests, until they've read it. Opening the service counts as reading it. `told` is what another window says already. */
function Answers({ onAsk, told }: { onAsk: (s: Service) => void; told: ServiceId[] }) {
  const { t, tx, date } = useI18n(), { approved: every, declined, putAway } = useAnswers(), approved = every.filter(q => !told.includes(q.serviceId)), name = (q: AccessRequest) => tx(serviceById(q.serviceId)!.name)
  const card = (tone: Tone, title: string, body: ReactNode, action: ReactNode, all: AccessRequest[]) => <div key={tone} className="on-paper lifted fade flex items-center gap-3.5 rounded-2xl bg-paper py-3 pr-2.5 pl-5 leading-snug"><Sign tone={tone} className="size-[1.6em]" /><div className="min-w-0 flex-1 py-0.5"><b className="block text-lg leading-snug font-semibold">{title}</b>{body}</div>{action}<button type="button" onClick={() => putAway(...all)} aria-label={t('putAway')} title={t('putAway')} className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-xl text-quiet hover:bg-strong/8 hover:text-strong"><X size={19} aria-hidden="true" /></button></div>
  const [one] = approved, [no] = declined, small = buttonClass('light')
  return <div role="status" className="grid gap-3 empty:hidden">
    {approved.length === 1 && card('good', t('nowOpen', { service: name(one) }), (one.decidedBy || one.expiresOn) && <span className="block text-quiet">{one.decidedBy ? one.expiresOn ? t('approvedByUntil', { name: one.decidedBy, date: date(one.expiresOn) }) : t('approvedBy', { name: one.decidedBy }) : t('until', { date: date(one.expiresOn!) })}</span>, <Link to={`/s/${one.serviceId}`} aria-label={t('openService', { service: name(one) })} className={small}>{t('open')}</Link>, approved)}
    {approved.length > 1 && card('good', t('nowOpenMany', { n: approved.length }), <span className="flex flex-wrap gap-x-4">{approved.map(q => <Link key={q.id} to={`/s/${q.serviceId}`} className="textlink py-1">{name(q)}</Link>)}</span>, null, approved)}
    {no && card('info', t('wasDeclined', { service: name(no) }), no.note && <span className="line-clamp-3 text-quiet wrap-anywhere">“{no.note}”</span>, <button type="button" aria-label={`${t('askAgain')}: ${name(no)}`} onClick={() => onAsk(serviceById(no.serviceId)!)} className={small}>{t('askAgain')}</button>, [no])}
  </div>
}

/** What stands under the search: answers to this person's requests, people waiting for them, and the services they use most. */
function News({ last, most, told, onAsk }: { last?: RecentCheck; most: Service[]; told: ServiceId[]; onAsk: (s: Service) => void }) {
  const { t, tx, time } = useI18n(), me = useMe(), waiting = useWaiting(), asked = me.requests.filter(r => r.status === 'pending').map(r => tx(serviceById(r.serviceId)!.name)), total = services.filter(s => me.available.includes(s.id)).length
  const names = [...new Set(waiting.map(q => q.userName))]
  const line = (label: string, main: string, more?: string, to?: string) => { const body = <>{label && <span className="block text-quiet">{label}</span>}<b className="my-0.5 block text-lg leading-snug font-semibold group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{main}</b>{more && <span className="block text-quiet">{more}</span>}</>; return to ? <Link to={to} className="group block max-w-full leading-snug">{body}</Link> : <div className="max-w-full leading-snug">{body}</div> }
  return <div className="mt-7 grid gap-6">
    <Answers onAsk={onAsk} told={told} />
    {names.length > 0 && <Link to="/requests" className="btn group flex items-center justify-between gap-4 rounded-2xl bg-marker px-5 py-3.5 leading-snug text-ink"><span className="min-w-0"><b className="block text-lg font-semibold">{t('peopleWaiting', { n: names.length })}</b><span className="block truncate">{names.slice(0, 2).join(', ')}{names.length > 2 && ` +${names.length - 2}`}</span></span><ArrowRight size={21} className="shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Link>}
    {most.length > 1 && <nav data-ask="most-used" aria-label={t('mostUsed')}><p className="mb-1.5 text-quiet">{t('mostUsed')}</p><Follow as="ul" hover plate="rounded-xl tile" className="-mx-4 grid grid-cols-2">{most.map(s => <li key={s.id}><Link data-stop to={`/s/${s.id}`} className="flex min-h-12 items-center gap-3 rounded-xl px-4 py-2 text-lg leading-tight font-semibold"><span data-icon={s.id} className="shrink-0"><ServiceIcon id={s.id} className="size-[1.45rem]" /></span><span data-service={s.id}>{tx(s.name)}</span></Link></li>)}</Follow></nav>}
    <div className="flex flex-wrap gap-x-12 gap-y-5 empty:hidden">
      {last && most.length < 2 && line(t('yourLast'), tx(serviceById(last.serviceId)!.name), time(last.at), me.services.includes(last.serviceId) ? `/s/${last.serviceId}` : undefined)}
      {asked.length > 0 && line(t(asked.length > 1 ? 'yourRequests' : 'yourRequest', { n: asked.length }), asked.slice(0, 3).join(', ') + (asked.length > 3 ? ` +${asked.length - 3}` : ''), t('waiting'))}
      {!last && !asked.length && line('', t('youCanOpen', { n: me.services.length, total }), me.services.length < total && config.features.accessRequests ? t('askForMore') : undefined)}
      {!last && line(t('newHere'), tx(firstDay.title), t('firstDayLead'), `/docs/${firstDay.id}`)}
    </div>
  </div>
}

/** The parts at the end of the page. The bishop stands by a clock for one of them, and in front of a row of pawns for the other. */
const Last = ({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) => <section id={id} className="anchor last"><div className="words"><header><h2 tabIndex={-1} data-ask={id === 'g-recent' ? 'recent-checks' : undefined} className="say mid w-fit outline-none">{title}</h2><p className="mt-3 text-lg text-quiet">{lead}</p></header><div className="mt-7">{children}</div></div></section>

interface Known { id: string; recent: RecentCheck[]; most: ServiceId[] }
/** What the page last showed someone, so it's there at once when they come back. */
let known: Known | null = null
/** Someone's own checks. The first time, the words wait for them a moment, because they would move up when they come in. */
function useOwn(id: string, wait: boolean) {
  const [own, setOwn] = useState(() => (known?.id === id ? known : null)), [late, setLate] = useState(false)
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => setLate(true), 400), was = known?.id === id ? known : null
    Promise.allSettled([api.recentChecks(), api.mostUsed()]).then(([a, b]) => {
      if (!live) return
      known = { id, recent: a.status === 'fulfilled' ? a.value : was?.recent ?? [], most: b.status === 'fulfilled' ? b.value : was?.most ?? [] }
      // What someone uses most keeps its order until they come back, so nothing changes place under the pointer.
      setOwn({ ...known, most: was?.most.length ? was.most : known.most })
    })
    return () => { live = false; clearTimeout(timer) }
  }, [id])
  return { recent: own?.recent ?? [], most: own?.most ?? [], ready: !wait || !!own || late, /** Whether there have been any, once that's known. */ checked: own ? own.recent.length > 0 : undefined }
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))
/** The part of the page someone was at. Its picture is there at once when they come back to it. */
let left: Stop = ''
export function Catalog() {
  const { t, tx, time } = useI18n(), me = useMe(), { refresh } = useSession(), links = useLinks().filter(l => l.to !== '/')
  const [asking, setAsking] = useState<Service | null>(null), ask = useCallback((s: Service) => setAsking(s), []), [now, setNow] = useState<Stop>(() => (comesBack() ? left : ''))
  const arriving = useArrival(), root = useRef<HTMLDivElement>(null), { recent, most, ready, checked } = useOwn(me.id, !arriving), [held] = useState(!ready)
  // The offer waits until the opening has finished. What it says is left out beside it from the start, and the bishop leaves room for it, so nothing moves when it comes.
  const [settled, settle] = useState(false), offer = useOffer(checked, settled), [closed, close] = useState(false), coming = closed ? null : offer, told = offer?.items.flatMap(i => (i.request ? [i.request.serviceId] : [])) ?? []
  const touring = useTouring(), talking = useTalking()
  useEffect(() => { if (touring) close(true) }, [touring])
  useEffect(() => { const id = setTimeout(() => settle(true), calm() ? 0 : arriving ? 2500 : 900); return () => clearTimeout(id) }, [arriving])
  useTitle(t('startPage'))
  // Nobody has to wait for the opening: a click or a key shows everything at once.
  useEffect(() => {
    if (!arriving) return
    const skip = () => root.current?.getAnimations({ subtree: true }).forEach(a => { if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish() })
    addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true })
    return () => { removeEventListener('pointerdown', skip); removeEventListener('keydown', skip) }
  }, [arriving])
  useEffect(() => { refresh() }, [refresh]) // Picks up access that was approved while the person was elsewhere.
  const places = usePlaces(), shown = places.filter((s): s is Service => s.id !== full.id), whole = places.length > shown.length, groups = categories.map(c => ({ ...c, items: shown.filter(s => s.category === c.id) })).filter(g => g.items.length)
  /** Someone picked a group, or points at its name. The bishop goes there in one move, and doesn't follow the scrolling until it's there. */
  const picked = useRef<Stop | null>(null), peeked = useRef(false), timer = useRef(0)
  useEffect(() => { left = now }, [now])
  // In a low window the words come down to where the squares are, so the board leaves them room.
  const [low, setLow] = useState(false)
  useLayoutEffect(() => {
    const el = root.current!.querySelector('.open .words')!, look = () => setLow(el.getBoundingClientRect().bottom + scrollY > innerHeight * 0.74), o = new ResizeObserver(look)
    o.observe(el); addEventListener('resize', look)
    return () => { o.disconnect(); removeEventListener('resize', look) }
  }, [])
  useLayoutEffect(() => {
    let frame = 0
    const go = () => {
      frame = 0
      if (!root.current) return // Someone has gone on already.
      const parts = [...root.current.querySelectorAll<HTMLElement>('.anchor')].map(el => ({ stop: el.id.replace(/^g-/, '') as Stop, top: el.getBoundingClientRect().top / innerHeight, low: el.matches('.last') }))
      setNow(picked.current ?? parts.filter(p => p.top <= 0.56).at(-1)?.stop ?? '')
      if (picked.current !== null || peeked.current) return
      // The bishop goes from one group's piece to the next while the words of the one go out at the top and those of the next come up.
      const gone = parts.map((p, i) => clamp(!i ? (1.24 - p.top) / 0.3 : p.low ? (0.62 - p.top) / 0.38 : (0.82 - p.top) / 0.5)), i = Math.max(0, gone.findLastIndex(k => k > 0))
      if (parts.length) along(parts[i - 1]?.stop ?? '', parts[i].stop, gone[i])
    }
    const later = () => { frame ||= requestAnimationFrame(go) }
    // Someone who comes back is only taken to their place after this.
    queueMicrotask(go); later(); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later)
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', later); removeEventListener('resize', later) }
  }, [groups.length, recent.length])
  const jump = (id: Stop) => { const el = document.getElementById(`g-${id}`)!; clearTimeout(timer.current); peeked.current = false; picked.current = id; setNow(id); leap(id); glideTo(el, () => { picked.current = null }); el.querySelector('h2')?.focus({ preventScroll: true }) }
  // Pointing at a name shows its piece already, once the pointer rests there for a moment.
  const look = (id: Stop | null) => { clearTimeout(timer.current); if (picked.current !== null) return; timer.current = window.setTimeout(() => { peeked.current = id !== null; leap(id ?? now) }, id ? 160 : 260) }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div ref={root} className={`two ${arriving ? 'arrive' : ''}`}>
      <section className="open long"><div className={`words ${held ? ready ? 'fade' : 'invisible' : ''}`}>
        <h1 className="say big">{t('ask')}</h1><FindBox onAsk={ask} /><News last={recent[0]} most={most.filter(x => me.services.includes(x)).map(x => serviceById(x)!)} told={told} onAsk={ask} />
        <button type="button" onClick={() => jump(groups[0].id)} className="down textlink mt-7 -ml-1 flex min-h-11 w-fit items-center gap-2 px-1 whitespace-nowrap">{t('allCount', { n: shown.length })}<ArrowDown size={18} strokeWidth={2.1} aria-hidden="true" /></button>
      </div></section>
      <div className={`side ${coming ? 'offered' : talking ? 'talking' : ''}`}><div>
        <Stand className="spot" fixed groups view="start" calm={low ? [0.57, 0.38] : undefined} where={coming ? 'offered' : talking ? 'talking' : undefined} />
        <nav data-ask="groups" aria-label={t('jumpTo')}><Follow as="ul" hover rest plate="rounded-xl tile" onPointerLeave={() => look(null)} className="grid justify-items-end">{groups.map(g => <li key={g.id}><button type="button" data-stop aria-current={now === g.id || undefined} onClick={() => jump(g.id)} onPointerEnter={() => look(g.id)} className="min-h-9 rounded-xl px-3.5 text-right whitespace-nowrap text-quiet transition-colors hover:text-strong aria-[current]:font-semibold aria-[current]:text-strong">{tx(g.name)}</button></li>)}</Follow></nav>
        {coming && settled && <Offer offer={coming} onClose={() => close(true)} />}
      </div></div>
      <div className="pb-[22vh]">
        {me.services.every(s => openToAll.includes(s)) && <div className="words"><Notice title={t('emptyCatalog')}>{config.features.accessRequests ? t('emptyCatalogBody') : t('emptyCatalogAsk')}</Notice></div>}
        {groups.map(g => <section key={g.id} id={`g-${g.id}`} className="room anchor"><div className="words"><header><h2 tabIndex={-1} className="say mid outline-none">{tx(g.name)}</h2><p className="mt-3 max-w-[34em] text-lg text-pretty text-quiet">{tx(g.about)}</p></header><Follow as="ul" hover plate="rounded-2xl tile" className="roomy -mx-4 mt-6">{whole && g.id === full.category && <Whole />}{g.items.map(s => <Row key={s.id} s={s} onAsk={ask} />)}</Follow></div></section>)}
        {recent.length > 0 && <Last id="g-recent" title={t('recent')} lead={t('recentLead')}><Follow as="ul" hover plate="rounded-xl tile" className="-mx-4">{recent.map(r => { const s = serviceById(r.serviceId)!, usable = me.services.includes(s.id), body = <><span className="flex min-w-0 items-center gap-3.5"><ServiceIcon id={s.id} className="size-[1.4rem]" /><b className="min-w-0 font-semibold">{tx(s.name)}{r.action !== 'run' && <span className="font-normal text-quiet"> ({t(`act_${r.action}`, { n: r.subject ?? '' })})</span>}</b></span><span>{tone[r.outcome] ? <Badge tone={tone[r.outcome]}>{t(`o_${r.outcome}` as Key)}</Badge> : t(`o_${r.outcome}` as Key)}</span><time dateTime={r.at} className="text-right text-quiet">{time(r.at)}</time></>, row = 'grid min-h-14 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] items-center gap-x-5 rounded-xl px-4 py-2 leading-snug'
          return <li key={r.id}>{usable ? <Link data-stop to={`/s/${s.id}`} className={row}>{body}</Link> : <div className={row}>{body}</div>}</li> })}</Follow></Last>}
        {links.length > 1 && <Last id="g-manage" title={t('manage')} lead={t('manageLead')}><Follow as="ul" hover plate="rounded-2xl tile" className="roomy -mx-4">{links.map(l => <li key={l.to}><Link data-stop to={l.to} className={plot}><PageIcon to={l.to} className="mt-[.1rem] size-[1.6rem]" /><span className="min-w-0 flex-1"><b className="block w-fit text-xl font-semibold">{t(l.key)}</b><span className="mt-0.5 block text-quiet">{t(l.lead)}</span></span></Link></li>)}</Follow></Last>}
      </div>
      <Still />
      {asking && <RequestAccess service={asking} onClose={() => setAsking(null)} />}
    </div>
  )
}
