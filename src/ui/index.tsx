import { createContext, useCallback, useContext, useEffect, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Check as Tick, Eye, Minus, TriangleAlert, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { glide, useModal } from '../lib/motion'
export * from './Brand'

type Variant = 'primary' | 'outline' | 'light' | 'quiet' | 'danger'
const variants: Record<Variant, string> = {
  primary: 'bg-strong text-ground hover:bg-strong-soft', outline: 'border-[1.5px] border-current text-strong hover:bg-strong/10',
  light: 'bg-paper text-strong ring-[1.5px] ring-strong ring-inset hover:bg-tint', quiet: 'underline decoration-1 underline-offset-4 hover:decoration-2 px-1!', danger: 'bg-brick text-white hover:brightness-88',
}
export const buttonClass = (variant: Variant = 'primary', big = false) =>
  `inline-flex items-center justify-center gap-2 rounded-2xl font-semibold leading-tight transition enabled:active:scale-97 disabled:opacity-45 ${big ? 'min-h-14 px-7 py-2 text-lg' : 'min-h-11 px-4.5 py-2 text-base'} ${variants[variant]}`
export const Button = ({ variant, big, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; big?: boolean; ref?: Ref<HTMLButtonElement> }) =>
  <button type="button" {...p} className={`${buttonClass(variant, big)} ${className}`} />

const control = 'on-paper w-full rounded-2xl border-[1.5px] border-strong bg-paper px-4 text-base text-ink outline-none placeholder:text-quiet focus:ring-3 focus:ring-yes/45 aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger'
interface FieldProps { label: string; hint?: string; error?: string; hideLabel?: boolean }
function Field({ id, label, hint, error, hideLabel, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block font-semibold'}>{label}</label>
      {children}
      {(error || hint) && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'font-semibold text-danger' : 'text-quiet'}`}>{error || hint}</p>}
    </div>
  )
}
const aria = (id: string, p: FieldProps) => ({ id, 'aria-invalid': p.error ? true : undefined, 'aria-describedby': p.error || p.hint ? `${id}-note` : undefined })
export function TextField({ label, hint, error, hideLabel, ...p }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  // The browser writes a date its own way, so it's repeated underneath in ours.
  const id = useId(), { t, date } = useI18n(), f = { label, hint: hint ?? (p.type === 'date' && /^\d{4}-\d\d-\d\d$/.test(String(p.value)) ? t('dateRead', { date: date(String(p.value)) }) : undefined), error, hideLabel }
  return <Field id={id} {...f}><input {...p} {...aria(id, f)} className={`h-12 ${control} ${p.type === 'date' ? 'pr-2! pl-3!' : ''}`} /></Field>
}
export function TextArea({ label, hint, error, hideLabel, className = '', ...p }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  const id = useId(), f = { label, hint, error, hideLabel }
  return <Field id={id} {...f}><textarea {...p} {...aria(id, f)} className={`py-3 ${control} ${className}`} /></Field>
}
export function SelectField({ label, hint, error, hideLabel, options, ...p }: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { options: [string, string][] }) {
  const id = useId(), f = { label, hint, error, hideLabel }
  return <Field id={id} {...f}><select {...p} {...aria(id, f)} className={`h-12 ${control}`}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Field>
}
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
      <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full border-2 px-0.5 transition-colors ${on ? 'border-strong bg-strong' : 'border-quiet'}`}><i className={`size-5 rounded-full transition-transform ${on ? 'translate-x-5 bg-ground' : 'bg-quiet'}`} /></span>
      <span className="flex-1 leading-snug">{children}</span><span className="text-sm text-quiet">{note}</span>
    </label>
  )
}

export function Segmented<T extends string>({ label, value, onChange, options, moving }: { label: string; value: T; onChange: (v: T) => void; options: [T, string][]; /** The highlight slides across. Only for the one at the top of a page. */ moving?: boolean }) {
  return (
    <div role="group" aria-label={label} className="inline-flex w-fit max-w-full flex-wrap rounded-2xl bg-paper ring-[1.5px] ring-strong ring-inset">
      {options.map(([v, n]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => (moving ? glide(() => onChange(v), { parts: { pill: '[data-pill]' } }) : onChange(v))} data-pill={(moving && v === value) || undefined} className={`min-h-11 rounded-2xl px-4 font-semibold transition-colors ${v === value ? 'bg-strong text-ground' : 'text-strong hover:bg-strong/8'}`}>{n}</button>)}
    </div>
  )
}

