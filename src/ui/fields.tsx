import { useEffect, useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref, type RefObject, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useI18n } from '../i18n'
import { day } from '../lib/dates'

const control = 'on-paper w-full rounded-2xl border border-edge bg-paper px-4 text-base text-ink transition-[border-color,box-shadow] outline-none placeholder:text-quiet hover:border-strong focus:border-yes focus:ring-3 focus:ring-yes/30 aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger'
interface FieldProps { label: string; hint?: string; error?: string; hideLabel?: boolean }
function Field({ id, label, hint, error, hideLabel, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label id={`${id}-label`} htmlFor={id} className={hideLabel ? 'sr-only' : 'mb-1.5 block font-semibold'}>{label}</label>
      {children}
      {(error || hint) && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'font-semibold text-danger' : 'text-quiet'}`}>{error || hint}</p>}
    </div>
  )
}
const aria = (id: string, p: FieldProps) => ({ id, 'aria-invalid': p.error ? true : undefined, 'aria-describedby': p.error || p.hint ? `${id}-note` : undefined })
export function TextField({ label, hint, error, hideLabel, ...p }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId(), f = { label, hint, error, hideLabel }
  return <Field id={id} {...f}><input {...p} {...aria(id, f)} className={`h-12 ${control}`} /></Field>
}
export function TextArea({ label, hint, error, hideLabel, className = '', ...p }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  const id = useId(), f = { label, hint, error, hideLabel }
  return <Field id={id} {...f}><textarea {...p} {...aria(id, f)} className={`py-3 ${control} ${className}`} /></Field>
}
export function SelectField({ label, hint, error, hideLabel, options, ...p }: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { options: [string, string][] }) {
  const id = useId(), f = { label, hint, error, hideLabel }
  return <Field id={id} {...f}><select {...p} {...aria(id, f)} className={`h-12 ${control}`}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Field>
}

/** Days as YYYY-MM-DD, counted without a time zone. */
const at = (d: string) => new Date(`${d}T00:00:00Z`), plus = (d: string, n: number) => { const x = at(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
/** The same day of another month, or the last one it has. */
const months = (d: string, n: number) => { const first = at(`${d.slice(0, 8)}01`); first.setUTCMonth(first.getUTCMonth() + n); const to = first.toISOString().slice(0, 10), last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate(); return plus(to, Math.min(+d.slice(8), last) - 1) }
/** Monday is 0. */
const weekday = (d: string) => (at(d).getUTCDay() + 6) % 7

interface DateProps { label: string; value: string; onChange: (day: string) => void; min?: string; max?: string; /** What it means to have no date, where that's possible. */ empty?: string }
/** A date, written the way Bishop writes them everywhere. A browser's own field goes by the browser's language, and can show 03/04 for the 4th of March. */
export function DateField({ label, hint, error, value, onChange, ...limits }: DateProps & { hint?: string; error?: string }) {
  const id = useId(), f = { label, hint, error }, { date } = useI18n(), [open, setOpen] = useState(false), button = useRef<HTMLButtonElement>(null)
  return (
    <Field id={id} {...f}>
      <button ref={button} type="button" id={id} aria-labelledby={`${id}-label ${id}`} aria-describedby={aria(id, f)['aria-describedby']} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={`flex h-12 items-center justify-between gap-2 text-left ${control} ${error ? 'border-danger! ring-1 ring-danger' : ''}`}>
        <span className={`truncate ${value ? '' : 'text-quiet'}`}>{value ? date(value) : limits.empty}</span><CalendarDays size={18} className="-mr-1 shrink-0 text-quiet" aria-hidden="true" /></button>
      {open && <Calendar {...limits} label={label} value={value} below={button} onClose={() => setOpen(false)} onChange={d => { onChange(d); setOpen(false) }} />}
    </Field>
  )
}

/** One month to choose a day from. The arrow keys move by a day or a week, Page Up and Page Down by a month, and with Shift by a year. */
function Calendar({ label, value, onChange, min, max, empty, below, onClose }: DateProps & { below: RefObject<HTMLButtonElement | null>; onClose: () => void }) {
  const { t, month, weekdays, full } = useI18n(), ref = useRef<HTMLDialogElement>(null), id = useId(), today = day(), allowed = (d: string) => !(min && d < min) && !(max && d > max), hold = (d: string) => (min && d < min ? min : max && d > max ? max : d)
  const [now, setNow] = useState(() => hold(value || today)), byKey = useRef(false), first = `${now.slice(0, 8)}01`, start = plus(first, -weekday(first)), before = !min || plus(first, -1) >= min, after = !max || months(first, 1) <= max
  const day0 = () => ref.current!.querySelector<HTMLElement>('td [tabindex="0"]')!
  useLayoutEffect(() => {
    const d = ref.current!, field = below.current!
    const place = () => {
      const r = field.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, under = r.bottom + 6 + h <= innerHeight - 8 || r.top < h + 14
      Object.assign(d.style, { left: `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - w - 8))}px`, top: `${Math.max(8, under ? Math.min(r.bottom + 6, innerHeight - h - 8) : r.top - h - 6)}px` })
    }
    d.showModal(); place(); day0().focus({ preventScroll: true })
    addEventListener('scroll', place, { capture: true, passive: true }); addEventListener('resize', place)
    return () => { removeEventListener('scroll', place, { capture: true }); removeEventListener('resize', place); field.focus({ preventScroll: true }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (byKey.current) { byKey.current = false; day0().focus() } }, [now])
  const key = (e: KeyboardEvent) => {
    const by = e.shiftKey ? 12 : 1, to = { ArrowLeft: () => plus(now, -1), ArrowRight: () => plus(now, 1), ArrowUp: () => plus(now, -7), ArrowDown: () => plus(now, 7), Home: () => plus(now, -weekday(now)), End: () => plus(now, 6 - weekday(now)), PageUp: () => months(now, -by), PageDown: () => months(now, by) }[e.key]
    if (to) { e.preventDefault(); byKey.current = true; setNow(hold(to())) }
  }
  const turn = (n: 1 | -1, on: boolean, Icon: typeof ChevronLeft) => <button type="button" aria-disabled={!on} aria-label={t(n < 0 ? 'prevMonth' : 'nextMonth')} onClick={() => on && setNow(hold(months(now, n)))} className="flex size-10 items-center justify-center rounded-full hover:bg-strong/8 aria-disabled:opacity-30 aria-disabled:hover:bg-transparent"><Icon size={20} /></button>
  return (
    <dialog ref={ref} aria-label={label} onClose={e => { e.stopPropagation(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }} className="calendar raised lifted fade m-0 w-fit rounded-3xl p-0">
      <div className="p-4">
        <div className="mb-2 flex items-center justify-between">{turn(-1, before, ChevronLeft)}<p id={id} aria-live="polite" className="text-lg font-semibold">{month(first)}</p>{turn(1, after, ChevronRight)}</div>
        <table role="grid" aria-labelledby={id} onKeyDown={key} className="tabular-nums">
          <thead><tr>{weekdays.map(([short, long]) => <th key={long} scope="col" abbr={long} className="pb-1 text-center text-sm font-normal text-quiet">{short}</th>)}</tr></thead>
          {/* Always six weeks, so the arrows stay under the pointer. */}
          <tbody>{[0, 1, 2, 3, 4, 5].map(w => <tr key={w}>{[0, 1, 2, 3, 4, 5, 6].map(i => { const d = plus(start, w * 7 + i), mine = d.slice(0, 7) === first.slice(0, 7), on = d === value; return (
            <td key={i} role="gridcell" aria-selected={mine && on} className="size-10.5 p-px">{mine && <button type="button" tabIndex={d === now ? 0 : -1} disabled={!allowed(d)} aria-label={full(d)} aria-current={d === today ? 'date' : undefined} onClick={() => onChange(d)}
              className={`size-10 rounded-full disabled:text-quiet disabled:opacity-45 ${on ? 'bg-strong font-semibold text-ground' : `enabled:hover:bg-strong/8 ${d === today ? 'font-semibold ring-1 ring-strong ring-inset' : ''}`}`}>{+d.slice(8)}</button>}</td>) })}</tr>)}</tbody>
        </table>
        {(allowed(today) || empty) && <div className="mt-2 flex items-center justify-between gap-4 border-t border-line px-2 pt-2">{allowed(today) ? <button type="button" onClick={() => onChange(today)} className="textlink h-10">{t('today')}</button> : <span />}{empty && <button type="button" onClick={() => onChange('')} className="textlink h-10">{empty}</button>}</div>}
      </div>
    </dialog>
  )
}
