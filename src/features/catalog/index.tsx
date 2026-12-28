import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, Lock } from 'lucide-react'
import { Link } from 'react-router'
import { api, type Outcome, type RecentCheck } from '../../api'
import { PairArt } from '../../art/pairs'
import { config } from '../../config'
import { categories, openToAll, serviceById, services, type Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { calm, glideTo, useArrival } from '../../lib/motion'
import { useMe, useSession } from '../../session'
import { useLinks, useTitle, useWaiting } from '../../Shell'
import { Badge, Half, Notice, type Tone } from '../../ui'
import { StatusMark } from '../status'
import { FindBox, useAccess } from './find'
import { RequestAccess } from './RequestAccess'

export const levels = Array.from({ length: 56 }, (_, i) => Math.max(0.06, Math.abs(Math.sin(i * 0.47) * Math.sin(i * 0.13 + 0.5)) * (0.65 + 0.35 * Math.sin(i * 2.1))))
export const Wave = ({ levels: list = levels, className, played = 1 }: { levels?: number[]; className?: string; played?: number }) => (
  <svg viewBox={`0 0 ${list.length * 6} 120`} preserveAspectRatio="none" className={className} aria-hidden="true" fill="currentColor">{list.map((h, i) => <rect key={i} x={i * 6} y={60 - h * 58} width="3.4" height={h * 116} rx="1.7" opacity={i / list.length < played ? 1 : 0.35} />)}</svg>
)

const between = (lo: number, v: number, hi: number) => Math.max(lo, Math.min(hi, v))
const tone: Partial<Record<Outcome, Tone>> = { partial: 'info', rejected: 'info', failed: 'bad' }
const lined = 'group-hover:underline group-hover:underline-offset-4 group-hover:decoration-[1.5px]'
const spot = 'group -mx-3.5 -my-3 block w-[calc(100%+1.75rem)] rounded-3xl px-3.5 py-3 text-left leading-snug'

function Row({ s, onAsk }: { s: Service; onAsk: (s: Service) => void }) {
  const { t, tx, date } = useI18n(), { open, pending, can, until } = useAccess()(s)
  const text = <><b data-service={s.id} className={`block w-fit text-xl leading-snug font-semibold ${open || can ? lined : ''}`}>{tx(s.name)}</b><span className="mt-0.5 block text-pretty text-quiet">{tx(s.description)}</span></>, note = 'mt-1.5 flex w-fit items-center gap-1.5 text-sm font-semibold'
  if (open) return <li><Link to={`/s/${s.id}`} className={`${spot} hover:bg-tint`}>{text}{until && <span className={note}>{t('until', { date: date(until) })}</span>}<StatusMark id={s.id} /></Link></li>
  return <li><button type="button" disabled={!can} onClick={() => onAsk(s)} className={`${spot} enabled:hover:bg-tint`}>{text}<span className={`${note} ${can ? 'text-strong' : 'text-quiet'}`}><Lock size={15} strokeWidth={2.4} aria-hidden="true" />{t(pending ? 'requested' : can ? 'requestAccess' : 'noAccess')}</span></button></li>
}

/** What stands in the right-hand face: people waiting for this person, and where they left off. */
function News({ last }: { last?: RecentCheck }) {
  const { t, tx, time } = useI18n(), me = useMe(), waiting = useWaiting(), asked = me.requests.filter(r => r.status === 'pending').map(r => tx(serviceById(r.serviceId)!.name)), total = services.filter(s => me.available.includes(s.id)).length
  const names = [...new Set(waiting.map(q => q.userName))]
  const line = (label: string, main: string, more?: string, to?: string) => { const body = <>{label && <span className="block text-quiet">{label}</span>}<b className="my-0.5 block text-xl leading-snug font-semibold group-hover:underline group-hover:underline-offset-4">{main}</b>{more && <span className="block text-quiet">{more}</span>}</>; return to ? <Link to={to} className="group mt-6 block px-5 leading-snug">{body}</Link> : <div className="mt-6 px-5 leading-snug">{body}</div> }
  return <>
    {names.length > 0 && <Link to="/requests" className="group flex items-center justify-between gap-4 rounded-3xl bg-marker px-5 py-4 leading-snug text-ink"><span className="min-w-0"><b className="block text-lg font-semibold group-hover:underline group-hover:underline-offset-4">{t('peopleWaiting', { n: names.length })}</b><span className="block truncate">{names.slice(0, 2).join(', ')}{names.length > 2 && ` +${names.length - 2}`}</span></span><ArrowRight size={22} className="shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true" /></Link>}
    {last && line(t('yourLast'), tx(serviceById(last.serviceId)!.name), time(last.at), me.services.includes(last.serviceId) ? `/s/${last.serviceId}` : undefined)}
    {asked.length > 0 && line(t(asked.length > 1 ? 'yourRequests' : 'yourRequest', { n: asked.length }), asked.slice(0, 3).join(', ') + (asked.length > 3 ? ` +${asked.length - 3}` : ''), t('waiting'))}
    {!last && !asked.length && line('', t('youCanOpen', { n: me.services.length, total }), me.services.length < total && config.features.accessRequests ? t('askForMore') : undefined)}
  </>
}

/** The rows at the end of the page, which have no picture. */
const Plain = ({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) => <section id={id} className="anchor grid gap-x-[clamp(3rem,6vw,8rem)] gap-y-8 border-t-[1.5px] border-line py-[clamp(3.6rem,8vh,6rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]"><header><h2 tabIndex={-1} className="say mid outline-none">{title}</h2><p className="mt-3 text-lg text-quiet">{lead}</p></header>{children}</section>

export function Catalog() {
  const { t, tx, time } = useI18n(), me = useMe(), { refresh } = useSession(), links = useLinks().filter(l => l.to !== '/')
  const [asking, setAsking] = useState<Service | null>(null), ask = useCallback((s: Service) => setAsking(s), []), [recent, setRecent] = useState<RecentCheck[]>([]), [now, setNow] = useState('')
  const arriving = useArrival(), root = useRef<HTMLDivElement>(null)
  useTitle(t('startPage'))
  // Nobody has to wait for the opening: a click or a key shows everything at once.
  useEffect(() => {
    if (!arriving) return
    const skip = () => root.current?.querySelector('.open')?.getAnimations({ subtree: true }).forEach(a => a.finish())
    addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true })
    return () => { removeEventListener('pointerdown', skip); removeEventListener('keydown', skip) }
  }, [arriving])
  // Pick up access that was approved while the person was elsewhere, and their latest checks. Without them, the page simply leaves that part out.
  useEffect(() => { refresh(); api.recentChecks().then(setRecent, () => {}) }, [refresh])
  const shown = services.filter(s => me.available.includes(s.id)), groups = categories.map(c => ({ ...c, items: shown.filter(s => s.category === c.id) })).filter(g => g.items.length)
  const stops: [string, string][] = [...groups.map(g => [`g-${g.id}`, tx(g.name)] as [string, string]), ...(recent.length ? [['g-recent', t('recent')] as [string, string]] : []), ...(links.length > 1 ? [['g-manage', t('manage')] as [string, string]] : [])]
  useEffect(() => {
    const el = root.current!, hero = el.querySelector<HTMLElement>('.open')!
    let frame = 0
    const move = () => {
      frame = 0
      const still = calm(), line = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--barh')) + 60 + innerHeight * 0.18, parts = [...el.querySelectorAll<HTMLElement>('.anchor')]
      hero.style.setProperty('--p', still ? '0' : between(0, scrollY / hero.offsetHeight, 1).toFixed(4))
      // Each pair closes up as it comes into view, the way the two faces did at the start.
      for (const m of el.querySelectorAll<HTMLElement>('.meeting')) { const r = m.getBoundingClientRect(); m.style.setProperty('--away', still ? '0' : between(0, (r.top + r.height / 2 - innerHeight * 0.62) / (innerHeight * 0.38), 1).toFixed(3)) }
      const end = scrollY >= document.documentElement.scrollHeight - innerHeight - 2
      setNow(heading.current || ((end && scrollY > 0 ? parts.at(-1) : parts.filter(p => p.getBoundingClientRect().top <= line).at(-1))?.id ?? ''))
    }
    const later = () => { frame ||= requestAnimationFrame(move) }
    move(); addEventListener('scroll', later, { passive: true }); addEventListener('resize', later)
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', later); removeEventListener('resize', later) }
  }, [stops.length])
  // The one that was picked is marked at once, not whatever goes by on the way.
  const heading = useRef(''), jump = (id: string) => { const el = document.getElementById(id)!; heading.current = id; setNow(id); glideTo(el, () => { heading.current = '' }); el.querySelector('h2')?.focus({ preventScroll: true }) }
  return (
    <div ref={root}>
      <section className={`open ${arriving ? 'arrive' : ''}`}>
        <Half side="l"><div className="face-in"><h1 className="say big">{t('ask')}</h1><FindBox onAsk={ask} /></div></Half>
        <Half side="r"><div className="face-in"><News last={recent[0]} /></div></Half>
        <div aria-hidden="true" className="slit" />
        <button type="button" onClick={() => jump(stops[0][0])} className="down on-light flex min-h-11 items-center gap-2 rounded-xl px-4 text-lg font-semibold whitespace-nowrap hover:underline hover:underline-offset-4">{t('allCount', { n: shown.length })}<ArrowDown size={20} strokeWidth={2.4} aria-hidden="true" /></button>
      </section>
      <nav aria-label={t('jumpTo')} className="sticky top-(--barh) z-10 h-(--jumph) border-b border-line bg-paper"><ul className="wrap flex h-full items-center gap-1 overflow-x-auto">{stops.map(([id, name], i) => <li key={id} className={i ? '' : '-ml-3.5'}><button type="button" aria-current={now === id || undefined} onClick={() => jump(id)} className={`min-h-11 rounded-xl px-3.5 font-semibold whitespace-nowrap -outline-offset-3 ${now === id ? 'bg-strong text-ground' : 'hover:bg-tint'}`}>{name}</button></li>)}</ul></nav>
      <div className="wrap pt-[clamp(1.5rem,5vh,4rem)] pb-28">
        {me.services.every(s => openToAll.includes(s)) && <div className="pt-10"><Notice title={t('emptyCatalog')}>{config.features.accessRequests ? t('emptyCatalogBody') : t('emptyCatalogAsk')}</Notice></div>}
        {groups.map(g => <section key={g.id} id={`g-${g.id}`} className="room anchor"><PairArt kind={g.id} /><div><header><h2 tabIndex={-1} className="say mid outline-none">{tx(g.name)}</h2><p className="mt-3 max-w-[34em] text-lg text-pretty text-quiet">{tx(g.about)}</p></header><ul className="roomy mt-9">{g.items.map(s => <Row key={s.id} s={s} onAsk={ask} />)}</ul></div></section>)}
        {recent.length > 0 && <Plain id="g-recent" title={t('recent')} lead={t('recentLead')}><ul>{recent.map((r, i) => { const s = serviceById(r.serviceId)!, usable = me.services.includes(s.id), body = <><b className={`text-lg font-semibold ${usable ? lined : ''}`}>{tx(s.name)}{r.action !== 'run' && <span className="font-normal text-quiet"> ({t(`act_${r.action}`, { n: r.subject ?? '' })})</span>}</b><span>{tone[r.outcome] ? <Badge tone={tone[r.outcome]}>{t(`o_${r.outcome}` as Key)}</Badge> : t(`o_${r.outcome}` as Key)}</span><time dateTime={r.at} className="text-right text-quiet">{time(r.at)}</time></>, row = 'group grid min-h-16 grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] items-center gap-x-6'
          return <li key={r.id} className={i ? 'border-t border-line' : ''}>{usable ? <Link to={`/s/${s.id}`} className={row}>{body}</Link> : <div className={row}>{body}</div>}</li> })}</ul></Plain>}
        {links.length > 1 && <Plain id="g-manage" title={t('manage')} lead={t('manageLead')}><ul className="roomy">{links.map(l => <li key={l.to}><Link to={l.to} className={`${spot} hover:bg-tint`}><b className={`block w-fit text-xl font-semibold ${lined}`}>{t(l.key)}</b><span className="mt-0.5 block text-quiet">{t(l.lead)}</span></Link></li>)}</ul></Plain>}
      </div>
      {asking && <RequestAccess service={asking} onClose={() => setAsking(null)} />}
    </div>
  )
}
