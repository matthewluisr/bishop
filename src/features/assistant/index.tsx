import { createContext, Fragment, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from 'react'
import { ArrowUp, MousePointer2, Square, SquarePen, X } from 'lucide-react'
import { useLocation } from 'react-router'
import { api } from '../../api'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { useWish } from '../../lib/asked'
import { useMode } from '../../lib/mode'
import { useStill } from '../../lib/still'
import { pieces, type Piece } from '../../lib/written'
import { useMe, useSession } from '../../session'
import { ChessBishop } from '../../ui'
import { AtWork } from '../../ui/AtWork'
import { useHands } from './hands'
import { places, type PlaceId } from './places'
import { Pointer, PointerView } from './Pointer'
import { Say } from './Say'
import { suggestions } from './suggest'
import { useTalk, type Entry } from './talk'

const CHECK = 'bishop-assistant', EVERY = 120_000
/** Looks again whether the assistant can answer. */
export const lookAgain = () => dispatchEvent(new Event(CHECK))
/** Someone just turned it off here, so it goes right away, along with an open conversation. */
export const turnedOff = () => dispatchEvent(new CustomEvent(CHECK, { detail: 'off' }))
/** Whether the assistant can answer now. When the language model isn't there, neither is its button, and the rest of the site doesn't notice. */
export function useAssistant(onOff: () => void) {
  const { ended } = useSession(), [on, setOn] = useState(false), off = useEffectEvent(onOff)
  useEffect(() => {
    if (ended) return
    let live = true
    const ask = (e?: Event) => { if ((e as CustomEvent | undefined)?.detail === 'off') { setOn(false); off() } if (!document.hidden) api.assistantReady(e?.type === CHECK).then(v => live && setOn(v), () => live && setOn(false)) }, timer = setInterval(ask, EVERY)
    ask(); addEventListener(CHECK, ask); document.addEventListener('visibilitychange', ask)
    return () => { live = false; clearInterval(timer); removeEventListener(CHECK, ask); document.removeEventListener('visibilitychange', ask) }
  }, [ended])
  return on
}
/** True while it can answer, for parts of a page that offer to ask it something. */
export const AssistantCtx = createContext(false)
export const useCanAsk = () => useContext(AssistantCtx)
/** Whether its panel is open, for a page that can make room for it. */
export const TalkingCtx = createContext(false)
export const useTalking = () => useContext(TalkingCtx)

/** In the top bar. */
export function AskButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { t, lang } = useI18n(), name = t('as_ask', { name: config.productName }), me = useMe(), ref = useRef<HTMLButtonElement>(null)
  // Where the bar is full, the sign alone is enough. The words go before anything else in the bar is cut short.
  useLayoutEffect(() => {
    const b = ref.current!, row = b.closest<HTMLElement>('.topbar > div')!, who = row.querySelector<HTMLElement>('[data-ask="account"] > span')!
    const look = () => { delete b.dataset.short; if (row.scrollWidth > row.clientWidth || who.clientWidth + 1 < Math.min(parseFloat(getComputedStyle(who).maxWidth), Math.max(...[...who.children].map(c => c.scrollWidth)))) b.dataset.short = '' }, seen = new ResizeObserver(look)
    look(); seen.observe(row); document.fonts?.ready.then(look)
    return () => seen.disconnect()
  }, [lang, me])
  return <button ref={ref} type="button" aria-expanded={open} aria-keyshortcuts="Control+K" aria-label={name} title={`${name} (Ctrl+K)`} onClick={onClick} className={`ask-button flex h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 font-semibold whitespace-nowrap hover:bg-tint data-short:px-0 ${open ? 'bg-tint' : ''}`}><ChessBishop className="h-[1.3rem]" /><span className="in-data-short:hidden">{name}</span></button>
}

