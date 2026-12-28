import { createContext, useCallback, useContext, useEffect, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { useI18n } from '../i18n'
import { glide, useModal } from '../lib/motion'
import { useWork } from '../lib/work'
import { Alert, Check as Tick, Eye, Minus, X, type Icon } from './icons'
export * from './Brand'
export * from './Faces'
export * from './fields'
export * from './Follow'
export * from './Quiet'

type Variant = 'primary' | 'outline' | 'light' | 'quiet' | 'danger'
/** What a button looks like is in `index.css`, under `.btn`. A link or a file picker can look like one too. */
export const buttonClass = (variant: Variant = 'primary', big = false) => `btn btn-${variant} ${variant === 'quiet' ? 'textlink' : ''} ${big ? 'large' : ''}`
/** The square box at the end of a button, with a sign in it. */
export const Cap = ({ of: Sign }: { of: Icon }) => <span className="cap"><Sign /></span>
export const Button = ({ variant, big, cap, className = '', children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; big?: boolean; cap?: Icon; ref?: Ref<HTMLButtonElement> }) =>
  <button type="button" {...p} className={`${buttonClass(variant, big)} ${className}`}>{children}{cap && <Cap of={cap} />}</button>

export function Check({ children, note, className = '', ...p }: InputHTMLAttributes<HTMLInputElement> & { note?: string }) {
  return (
    <label className={`flex min-h-11 items-center gap-3 py-1.5 ${p.disabled ? 'text-quiet' : 'cursor-pointer'} ${className}`}>
      <input type="checkbox" {...p} className="tick" /><span className="flex-1 leading-snug">{children}</span>{note && <span className="text-sm text-quiet">{note}</span>}
    </label>
  )
}

/** On or off, for something that changes at once. */
export function Switch({ children, on, note, disabled, onChange }: { children: ReactNode; on: boolean; note: string; disabled?: boolean; onChange: () => void }) {
  return (
    <label className={`flex min-h-12 items-center gap-3 py-1.5 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus) ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={onChange} className="sr-only" />
      <span aria-hidden="true" className={`flex h-7 w-[3.25rem] shrink-0 border-2 p-[3px] ${on ? 'justify-end border-strong bg-strong' : 'border-edge'}`}><i key={String(on)} className={`fade w-[45%] ${on ? 'bg-ground' : 'bg-edge'}`} /></span>
      <span className="flex-1 leading-snug">{children}</span><span className="text-sm text-quiet">{note}</span>
    </label>
  )
}

export function Segmented<T extends string>({ label, value, onChange, options, moving, ask }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][]; /** Only for the one at the top of a page, where the page below it changes. `moving` may ask first. */ moving?: (go: () => void) => void; /** What the assistant calls it. */ ask?: string }) {
  const pick = (v: T) => (moving && v !== value ? moving(() => glide(() => onChange(v), { keep: '.band' })) : onChange(v))
  return <div role="group" aria-label={label} data-ask={ask} className="strip">{options.map(([v, n]) => <button key={v} type="button" data-option={v} aria-pressed={v === value} onClick={() => pick(v)}>{n}</button>)}</div>
}

export type Tone = 'good' | 'info' | 'warn' | 'alert' | 'bad' | 'plain'
const tones: Partial<Record<Tone, [string, Icon]>> = { good: ['bg-yes text-ground', Tick], alert: ['bg-no text-ground', X], warn: ['bg-marker text-[#141414]', Eye], bad: ['bg-ink text-paper', Alert], info: ['bg-quiet text-paper', Minus] }
/** The sign for a result. It always stands next to the words. It's 24 pixels wide, or 48 with `large`. */
export const Sign = ({ tone, large, className = '' }: { tone: Tone; large?: boolean; className?: string }) => { const [color, Icon] = tones[tone] ?? tones.info!, n = large ? 48 : 24; return <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center ${color} ${className}`} style={{ width: n, height: n }}><Icon size={n} /></span> }
/** Something to read, not to press: it has no outline, and nothing turns over. */
export const Tag = ({ className = '', children }: { className?: string; children: ReactNode }) => <span className={`inline-block bg-strong/9 px-2.5 py-1 text-sm leading-tight ${className}`}>{children}</span>
/** A result or state in a list. `plain` is a label without a judgment. `wrap` is for one with a name in it, which can be too long for one line. */
export const Badge = ({ tone = 'plain', wrap, children }: { tone?: Tone; wrap?: boolean; children: ReactNode }) => tone === 'plain' ? <Tag className={wrap ? '' : 'whitespace-nowrap'}>{children}</Tag>
  : <span className={`inline-flex items-center gap-2 leading-tight font-semibold ${wrap ? '' : 'whitespace-nowrap'}`}><Sign tone={tone} />{children}</span>

/** Something is loading. A light runs along a row of squares. */
export function Working({ className = '' }: { className?: string }) {
  return <div className={`cells h-3 overflow-hidden bg-line ${className}`}><div className="working h-full w-[calc(var(--cell)*2)] bg-strong" /></div>
}
/** A score from 0 to 1 as a row of squares, and the limits it's judged by. */
export function ScoreBar({ score, marks = [], className = 'h-5' }: { score: number; marks?: number[]; className?: string }) {
  return (
    <div className={`relative ${className}`} aria-hidden="true">
      <div className="cells h-full bg-line [--cell:1rem]"><div className="wipe h-full bg-strong" style={{ width: `${score * 100}%` }} /></div>
      {marks.map(m => <i key={m} className="pop absolute -inset-y-1.5 w-1 -translate-x-1/2 bg-ink ring-2 ring-paper" style={{ left: `${m * 100}%`, animationDelay: '.3s' }} />)}
    </div>
  )
}
/** One line in a list of scores (`dl`), with its bar under it. */
export function Scored({ name, score, marks }: { name: ReactNode; score: number; marks?: number[] }) {
  const { num } = useI18n()
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4"><dt className="break-words">{name}</dt><dd className="num text-base font-semibold">{num(score, 2)}</dd><dd aria-hidden="true" className="col-span-full"><ScoreBar score={score} marks={marks} className="mt-1 h-2.5" /></dd></div>
}

export function Notice({ title, children, tone = 'bg-tint', action }: { title: string; children?: ReactNode; tone?: string; action?: ReactNode }) {
  return <div className={`p-6 sm:p-8 ${tone}`}><h2 className="say text-2xl leading-tight">{title}</h2>{children && <div className="mt-2 max-w-[60ch] text-lg">{children}</div>}{action && <div className="mt-5">{action}</div>}</div>
}

const Leave = createContext(() => {})
/** Cancel for a form that takes a while to fill in. Like closing the window, it asks first if something would be lost. */
export const Cancel = () => { const { t } = useI18n(); return <Button variant="outline" onClick={useContext(Leave)}>{t('cancel')}</Button> }

/**
 * Native dialog: traps focus, closes on Escape or a click beside it. `side` slides in as a panel for longer forms.
 * With `changed`, it asks first, so a stray click never throws away what someone filled in. End a form with a `Bar`, which stays in view.
 */
export function Dialog({ title, onClose, children, side, wide, full, changed }: { title: string; onClose: () => void; children: ReactNode; side?: boolean; wide?: boolean; /** Fills the window. */ full?: boolean; changed?: boolean }) {
  const ref = useModal(), id = useId(), { t } = useI18n(), [asking, setAsking] = useState(false), leave = () => (changed ? setAsking(true) : onClose())
  useWork(!!changed && 'changes')
  // A second press of Escape closes a dialog whatever the page says, so it's opened again.
  const closed = () => { if (changed) { ref.current?.showModal(); setAsking(true) } else onClose() }
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={e => { if (e.target === ref.current) { e.preventDefault(); leave() } }} onClose={e => { if (e.target === ref.current) closed() }} onMouseDown={e => { if (e.target === ref.current) leave() }}
      className={`overflow-y-auto bg-paper p-0 ${side ? 'mr-0 ml-auto h-dvh max-h-none w-full max-w-xl' : `m-auto ${full ? 'h-[calc(100dvh-2rem)] max-h-none w-[calc(100%-2rem)] max-w-none' : `max-h-[92dvh] w-[calc(100%-2rem)] ${wide ? 'max-w-5xl' : 'max-w-xl'}`}`}`}>
      <div className={`flex min-h-full flex-col ${asking ? 'asking' : ''} ${full ? 'h-full p-5 pt-0' : 'px-6 pb-6 sm:px-9 sm:pb-9'}`}>
        <div className={`on-wall sticky top-0 z-10 flex items-stretch justify-between gap-4 bg-wall ${full ? '-mx-5 mb-4 pl-5' : '-mx-6 mb-7 pl-6 sm:-mx-9 sm:pl-9'}`}><h2 id={id} className="min-w-0 py-3.5 say text-2xl leading-tight break-words">{title}</h2>
          <button type="button" onClick={leave} aria-label={t('close')} className="key h-auto! min-h-14 w-14!"><X /></button></div>
        <Leave value={leave}>{children}</Leave>
        {asking && <div role="alert" className="fade sticky bottom-0 z-10 -mx-6 -mb-6 flex flex-wrap items-center gap-3 bg-marker px-6 py-5 sm:-mx-9 sm:-mb-9 sm:px-9"><p className="w-full text-lg font-semibold">{t('unsaved')}</p><Button autoFocus onClick={() => setAsking(false)}>{t('keepEditing')}</Button><Button variant="outline" onClick={onClose}>{t('discard')}</Button></div>}
      </div>
    </dialog>
  )
}
/** The buttons at the end of a long form. They stay at the bottom of the panel, so Save is always in view. */
export const Bar = ({ children }: { children: ReactNode }) => <div className="bar sticky bottom-0 -mx-6 mt-auto -mb-6 flex flex-wrap gap-3 border-t border-line bg-paper px-6 py-4 sm:-mx-9 sm:-mb-9 sm:px-9">{children}</div>
/** One question before something that can't be taken back. */
export function Ask({ title, children, yes, no, onYes, onClose, busy }: { title: string; children: ReactNode; yes: string; no?: string; onYes: () => void; onClose: () => void; busy?: boolean }) {
  const { t } = useI18n()
  return <Dialog title={title} onClose={onClose}><p className="text-lg">{children}</p><div className="mt-7 flex flex-wrap gap-3"><Button variant="danger" disabled={busy} onClick={onYes}>{yes}</Button><Button variant="outline" onClick={onClose}>{no ?? t('cancel')}</Button></div></Dialog>
}

export interface Column<T> { head: string; cell: (row: T) => ReactNode; className?: string }
/** A table on wide screens, a stack of labelled cards on narrow ones. */
export function DataTable<T>({ label, columns, rows, rowKey, busy, ask }: { label: string; ask?: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; busy?: boolean }) {
  const { t } = useI18n()
  return (
    <table aria-label={label} data-ask={ask} aria-busy={busy} className={`w-full border-collapse text-left transition-opacity max-lg:block ${busy ? 'opacity-50' : ''}`}>
      <thead className="max-lg:hidden"><tr>{columns.map(c => <th key={c.head} scope="col" className="border-b border-edge py-3 pr-6 text-sm font-semibold text-quiet">{c.head || <span className="sr-only">{t('actions')}</span>}</th>)}</tr></thead>
      <tbody className="max-lg:grid max-lg:gap-3">{rows.map(r => (
        <tr key={rowKey(r)} className="max-lg:grid max-lg:gap-1.5 max-lg:bg-tint max-lg:p-5 lg:hover:bg-tint lg:hover:shadow-[-.8rem_0_0_var(--tint),.8rem_0_0_var(--tint)]">
          {columns.map((c, i) => (
            <td key={c.head} className={`min-w-0 align-middle max-lg:flex max-lg:gap-3 lg:border-b lg:border-line lg:py-4 lg:pr-6 lg:last:pr-0 ${i ? '' : 'max-lg:text-lg'} ${c.className ?? ''}`}>
              {i > 0 && c.head && <span className="w-24 shrink-0 text-sm text-quiet lg:hidden">{c.head}</span>}<div className="min-w-0 break-words [&_button]:whitespace-nowrap">{c.cell(r)}</div>
            </td>
          ))}
        </tr>
      ))}</tbody>
    </table>
  )
}
export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (n: number) => void }) {
  const { t, num } = useI18n()
  if (total === 0) return null
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="tabular-nums" role="status">{t('range', { from: num((page - 1) * pageSize + 1), to: num(Math.min(total, page * pageSize)), total: num(total) })}</p>
      {total > pageSize && <div className="flex gap-2"><Button variant="outline" disabled={page === 1} onClick={() => onPage(page - 1)}>{t('prev')}</Button><Button variant="outline" disabled={page * pageSize >= total} onClick={() => onPage(page + 1)}>{t('next')}</Button></div>}
    </div>
  )
}

