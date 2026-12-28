import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Link } from 'react-router'
import type { AccessRequest } from '../../api'
import { config } from '../../config'
import { news } from '../../data/tour'
import { full, fullNeeds, pathOf, serviceById, type Place, type ServiceId } from '../../data/services'
import { useI18n } from '../../i18n'
import { useAnswers } from '../../lib/answers'
import { useMe } from '../../session'
import { Button } from '../../ui'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { useSeen, useTour } from '.'
import { Tile } from './Stage'

const service = (id: ServiceId) => `service:${id}`, item = (id: string) => `news:${id}`, MOST = 3
export interface Offered { /** For someone who hasn't checked anything yet. */ first: boolean; items: { place: Place; request?: AccessRequest }[]; /** What to remember once they've seen it. */ keys: string[] }

/**
 * What to offer someone on the start page, if anything: to be shown around, or what's new for them. Each of these is offered once, on whichever computer they use.
 * `checked` is whether they've ever run a check, and undefined as long as that isn't known.
 * It's known before the window shows, so the page can leave out what the window is going to say. Until `settled` it can still change, for example when access has just been approved.
 */
export function useOffer(checked: boolean | undefined, settled: boolean): Offered | null {
  const me = useMe(), { approved } = useAnswers(), [kept, keep] = useState<Offered | null | undefined>(), seen = useSeen()
  const [offer, old] = useMemo((): [Offered | null | undefined, string[]] => {
    if (checked === undefined || !config.features.tour) return [undefined, []]
    const was = new Set(me.seen), all = me.services.map(service), later = news.map(n => item(n.id)), known = me.seen.some(k => k.startsWith('service:'))
    if (!checked && !was.has('tour')) return [{ first: true, items: [], keys: ['tour', ...later, ...all] }, []]
    // The first time, everything someone could open already is nothing new. Only what was approved lately is.
    const lately = approved.filter(q => !was.has(service(q.serviceId))), old = known ? [] : me.services.filter(id => !lately.some(q => q.serviceId === id)).map(service)
    const fresh = me.services.filter(id => !was.has(service(id)) && !old.includes(service(id))), can = (id: Place['id']) => (id === 'full-check' ? fullNeeds.some(x => me.services.includes(x)) : me.services.includes(id))
    const places = [...fresh, ...news.filter(n => !was.has(item(n.id)) && can(n.place)).map(n => n.place)]
    // If the window comes, it also has what they were told before and haven't put away, so the page never says such things in two places.
    const list = [...new Set<Place['id']>([...places, ...approved.map(q => q.serviceId)])]
    return [places.length ? { first: false, items: list.map(id => ({ place: id === 'full-check' ? full : serviceById(id)!, request: approved.find(q => q.serviceId === id) })), keys: [...fresh.map(service), ...later] } : null, old]
  }, [checked, me, approved])
  useEffect(() => { if (!settled || kept !== undefined || offer === undefined) return; keep(offer); if (old.length) seen(old) }, [settled, kept, offer, old, seen])
  return (kept === undefined ? offer : kept) ?? null
}

/** A small window on the start page. It never takes the focus or the page: whoever has no use for it just goes on. */
export function Offer({ offer: { first, items, keys }, onClose }: { offer: Offered; onClose: () => void }) {
  const { t, tx, date } = useI18n(), tour = useTour(), seen = useSeen(), { putAway } = useAnswers(), tile = useRef<HTMLSpanElement>(null), kept = useRef(seen)
  kept.current = seen
  // It counts as seen once it has been there for a moment, also when someone simply goes on.
  useEffect(() => { const id = setTimeout(() => kept.current(keys), 1500); return () => clearTimeout(id) }, [keys])
  const requests = useMemo(() => items.flatMap(i => (i.request ? [i.request] : [])), [items])
  const close = () => { seen(keys); if (requests.length) putAway(...requests); onClose() }
  const show = (id: Parameters<typeof tour>[0]) => { const at = tile.current; tour(id, at); close() }
  const by = (q?: AccessRequest) => q && (q.decidedBy ? (q.expiresOn ? t('approvedByUntil', { name: q.decidedBy, date: date(q.expiresOn).replace(/ /g, '\u00a0') }) : t('approvedBy', { name: q.decidedBy })) : q.expiresOn ? t('until', { date: date(q.expiresOn) }) : '')
  const shown = items.length > MOST ? items.slice(0, MOST - 1) : items, more = items.length - shown.length
  return (
    <aside aria-label={t(first ? 'offer_first' : 'offer_new')} className="offer pop">
      <span ref={tile}><Tile /></span>
      <div className="raised lifted rounded-3xl p-6 text-left">
        <div className="-mt-2 -mr-2.5 flex items-center justify-between gap-4"><h2 className="say text-2xl leading-tight">{t(first ? 'offer_first' : 'offer_new')}</h2><button type="button" onClick={close} aria-label={t('close')} title={t('close')} className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-strong/8"><X size={20} aria-hidden="true" /></button></div>
        {first ? <><p className="mt-1.5 leading-relaxed text-pretty">{t('offer_first_body')}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2"><Button onClick={() => show('welcome')}>{t('tour_show')}</Button><Button variant="quiet" onClick={close}>{t('offer_no')}</Button></div>
          <p className="mt-3 text-sm text-quiet">{t('offer_later')}</p></>
          : <><ul className="mt-2 grid">{shown.map(({ place, request }) => <li key={place.id} className="flex gap-3.5 border-t border-line py-3 text-left first:border-0"><ServiceIcon id={place.id} className="mt-0.5 size-[1.4rem] shrink-0" /><div className="min-w-0 flex-1 leading-snug"><div className="flex items-baseline justify-between gap-3"><Link to={pathOf(place)} onClick={close} className="font-semibold hover:underline hover:underline-offset-4">{tx(place.name)}</Link><button type="button" aria-label={`${t('offer_showMe')}: ${tx(place.name)}`} onClick={() => show(place.id)} className="textlink -my-2 shrink-0 py-2">{t('offer_showMe')}</button></div><span className="mt-0.5 block text-sm text-pretty text-quiet">{by(request) || tx(place.description)}</span></div></li>)}</ul>
            {more > 0 && <p className="border-t border-line pt-3.5 text-sm text-quiet">{t('offer_more', { n: more })}</p>}
            <Button variant="quiet" className="-mb-2" onClick={close}>{t('offer_no')}</Button></>}
      </div>
    </aside>
  )
}
