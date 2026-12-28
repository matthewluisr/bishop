import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type Ref } from 'react'
import { Link } from 'react-router'
import { config } from '../../config'
import { full, fullNeeds, pathOf, services, type Place, type Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { wish } from '../../lib/asked'
import { rank } from '../../lib/match'
import { useMe } from '../../session'
import { ArrowRight, Bishop, Lock, Search } from '../../ui/icons'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { useCanAsk } from '../assistant'

/** Everything that's on offer to this person: the services that are switched on, and the full check in front as long as one of its steps is. */
export function usePlaces(): Place[] {
  const me = useMe()
  return [...(fullNeeds.some(id => me.available.includes(id)) ? [full] : []), ...services.filter(s => me.available.includes(s.id))]
}

/** Services that fit what someone typed, out of the ones that are switched on. */
export function useFind() {
  const { lang } = useI18n(), all = usePlaces()
  return (q: string) => rank(q, all, lang).map(x => x.s)
}

/** What this person may do with a service. The full check is always open: it says for each step whether they can use it. */
export function useAccess() {
  const me = useMe()
  return (s: Place) => {
    if (s.id === 'full-check') return { open: true, pending: false, can: false, until: undefined }
    const open = me.services.includes(s.id), pending = !open && me.requests.some(r => r.serviceId === s.id && r.status === 'pending')
    return { open, pending, can: !open && !pending && config.features.accessRequests, until: me.extraServices.find(x => x.serviceId === s.id)?.expiresOn }
  }
}

/** A white box to type in, on the wall, and a square one beside it that goes to the best match. */
export function SearchBox({ value, onType, onGo, big, className = '', ...p }: { value: string; onType: (q: string) => void; onGo: () => void; big?: boolean; className?: string; ref?: Ref<HTMLInputElement> } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'className'>) {
  const { t } = useI18n()
  return (
    <form role="search" data-ask={big ? 'search' : undefined} data-place={big ? 'search' : undefined} onSubmit={e => { e.preventDefault(); onGo() }} className={`flex gap-0.5 ${big ? 'h-[3.9rem]' : 'h-12'} ${className}`}>
      <div className="relative z-1 flex min-w-0 flex-1 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)"><label className="on-light flex min-w-0 flex-1 items-center gap-3.5 bg-paper px-[1.1rem]"><Search />
        <input {...p} type="search" autoComplete="off" value={value} onChange={e => onType(e.target.value)} placeholder={t('findService')} aria-label={t('search')} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-quiet" /></label></div>
      <button type="submit" aria-label={t('openBest')} title={t('openBest')} className="btn btn-primary aspect-square h-full p-0!"><ArrowRight /></button>
    </form>
  )
}

/** The search on the start page. Its answers drop down below it, and the arrow keys move through them. */
export function FindBox({ onAsk }: { onAsk: (s: Service) => void }) {
  const { t, tx } = useI18n(), find = useFind(), access = useAccess(), canAsk = useCanAsk(), id = useId(), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), found = find(q), shown = found.slice(0, 5), show = open && !!q.trim()
  useEffect(() => { const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node) && !(e.target as Element).closest?.('.tour')) setOpen(false) }; addEventListener('pointerdown', away); return () => removeEventListener('pointerdown', away) }, [])
  // Someone who just starts typing means the search.
  useEffect(() => {
    const typed = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ' || document.querySelector('dialog[open]') || (document.activeElement as HTMLElement | null)?.closest('input, textarea, select, button, a, summary')) return
      if (e.key === '/') e.preventDefault()
      field.current?.focus()
    }
    addEventListener('keydown', typed); return () => removeEventListener('keydown', typed)
  }, [])
  const keys = (e: KeyboardEvent) => {
    const items = [...box.current!.querySelectorAll<HTMLElement>('[data-found]')], at = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { setOpen(false); field.current?.focus() }
    else if (e.key === 'ArrowDown' && show) { e.preventDefault(); items[Math.min(items.length - 1, at + 1)]?.focus() }
    else if (e.key === 'ArrowUp' && show) { e.preventDefault(); (at > 0 ? items[at - 1] : field.current)?.focus() }
  }
  const go = () => { if (!q.trim()) { field.current?.focus(); return } setOpen(true); box.current?.querySelector<HTMLElement>('[data-found]')?.click() }
  const row = 'flex w-full items-center gap-4 px-4 py-2.5 text-left leading-snug hover:bg-tint focus-visible:bg-tint focus-visible:-outline-offset-3'
  return (
    <div ref={box} className="relative mt-[1.9rem]" onKeyDown={keys}>
      <SearchBox big ref={field} value={q} onType={v => { setQ(v); setOpen(true) }} onGo={go} onFocus={() => setOpen(true)} aria-controls={id} />
      <p role="status" className="sr-only">{show && t('foundCount', { n: found.length })}</p>
      <div id={id} hidden={!show} className="on-light lifted fade absolute inset-x-0 top-full z-10 mt-2 bg-paper">
        {shown.map((s, i) => { const a = access(s), place = i ? undefined : 'found', text = <><ServiceIcon id={s.id} className={a.open ? '' : 'opacity-60'} /><span className="min-w-0 flex-1"><b className="block font-semibold">{tx(s.name)}</b><span className="block text-sm text-balance text-quiet">{tx(s.description)}</span></span></>
          return a.open ? <Link key={s.id} data-found data-place={place} to={pathOf(s)} className={row}>{text}</Link> : <button key={s.id} data-found data-place={place} type="button" aria-disabled={!a.can} onClick={() => a.can && onAsk(s as Service)} className={row}>{text}<span className="flex shrink-0 items-center gap-1.5 text-sm text-quiet"><Lock />{t(a.pending ? 'requested' : a.can ? 'requestAccess' : 'noAccess')}</span></button> })}
        {!shown.length && <div className="px-4 py-3.5"><p>{t('noResults', { q: q.trim() })} <span className="text-quiet">{t('findTip')}</span></p>{canAsk && <button type="button" data-found onClick={() => { setOpen(false); wish('question', q.trim()) }} className="textlink mt-2 flex h-10 items-center gap-2"><Bishop />{t('as_offer', { name: config.productName })}</button>}</div>}
      </div>
    </div>
  )
}