const ToastCtx = createContext<(m: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)
export function Toaster({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string } | null>(null)
  const show = useCallback((text: string) => setMsg({ text }), [])
  useEffect(() => { if (msg) { const id = setTimeout(() => setMsg(null), 6000); return () => clearTimeout(id) } }, [msg])
  return <ToastCtx value={show}>{children}<div role="status" className="toast pointer-events-none fixed inset-x-4 bottom-5 z-40 flex justify-center">{msg && <p key={msg.text} className="rise flex items-stretch bg-ink font-semibold text-paper"><i className="w-3 bg-sky" /><span className="px-5 py-3.5">{msg.text}</span></p>}</div></ToastCtx>
}

/** Loads data, keeps the old rows visible while refreshing, and offers a retry when it fails. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data?: T; error?: unknown; busy: boolean }>({ busy: true })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    set(s => ({ ...s, busy: true, error: undefined }))
    load().then(data => live && set({ data, busy: false }), error => live && set(s => ({ ...s, error, busy: false })))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  return { ...state, reload: useCallback(() => setTick(n => n + 1), []) }
}
export function Loadable({ state, children }: { state: { data?: unknown; error?: unknown; reload: () => void }; children: ReactNode }) {
  const { t } = useI18n()
  if (state.error) return <Notice tone="bg-alarm" title={t('loadFailed')} action={<Button onClick={state.reload}>{t('retry')}</Button>}>{t('loadFailedBody')}</Notice>
  if (state.data === undefined) return <div role="status" aria-label={t('loading')} className="late py-10"><Working className="mx-auto max-w-xs" /></div>
  return children
}

export function saveFile(name: string, url: string) { const a = document.createElement('a'); a.href = url; a.download = name; a.click() }
export function saveCsv(name: string, rows: (string | number)[][]) {
  // A leading apostrophe stops spreadsheets from running a cell that starts like a formula.
  const cell = (v: string | number) => `"${String(v).replace(/^(?=[=+\-@\t\r])/, "'").replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }))
  saveFile(name, url); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
