import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Lock, X } from 'lucide-react'
import { Link } from 'react-router'
import { api, type AccessRequest, type Outcome, type RecentCheck } from '../../api'
import type { Scene } from '../../art/shapes'
import { open } from '../../art/stage'
import { config } from '../../config'
import { firstDay } from '../../data/firstDay'
import { categories, full, fullNeeds, openToAll, pathOf, serviceById, services, type Service, type ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useAnswers } from '../../lib/answers'
import { calm, comesBack, glideTo, useArrival } from '../../lib/motion'
import { useTitle } from '../../lib/title'
import { useMe, useSession } from '../../session'
import { useLinks, useWaiting } from '../../Shell'
import { Badge, buttonClass, Follow, Notice, Sign, Still, useWater, type Tone } from '../../ui'
import { PageIcon, ServiceIcon } from '../../ui/ServiceIcon'
import { StatusMark } from '../status'
import { useTouring } from '../tour'
import { Offer, useOffer } from '../tour/Offer'
import { FindBox, useAccess, usePlaces } from './find'
import { RequestAccess } from './RequestAccess'

export const levels = Array.from({ length: 56 }, (_, i) => Math.max(0.06, Math.abs(Math.sin(i * 0.47) * Math.sin(i * 0.13 + 0.5)) * (0.65 + 0.35 * Math.sin(i * 2.1))))
export const Wave = ({ levels: list = levels, className, played = 1 }: { levels?: number[]; className?: string; played?: number }) => (
  <svg viewBox={`0 0 ${list.length * 6} 120`} preserveAspectRatio="none" className={className} aria-hidden="true" fill="currentColor">{list.map((h, i) => <rect key={i} x={i * 6} y={60 - h * 58} width="3.4" height={h * 116} rx="1.7" opacity={i / list.length < played ? 1 : 0.35} />)}</svg>
)

/** The picture for a part of the page: each group has what it's about, and the start and the end have the bishop. */
const sceneOf = (id: string): Scene => (id === '' || id === 'recent' ? 'bishop' : (id as Scene))
/** The room for that picture. The water leaves the form clear in the middle of it. */
const Room = () => <i data-water aria-hidden="true" className="space" />
const tone: Partial<Record<Outcome, Tone>> = { partial: 'info', rejected: 'info', failed: 'bad' }
const spot = 'flex h-full w-full items-start gap-4 rounded-3xl px-4 py-3.5 text-left leading-snug'

/** The full check goes over the whole width, because it takes in several of the services below it. */
function Whole() {
  const { t, tx } = useI18n(), me = useMe(), mine = fullNeeds.filter(id => me.services.includes(id)).length + 1 // Anyone can have the quality checked.
  return <li className="col-span-full"><Link data-stop to={pathOf(full)} className={spot}><span data-icon={full.id} className="mt-[.1rem] shrink-0"><ServiceIcon id={full.id} className="size-[1.6rem]" /></span><span className="min-w-0 flex-1"><b data-service={full.id} className="block w-fit text-xl leading-snug font-semibold">{tx(full.name)}</b><span className="mt-0.5 block text-balance text-quiet">{tx(full.description)}</span>{mine <= fullNeeds.length && <span className="mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold"><Lock size={15} strokeWidth={2.2} aria-hidden="true" />{t('full_open', { n: mine, total: fullNeeds.length + 1 })}</span>}</span></Link></li>
}
function Row({ s, onAsk }: { s: Service; onAsk: (s: Service) => void }) {
  const { t, tx, date } = useI18n(), { open, pending, can, until } = useAccess()(s), note = 'mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold'
  const body = (more: ReactNode) => <><span data-icon={s.id} className={`mt-[.1rem] shrink-0 ${open ? '' : 'opacity-60'}`}><ServiceIcon id={s.id} className="size-[1.6rem]" /></span><span className="min-w-0 flex-1"><b data-service={s.id} className="block w-fit text-xl leading-snug font-semibold">{tx(s.name)}</b><span className="mt-0.5 block text-pretty text-quiet">{tx(s.description)}</span>{more}</span></>
  if (open) return <li><Link data-stop to={`/s/${s.id}`} className={spot}>{body(<>{until && <span className={note}>{t('until', { date: date(until) })}</span>}<StatusMark id={s.id} /></>)}</Link></li>
  return <li><button type="button" data-stop={can || undefined} disabled={!can} onClick={() => onAsk(s)} className={spot}>{body(<span className={`${note} ${can ? 'text-strong' : 'text-quiet'}`}><Lock size={15} strokeWidth={2.2} aria-hidden="true" />{t(pending ? 'requested' : can ? 'requestAccess' : 'noAccess')}</span>)}</button></li>
}