export type Tone = 'good' | 'info' | 'warn' | 'alert' | 'bad' | 'plain'
const tones: Partial<Record<Tone, [string, typeof Tick]>> = { good: ['bg-yes text-ground', Tick], alert: ['bg-no text-ground', X], warn: ['bg-marker text-ink ring-1 ring-ink/50', Eye], bad: ['bg-ink text-ground', TriangleAlert], info: ['bg-quiet text-ground', Minus] }
/** The sign for a result. It always stands next to the words. */
export const Sign = ({ tone, className = 'size-[1.4em]' }: { tone: Tone; className?: string }) => { const [color, Icon] = tones[tone] ?? tones.info!; return <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center rounded-full ${color} ${className}`}><Icon className="size-[62%]" strokeWidth={3.4} /></span> }
/** A result or state in a list. `plain` is a label without a judgment. `wrap` is for one with a name in it, which can be too long for one line. */
export const Badge = ({ tone = 'plain', wrap, children }: { tone?: Tone; wrap?: boolean; children: ReactNode }) => tone === 'plain' ? <span className={`inline-block rounded-lg border border-quiet/60 px-2.5 py-1 text-sm leading-tight ${wrap ? '' : 'whitespace-nowrap'}`}>{children}</span>
  : <span className={`inline-flex items-center gap-2 leading-tight font-semibold ${wrap ? '' : 'whitespace-nowrap'}`}><Sign tone={tone} />{children}</span>

export function Working({ className = '' }: { className?: string }) {
  return <div className={`h-3 overflow-hidden rounded-full bg-tint ${className}`}><div className="working h-full w-1/3 rounded-full bg-strong" /></div>
}
export function ScoreBar({ score, marks = [], className = 'h-5' }: { score: number; marks?: number[]; className?: string }) {
  return (
    <div className={`relative rounded-full bg-line ${className}`} aria-hidden="true">
      <div className="wipe h-full rounded-full bg-strong transition-[width] duration-300" style={{ width: `${score * 100}%` }} />
      {marks.map(m => <i key={m} className="pop absolute -inset-y-1.5 w-1 rounded bg-ink ring-2 ring-paper" style={{ left: `${m * 100}%`, animationDelay: '.3s' }} />)}
    </div>
  )
}

export function Notice({ title, children, tone = 'bg-tint', action }: { title: string; children?: ReactNode; tone?: string; action?: ReactNode }) {
  return <div className={`rounded-3xl p-6 sm:p-8 ${tone}`}><h2 className="say text-2xl leading-tight">{title}</h2>{children && <div className="mt-2 max-w-[60ch] text-lg">{children}</div>}{action && <div className="mt-5">{action}</div>}</div>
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
  // A second press of Escape closes a dialog whatever the page says, so it's opened again.
  const closed = () => { if (changed) { ref.current?.showModal(); setAsking(true) } else onClose() }
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={e => { if (e.target === ref.current) { e.preventDefault(); leave() } }} onClose={e => { if (e.target === ref.current) closed() }} onMouseDown={e => { if (e.target === ref.current) leave() }}
      className={`overflow-y-auto bg-paper p-0 ${side ? 'aside mr-0 ml-auto h-dvh max-h-none w-full max-w-xl rounded-l-3xl' : `m-auto rounded-3xl ${full ? 'h-[calc(100dvh-2rem)] max-h-none w-[calc(100%-2rem)] max-w-none' : `max-h-[92dvh] w-[calc(100%-2rem)] ${wide ? 'max-w-5xl' : 'max-w-xl'}`}`}`}>
      <div className={`flex min-h-full flex-col ${asking ? 'asking' : ''} ${full ? 'h-full p-5' : 'p-6 sm:p-9'}`}>
        <div className={`flex items-start justify-between gap-4 ${full ? 'mb-3' : 'mb-6'}`}><h2 id={id} className="min-w-0 pt-1.5 say text-2xl leading-tight break-words">{title}</h2>
          <button type="button" onClick={leave} aria-label={t('close')} className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-tint"><X /></button></div>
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
export function DataTable<T>({ label, columns, rows, rowKey, busy }: { label: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; busy?: boolean }) {
  const { t } = useI18n()
  return (
    <table aria-label={label} aria-busy={busy} className={`w-full border-collapse text-left transition-opacity max-lg:block ${busy ? 'opacity-50' : ''}`}>
      <thead className="max-lg:hidden"><tr>{columns.map(c => <th key={c.head} scope="col" className="border-b-[1.5px] border-strong py-3 pr-6 text-sm font-semibold text-quiet">{c.head || <span className="sr-only">{t('actions')}</span>}</th>)}</tr></thead>
      <tbody className="max-lg:grid max-lg:gap-3">{rows.map(r => (
        <tr key={rowKey(r)} className="max-lg:grid max-lg:gap-1.5 max-lg:rounded-3xl max-lg:bg-tint max-lg:p-5 lg:hover:bg-tint lg:hover:shadow-[-.8rem_0_0_var(--tint),.8rem_0_0_var(--tint)]">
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
  return <ToastCtx value={show}>{children}<div role="status" className="pointer-events-none fixed inset-x-4 bottom-5 z-40 flex justify-center">{msg && <p key={msg.text} className="rise rounded-3xl bg-ink px-6 py-3.5 font-semibold text-ground shadow-xl">{msg.text}</p>}</div></ToastCtx>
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
