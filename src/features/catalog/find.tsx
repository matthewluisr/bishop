import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Lock, Search } from 'lucide-react'
import { Link } from 'react-router'
import { config } from '../../config'
import { keywords } from '../../data/keywords'
import { purposes } from '../../data/purposes'
import { categories, services, type Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { useMe } from '../../session'

/** Small words people type in a question, which say nothing about the service. */
const small = new Set('a an and any are as at be can check checking could did do does for from have how i if in is it its me my need of on or please should some something test that the their them there these they this to too want was were what where which with would you your ada adalah agar akan apa apakah atau bagaimana bahwa bisa cara cek dan dapat dari dengan di harus ingin ini itu jika kalau ke mana mau memeriksa mencari menggunakan mengecek periksa pada perlu saya sebuah seorang suatu sudah tes tolong untuk yang'.split(' '))
/** A word with its ending taken off, so "sharper" finds "sharpen" and "fotonya" finds "foto". */
const stem = (w: string) => (w.length < 5 ? w : w.replace(/(nya|ing|ers?|ed|es|s)$/, '')).replace(/e$/, x => (w.length > 5 ? '' : x))
const has = (text: string, w: string) => text.startsWith(w) || text.includes(` ${w}`)
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Services that fit what someone typed, a word or a whole question. The ones that fit most of its words come first, and a word in the name counts most. */
export function useFind() {
  const { tx } = useI18n(), me = useMe(), all = services.filter(s => me.available.includes(s.id))
  return (q: string) => {
    const typed = plain(q).split(' ').filter(Boolean), telling = typed.filter(w => !small.has(w)), words = (telling.length ? telling : typed).map(stem)
    if (!words.length) return []
    const rank = (s: Service) => {
      const p = purposes[s.id], name = plain(`${s.name.en} ${s.name.id}`), near = plain(`${tx(s.description)} ${keywords[s.id]} ${tx(categories.find(c => c.id === s.category)!.name)}`), far = plain([p.why, ...p.when].map(tx).join(' '))
      const each = words.map(w => (has(name, w) ? 0 : has(near, w) ? 1 : has(far, w) ? 3 : -1)), hits = each.filter(n => n >= 0)
      return { s, hits: hits.length, n: hits.reduce<number>((a, b) => a + b, 0) }
    }
    const list = all.map(rank), most = Math.max(...list.map(x => x.hits))
    return most ? list.filter(x => x.hits === most).sort((a, b) => a.n - b.n).map(x => x.s) : []
  }
}

/** What this person may do with a service. */
export function useAccess() {
  const me = useMe()
  return (s: Service) => {
    const open = me.services.includes(s.id), pending = !open && me.requests.some(r => r.serviceId === s.id && r.status === 'pending')
    return { open, pending, can: !open && !pending && config.features.accessRequests, until: me.extraServices.find(x => x.serviceId === s.id)?.expiresOn }
  }
}

/** The search on the start page. Its answers drop down below it, and the arrow keys move through them. */
export function FindBox({ onAsk }: { onAsk: (s: Service) => void }) {
  const { t, tx } = useI18n(), find = useFind(), access = useAccess(), id = useId(), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), found = find(q), shown = found.slice(0, 5), show = open && !!q.trim()
  useEffect(() => { const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }; addEventListener('pointerdown', away); return () => removeEventListener('pointerdown', away) }, [])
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
  const row = 'flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left leading-snug hover:bg-tint focus-visible:bg-tint'
  return (
    <div ref={box} className="relative mt-8 max-w-[36rem]" onKeyDown={keys}>
      <form role="search" onSubmit={e => { e.preventDefault(); if (q.trim()) { setOpen(true); (box.current?.querySelector<HTMLElement>('[data-found]'))?.click() } }}>
        <label className="on-paper flex h-[3.9rem] items-center gap-3.5 rounded-3xl bg-paper px-5 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)"><Search size={21} strokeWidth={2.4} aria-hidden="true" />
          <input ref={field} type="search" autoComplete="off" value={q} onChange={e => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} placeholder={t('findService')} aria-label={t('search')} aria-controls={id} className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-quiet" /></label>
      </form>
      <p role="status" className="sr-only">{show && t('foundCount', { n: found.length })}</p>
      <div id={id} hidden={!show} className="on-paper fade absolute inset-x-0 top-full z-10 mt-2 rounded-3xl bg-paper p-2 shadow-[0_1.2rem_3rem_-1rem_#0007,0_0_0_1px_var(--line)]">
        {shown.map(s => { const a = access(s), text = <span className="min-w-0 flex-1"><b className="block font-semibold">{tx(s.name)}</b><span className="text-sm text-quiet">{tx(s.description)}</span></span>
          return a.open ? <Link key={s.id} data-found to={`/s/${s.id}`} className={row}>{text}</Link> : <button key={s.id} data-found type="button" aria-disabled={!a.can} onClick={() => a.can && onAsk(s)} className={row}>{text}<span className="flex shrink-0 items-center gap-1.5 text-sm text-quiet"><Lock size={14} aria-hidden="true" />{t(a.pending ? 'requested' : a.can ? 'requestAccess' : 'noAccess')}</span></button> })}
        {!shown.length && <p className="px-3.5 py-3">{t('noResults', { q: q.trim() })} <span className="text-quiet">{t('findTip')}</span></p>}
      </div>
    </div>
  )
}