const words = (p: Piece): string => (typeof p === 'string' ? p : 'bold' in p ? p.bold.map(words).join('') : p.text)
/** The conversation. It floats over the page, so nothing moves out of the way for it, and it goes along from page to page. */
export function Assistant({ open, ready, onOpen, onAsk }: { open: boolean; /** Without it, the keys don't open the panel either. */ ready: boolean; onOpen: (open: boolean) => void; onAsk: (s: Service) => void }) {
  const { t, tx, lang } = useI18n(), me = useMe(), mode = useMode(), still = useStill(), { pathname } = useLocation(), [pointer] = useState(() => new Pointer()), hands = useHands(pointer, onAsk)
  const talk = useTalk({ hands, pointer, lang, mode, still, onFail: lookAgain }), [q, setQ] = useState(''), field = useRef<HTMLTextAreaElement>(null), log = useRef<HTMLDivElement>(null), box = useRef<HTMLElement>(null), down = useRef(true), was = useRef<HTMLElement | null>(null)
  useSyncExternalStore(pointer.watch, pointer.seen)
  const { entries, busy } = talk, last = entries.at(-1)
  const close = () => { talk.stop(); onOpen(false); if (box.current?.contains(document.activeElement)) (was.current?.isConnected && was.current !== document.body ? was.current : document.querySelector<HTMLElement>('.ask-button'))?.focus({ preventScroll: true }) }
  const ask = (text: string) => { if (!text.trim()) return; down.current = true; setQ(''); talk.send(text) }
  useEffect(() => { if (open) { was.current = document.activeElement as HTMLElement | null; field.current?.focus({ preventScroll: true }) } }, [open])
  useWish('question', text => { onOpen(true); ask(text) })
  useEffect(() => {
    const keys = (e: globalThis.KeyboardEvent) => {
      if ((open || ready) && e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && !document.querySelector('dialog:modal')) { e.preventDefault(); if (!open) onOpen(true); else if (box.current!.contains(document.activeElement)) close(); else field.current?.focus({ preventScroll: true }) }
      // One press at a time: first what it's pointing at or saying, and then the panel.
      else if (e.key === 'Escape' && open && !document.querySelector('dialog:modal')) { if (pointer.step || busy) talk.stop(); else if (box.current!.contains(document.activeElement)) close() }
    }
    addEventListener('keydown', keys); return () => removeEventListener('keydown', keys)
  })
  // New words stay in view, unless someone has scrolled up to read.
  useLayoutEffect(() => { if (down.current && log.current) log.current.scrollTop = log.current.scrollHeight }, [entries, open])
  const [ideas, setIdeas] = useState(() => suggestions(pathname, me))
  useEffect(() => { if (!open || entries.length) return; const id = setTimeout(() => setIdeas(suggestions(pathname, me)), 350); return () => clearTimeout(id) }, [open, pathname, entries.length, me]) // Once the page is there.
  // While it's open, a page that scrolls gets room at its end, so nothing has to stay under the panel.
  useEffect(() => {
    const main = document.getElementById('content')
    if (!open || !main) return
    const look = () => { const now = parseFloat(main.style.paddingBottom) || 0, long = document.documentElement.scrollHeight - now > innerHeight + 1; main.style.paddingBottom = long ? `${box.current!.offsetHeight}px` : '' }, seen = new ResizeObserver(look)
    seen.observe(main); seen.observe(box.current!)
    return () => { seen.disconnect(); main.style.paddingBottom = '' }
  }, [open])
  const typed = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(q) } }
  const spoken = useMemo(() => (last && !last.busy ? last.parts.map(p => (p.kind === 'text' ? pieces(p.text).map(words).join('') : p.kind === 'act' ? p.text : p.kind === 'point' ? p.steps.map(s => s.note).join(' ') : p.kind === 'failed' ? t('as_failed') : '')).join(' ') : ''), [last, t])
  const act = 'ml-2 textlink text-ink', small = 'flex size-10 items-center justify-center rounded-xl hover:bg-tint'
  const again = (place: PlaceId) => pointer.again([{ place, note: tx(places[place][1]) }])
  const said = (e: Entry) => e.parts.map((p, i) => {
    if (p.kind === 'text') return p.text.trim() ? <Say key={i} text={p.text} onPage={id => { talk.stop(); hands.open(id) }} onPlace={again} /> : null
    if (p.kind === 'failed') return <div key={i} className="rounded-2xl bg-alarm px-4 py-3"><p className="font-semibold">{t('as_failed')}</p><p>{t('as_failed_body')} <button type="button" onClick={talk.retry} className="textlink">{t('retry')}</button></p></div>
    if (p.kind === 'held') return <p key={i} className="text-quiet">{t('as_held')}<button type="button" onClick={() => talk.goOn(e.id)} className={act}>{t('as_goOn')}</button></p>
    if (p.kind === 'gone' || p.kind === 'stopped') return <p key={i} className="text-quiet">{t(p.kind === 'gone' ? 'as_gone' : 'as_stopped')}</p>
    if (p.kind === 'point') return <p key={i} className="flex gap-2 text-wrap text-quiet"><MousePointer2 size={16} strokeWidth={2.2} aria-hidden="true" className="mt-[.24em] shrink-0" /><span>{t('as_showed')} {p.steps.map((s, n) => <Fragment key={s.place}>{n > 0 && ' '}<span className="whitespace-nowrap"><button type="button" onClick={() => pointer.again(p.steps, n)} className="textlink text-ink">{tx(places[s.place][0])}</button>{n < p.steps.length - 1 && ','}</span></Fragment>)}</span></p>
    return <p key={i} className="flex gap-2 text-quiet"><MousePointer2 size={16} strokeWidth={2.2} aria-hidden="true" className="mt-[.24em] shrink-0" /><span>{p.undone ? t('as_undone') : p.text}{p.undo && <button type="button" onClick={() => talk.undo(e.id, p.id)} className={act}>{t('undo')}</button>}{p.from !== undefined && p.at === pathname && e === last && !busy && <button type="button" onClick={() => { pointer.clear(); hands.open(p.from!) }} className={act}>{t('as_goBack')}</button>}</span></p>
  })
  return (
    <>
      <PointerView pointer={pointer} onDone={() => { const el = pointer.step && document.querySelector<HTMLElement>(`[data-ask="${pointer.step.place}"]`); pointer.clear(); (el?.matches('button, select, input, textarea, a[href]') ? el : el?.querySelector<HTMLElement>('input:not([type="file"]), button, select, textarea, a[href], input'))?.focus({ preventScroll: true }) }} />
      <section ref={box} role="dialog" aria-label={t('as_ask', { name: config.productName })} data-open={open || undefined} data-side={pointer.side} inert={!open} className="talk on-paper raised lifted">
        <div className="flex items-center gap-1 pt-3 pr-3 pl-5"><span data-hand="" className="mr-auto flex items-center gap-2.5 text-lg font-semibold"><ChessBishop className="h-6" />{config.productName}</span>
          {entries.length > 0 && <button type="button" onClick={() => { talk.clear(); field.current?.focus() }} aria-label={t('as_new')} title={t('as_new')} className={small}><SquarePen size={18} aria-hidden="true" /></button>}
          <button type="button" onClick={close} aria-label={t('close')} title={t('close')} className={small}><X size={20} aria-hidden="true" /></button></div>
        <div ref={log} role="log" aria-live="off" aria-label={t('as_talk')} tabIndex={entries.length ? 0 : -1} onScroll={e => { const el = e.currentTarget; down.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40 }} className="talk-log">
          {!entries.length ? <div className="pt-2 pb-1"><h2 className="say text-2xl leading-tight">{t('as_hello')}</h2><p className="mt-2 text-quiet">{t('as_lead')}</p>
            <ul className="mt-5 grid gap-2">{ideas.map(i => <li key={i.en}><button type="button" onClick={() => ask(tx(i))} className="btn btn-paper min-h-11 rounded-xl px-4 py-2 text-left leading-snug">{tx(i)}</button></li>)}</ul></div>
            : entries.map(e => <div key={e.id} className="grid gap-3"><div className="ml-auto max-w-[88%]"><p className="rounded-2xl rounded-br-md bg-strong/8 px-4 py-2.5 wrap-anywhere whitespace-pre-wrap">{e.ask}</p>{e.cut && <p className="mt-1 text-right text-sm text-quiet">{t('as_cut')}</p>}</div>
              {said(e)}{e.busy && (e.parts.at(-1)?.kind !== 'text') && <span className="flex h-7 items-center"><AtWork className="size-5" /><span className="sr-only">{t('as_busy')}</span></span>}</div>)}
        </div>
        <p role="status" className="sr-only">{spoken}</p>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); ask(q) }} className="px-4 pb-3.5">
          <div className="flex items-end gap-1.5 rounded-xl border border-edge inset-field p-1.5 pl-4 has-focus-visible:border-(--focus) has-focus-visible:ring-3 has-focus-visible:ring-(--glow)">
            <textarea ref={field} rows={1} maxLength={1500} value={q} onChange={e => setQ(e.target.value)} onKeyDown={typed} placeholder={t('as_placeholder')} aria-label={t('as_field')} className="talk-field min-w-0 flex-1 resize-none bg-transparent py-1.5 leading-normal outline-none placeholder:text-quiet" />
            {busy ? <button type="button" onClick={talk.stop} aria-label={t('as_stop')} title={t('as_stop')} className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-strong text-ground hover:bg-strong-soft"><Square size={13} fill="currentColor" aria-hidden="true" /></button>
              : <button type="submit" disabled={!q.trim()} aria-label={t('as_send')} title={t('as_send')} className="grid size-9.5 shrink-0 place-items-center rounded-xl bg-strong text-ground enabled:hover:bg-strong-soft disabled:opacity-30"><ArrowUp size={19} strokeWidth={2.4} aria-hidden="true" /></button>}
          </div>
          <p className="mt-2 px-1 text-center text-sm text-balance text-quiet">{t(config.demo ? 'as_demo' : 'as_careful')}</p>
        </form>
      </section>
    </>
  )
}