/** What was decided about this person's own requests, until they've read it. Opening the service counts as reading it. `told` is what another window says already. */
function Answers({ onAsk, told }: { onAsk: (s: Service) => void; told: ServiceId[] }) {
  const { t, tx, date } = useI18n(), { approved: every, declined, putAway } = useAnswers(), approved = every.filter(q => !told.includes(q.serviceId)), name = (q: AccessRequest) => tx(serviceById(q.serviceId)!.name)
  const card = (tone: Tone, title: string, body: ReactNode, action: ReactNode, all: AccessRequest[]) => <div key={tone} className="fade flex items-center gap-3.5 rounded-3xl bg-tint py-3 pr-2.5 pl-5 text-left leading-snug"><Sign tone={tone} className="size-[1.6em]" /><div className="min-w-0 flex-1 py-0.5"><b className="block text-lg leading-snug font-semibold">{title}</b>{body}</div>{action}<button type="button" onClick={() => putAway(...all)} aria-label={t('putAway')} title={t('putAway')} className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full text-quiet hover:bg-strong/8 hover:text-strong"><X size={19} aria-hidden="true" /></button></div>
  const [one] = approved, [no] = declined, small = buttonClass('light')
  return <div role="status" className="mx-auto grid w-full max-w-[40rem] gap-3 empty:hidden">
    {approved.length === 1 && card('good', t('nowOpen', { service: name(one) }), (one.decidedBy || one.expiresOn) && <span className="block text-quiet">{one.decidedBy ? one.expiresOn ? t('approvedByUntil', { name: one.decidedBy, date: date(one.expiresOn) }) : t('approvedBy', { name: one.decidedBy }) : t('until', { date: date(one.expiresOn!) })}</span>, <Link to={`/s/${one.serviceId}`} aria-label={t('openService', { service: name(one) })} className={small}>{t('open')}</Link>, approved)}
    {approved.length > 1 && card('good', t('nowOpenMany', { n: approved.length }), <span className="flex flex-wrap gap-x-4">{approved.map(q => <Link key={q.id} to={`/s/${q.serviceId}`} className="textlink py-1">{name(q)}</Link>)}</span>, null, approved)}
    {no && card('info', t('wasDeclined', { service: name(no) }), no.note && <span className="line-clamp-3 text-quiet wrap-anywhere">“{no.note}”</span>, <button type="button" aria-label={`${t('askAgain')}: ${name(no)}`} onClick={() => onAsk(serviceById(no.serviceId)!)} className={small}>{t('askAgain')}</button>, [no])}
  </div>
}

