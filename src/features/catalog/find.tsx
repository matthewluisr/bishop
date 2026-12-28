import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Lock, Search } from 'lucide-react'
import { Link } from 'react-router'
import { config } from '../../config'
import { full, fullNeeds, pathOf, services, type Place, type Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { wish } from '../../lib/asked'
import { rank } from '../../lib/match'
import { useMe } from '../../session'
import { ChessBishop } from '../../ui'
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
  const row = 'flex w-full items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-left leading-snug hover:bg-tint focus-visible:bg-tint'
  return (
    <div ref={box} className="relative mt-8" onKeyDown={keys}>
      <form role="search" onSubmit={e => { e.preventDefault(); if (q.trim()) { setOpen(true); (box.current?.querySelector<HTMLElement>('[data-found]'))?.click() } }}>
        <label data-ask="search" data-place="search" className="on-paper inset-field flex h-[3.7rem] items-center gap-3.5 rounded-xl border border-edge bg-paper px-5 hover:border-strong has-focus-visible:border-(--focus) has-focus-visible:ring-3 has-focus-visible:ring-(--glow)"><Search size={20} strokeWidth={2.2} aria-hidden="true" />
          <input ref={field} type="search" autoComplete="off" value={q} onChange={e => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} placeholder={t('findService')} aria-label={t('search')} aria-controls={id} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-quiet" /></label>
      </form>
      <p role="status" className="sr-only">{show && t('foundCount', { n: found.length })}</p>
      <div id={id} hidden={!show} className="on-paper raised lifted fade absolute inset-x-0 top-full z-10 mt-2 rounded-3xl p-2">
        {shown.map((s, i) => { const a = access(s), place = i ? undefined : 'found', text = <><ServiceIcon id={s.id} className={`size-6 ${a.open ? '' : 'opacity-60'}`} /><span className="min-w-0 flex-1"><b className="block font-semibold">{tx(s.name)}</b><span className="text-sm text-quiet">{tx(s.description)}</span></span></>
          return a.open ? <Link key={s.id} data-found data-place={place} to={pathOf(s)} className={row}>{text}</Link> : <button key={s.id} data-found data-place={place} type="button" aria-disabled={!a.can} onClick={() => a.can && onAsk(s as Service)} className={row}>{text}<span className="flex shrink-0 items-center gap-1.5 text-sm text-quiet"><Lock size={14} aria-hidden="true" />{t(a.pending ? 'requested' : a.can ? 'requestAccess' : 'noAccess')}</span></button> })}
        {!shown.length && <div className="px-3.5 py-3"><p>{t('noResults', { q: q.trim() })} <span className="text-quiet">{t('findTip')}</span></p>{canAsk && <button type="button" data-found onClick={() => { setOpen(false); wish('question', q.trim()) }} className="textlink mt-2 flex h-10 items-center gap-2"><ChessBishop className="h-5" />{t('as_offer', { name: config.productName })}</button>}</div>}
      </div>
    </div>
  )
}