/** What stands under the search: answers to this person's requests, people waiting for them, and the services they use most. */
function News({ beside, last, most, told, onAsk }: { /** There's a window at the right of it. */ beside: boolean; last?: RecentCheck; most: Service[]; told: ServiceId[]; onAsk: (s: Service) => void }) {
  const { t, tx, time } = useI18n(), me = useMe(), waiting = useWaiting(), asked = me.requests.filter(r => r.status === 'pending').map(r => tx(serviceById(r.serviceId)!.name)), total = services.filter(s => me.available.includes(s.id)).length
  const names = [...new Set(waiting.map(q => q.userName))]
  const line = (label: string, main: string, more?: string, to?: string) => { const body = <>{label && <span className="block text-quiet">{label}</span>}<b className="my-0.5 block text-lg leading-snug font-semibold group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">{main}</b>{more && <span className="block text-quiet">{more}</span>}</>; return to ? <Link to={to} className="group block max-w-full leading-snug">{body}</Link> : <div className="max-w-full leading-snug">{body}</div> }
  return <div className="news">
    {most.length > 1 && <nav data-ask="most-used" aria-label={t('mostUsed')} className={`flex flex-wrap items-center justify-center gap-x-3 ${beside ? 'mx-auto max-w-[39.5rem]' : ''}`}><p className="text-quiet">{t('mostUsed')}</p><Follow as="ul" hover plate="rounded-full bg-tint" className="flex flex-wrap justify-center">{most.slice(0, beside ? 3 : 5).map(s => <li key={s.id}><Link data-stop to={`/s/${s.id}`} className="flex min-h-11 items-center gap-2 rounded-full px-3.5 leading-tight font-semibold"><span data-icon={s.id} className="shrink-0"><ServiceIcon id={s.id} className="size-[1.3rem]" /></span><span data-service={s.id}>{tx(s.name)}</span></Link></li>)}</Follow></nav>}
    <Answers onAsk={onAsk} told={told} />
    {names.length > 0 && <Link to="/requests" className="group mx-auto flex w-full max-w-[40rem] items-center justify-between gap-4 rounded-3xl bg-look px-6 py-3 text-left leading-snug text-ink"><span className="min-w-0"><b className="block text-lg font-semibold">{t('peopleWaiting', { n: names.length })}</b><span className="block truncate">{names.slice(0, 2).join(', ')}{names.length > 2 && ` +${names.length - 2}`}</span></span><ArrowRight size={21} className="shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Link>}
    <div className="flex flex-wrap justify-center gap-x-12 gap-y-5 empty:hidden">
      {last && most.length < 2 && line(t('yourLast'), tx(serviceById(last.serviceId)!.name), time(last.at), me.services.includes(last.serviceId) ? `/s/${last.serviceId}` : undefined)}
      {asked.length > 0 && line(t(asked.length > 1 ? 'yourRequests' : 'yourRequest', { n: asked.length }), asked.slice(0, 3).join(', ') + (asked.length > 3 ? ` +${asked.length - 3}` : ''), t('waiting'))}
      {!last && !asked.length && line('', t('youCanOpen', { n: me.services.length, total }), me.services.length < total && config.features.accessRequests ? t('askForMore') : undefined)}
      {!last && line(t('newHere'), tx(firstDay.title), t('firstDayLead'), `/docs/${firstDay.id}`)}
    </div>
  </div>
}

/** The parts at the end of the page. */
const Last = ({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) => <section id={id} className="anchor last"><Room /><header className="grid justify-items-center"><h2 tabIndex={-1} data-ask={id === 'g-recent' ? 'recent-checks' : undefined} className="say mid w-fit outline-none">{title}</h2><p className="mt-3 max-w-[32em] text-lg text-pretty text-quiet">{lead}</p></header><div className="mt-7">{children}</div></section>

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

/** The part of the page someone was at. Its picture is there at once when they come back to it. */
let left = ''
export function Catalog() {
  const { t, tx, time } = useI18n(), me = useMe(), { refresh } = useSession(), links = useLinks().filter(l => l.to !== '/')
  const [asking, setAsking] = useState<Service | null>(null), ask = useCallback((s: Service) => setAsking(s), []), [now, setNow] = useState(() => (comesBack() ? left : '')), [peek, setPeek] = useState('')
  const arriving = useArrival(), root = useRef<HTMLDivElement>(null), { recent, most, ready, checked } = useOwn(me.id, !arriving), [held] = useState(!ready)
  // The opening comes first, and the words when the water has done its part. Nobody has to wait for it: a click or a key shows everything at once.
  const [phase, setPhase] = useState<'waits-for-water' | 'surface' | ''>(arriving ? 'waits-for-water' : ''), waits = phase === 'waits-for-water'
  useEffect(() => {
    if (!arriving) return
    const end = open(() => setPhase('surface')), skip = () => { end(); setPhase('') }
    addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true })
    return () => { removeEventListener('pointerdown', skip); removeEventListener('keydown', skip) }
  }, [arriving])
  // The offer waits until the words are there. What it says is left out beside it from the start, so nothing moves when it comes.
  const [settled, settle] = useState(false), offer = useOffer(checked, settled), [closed, close] = useState(false), offered = settled && offer && !closed ? offer : null, told = offer?.items.flatMap(i => (i.request ? [i.request.serviceId] : [])) ?? []
  const touring = useTouring()
  useEffect(() => { if (touring) close(true) }, [touring])
  useEffect(() => { if (waits) return; const id = setTimeout(() => settle(true), calm() ? 0 : 1000); return () => clearTimeout(id) }, [waits])
  useTitle(t('startPage'))
  useEffect(() => { refresh() }, [refresh]) // Picks up access that was approved while the person was elsewhere.
  const places = usePlaces(), shown = places.filter((s): s is Service => s.id !== full.id), whole = places.length > shown.length, groups = categories.map(c => ({ ...c, items: shown.filter(s => s.category === c.id) })).filter(g => g.items.length)
  // The picture goes with the part of the page someone is at.
  const parts = ['', ...groups.map(g => g.id), ...(recent.length ? ['recent'] : []), ...(links.length > 1 ? ['manage'] : [])], place = (id: string) => ({ scene: sceneOf(id), on: id && `g-${id}` }), n = parts.indexOf(now)
  useWater({ ...place(now), at: 'room', ...(peek && { scene: sceneOf(peek) }), beside: [parts[n + 1], parts[n - 1]].flatMap(id => (id === undefined ? [] : [place(id)])) })
  useEffect(() => { left = now }, [now])
  useEffect(() => {
    let frame = 0
    const move = () => {
      frame = 0
      const here = [...root.current!.querySelectorAll<HTMLElement>('.anchor')].filter(p => p.getBoundingClientRect().top <= innerHeight * 0.56).at(-1)?.id ?? ''
      setNow(heading.current ?? here.replace(/^g-/, ''))
    }
    const later = () => { frame ||= requestAnimationFrame(move) }
    // Not at once: someone who comes back is only taken to their place after this.
    later(); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later)
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', later); removeEventListener('resize', later) }
  }, [groups.length, recent.length])
  // The one that was picked is marked at once, not whatever goes by on the way.
  const heading = useRef<string | null>(null), jump = (id: string) => { const el = document.getElementById(`g-${id}`)!; heading.current = id; setPeek(''); setNow(id); glideTo(el, () => { heading.current = null }); el.querySelector('h2')?.focus({ preventScroll: true }) }
  // Pointing at a name shows its picture already, once the pointer rests there for a moment.
  const timer = useRef(0), look = (id: string) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setPeek(id), id ? 130 : 260) }
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div ref={root} className={`pond ${phase}`}>
      <section className={`open ${held ? (ready ? 'fade' : 'invisible') : ''}`}>
        <Room /><h1 className="say big">{t('ask')}</h1><FindBox onAsk={ask} /><News beside={!!offer && !closed} last={recent[0]} most={most.filter(x => me.services.includes(x)).map(x => serviceById(x)!)} told={told} onAsk={ask} />
      </section>
      {offered && <Offer offer={offered} onClose={() => close(true)} />}
      <i aria-hidden="true" className="fades" />
      <nav data-ask="groups" aria-label={t('jumpTo')} className="dock"><Follow as="ul" hover rest plate="rounded-full bg-tint" onPointerLeave={() => look('')} className="flex">{groups.map(g => <li key={g.id}><button type="button" data-stop aria-current={now === g.id || undefined} onClick={() => jump(g.id)} onPointerEnter={() => look(g.id)} className="min-h-11 rounded-full px-[clamp(.7rem,1vw,1.15rem)] whitespace-nowrap text-quiet transition-colors hover:text-strong aria-[current]:font-semibold aria-[current]:text-strong">{tx(g.name)}</button></li>)}</Follow></nav>
      {me.services.every(s => openToAll.includes(s)) && <div className="pt-8"><Notice title={t('emptyCatalog')}>{config.features.accessRequests ? t('emptyCatalogBody') : t('emptyCatalogAsk')}</Notice></div>}
      {groups.map(g => <section key={g.id} id={`g-${g.id}`} className="room anchor"><Room /><header className="grid justify-items-center"><h2 tabIndex={-1} className="say mid outline-none">{tx(g.name)}</h2><p className="mt-2 max-w-[48em] text-lg text-balance text-quiet">{tx(g.about)}</p></header><Follow as="ul" hover plate="rounded-3xl bg-tint" className="roomy mt-6">{whole && g.id === full.category && <Whole />}{g.items.map(s => <Row key={s.id} s={s} onAsk={ask} />)}</Follow></section>)}
      {recent.length > 0 && <Last id="g-recent" title={t('recent')} lead={t('recentLead')}><Follow as="ul" hover plate="rounded-2xl bg-tint" className="mx-auto max-w-[46rem] text-left">{recent.map(r => { const s = serviceById(r.serviceId)!, usable = me.services.includes(s.id), body = <><span className="flex min-w-0 items-center gap-3.5"><ServiceIcon id={s.id} className="size-[1.4rem]" /><b className="min-w-0 font-semibold">{tx(s.name)}{r.action !== 'run' && <span className="font-normal text-quiet"> ({t(`act_${r.action}`, { n: r.subject ?? '' })})</span>}</b></span><span>{tone[r.outcome] ? <Badge tone={tone[r.outcome]}>{t(`o_${r.outcome}` as Key)}</Badge> : t(`o_${r.outcome}` as Key)}</span><time dateTime={r.at} className="text-right text-quiet">{time(r.at)}</time></>, row = 'grid min-h-14 grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] items-center gap-x-5 rounded-2xl px-4 py-2 leading-snug'
        return <li key={r.id}>{usable ? <Link data-stop to={`/s/${s.id}`} className={row}>{body}</Link> : <div className={row}>{body}</div>}</li> })}</Follow></Last>}
      {links.length > 1 && <Last id="g-manage" title={t('manage')} lead={t('manageLead')}><Follow as="ul" hover plate="rounded-3xl bg-tint" className="roomy">{links.map(l => <li key={l.to}><Link data-stop to={l.to} className={spot}><PageIcon to={l.to} className="mt-[.1rem] size-[1.6rem]" /><span className="min-w-0 flex-1"><b className="block w-fit text-xl font-semibold">{t(l.key)}</b><span className="mt-0.5 block text-quiet">{t(l.lead)}</span></span></Link></li>)}</Follow></Last>}
      <Still />
      {asking && <RequestAccess service={asking} onClose={() => setAsking(null)} />}
    </div>
  )
}
