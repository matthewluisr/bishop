import { useMemo, useState, type PointerEvent, type ReactNode } from 'react'
import { Download, X } from 'lucide-react'
import { useI18n, type Key } from '../../i18n'
import { BINS, binOf, fewest, groupOf, isNear, isWrong, mistakes, NEAR, none, type Scored } from '../../lib/scores'
import { Badge, Button, Check, saveCsv, SelectField } from '../../ui'

/** What the two sides of the threshold are called for each kind of check. `wrong` is above it and shouldn't be. `strict` is the mistake that matters more. `alarm` marks checks where the high side is the bad one, so the colours match the results. */
export interface Words { axis: Key; above: Key; below: Key; wrong: Key; missed: Key; yes: Key; no: Key; strict: 'wrong' | 'missed'; none: Key; which?: Key; alarm?: boolean }
const live: Words = { axis: 'axisLive', above: 'pass', below: 'notPassed', wrong: 'copiesPassed', missed: 'peopleStopped', yes: 'b_real', no: 'part_copy', strict: 'wrong', none: 'noCopiesPassed', which: 'whichLive' }
export const words = {
  pairs: { axis: 'score', above: 'b_match', below: 'belowThreshold', wrong: 'wrongMatches', missed: 'missedMatches', yes: 'samePerson', no: 'differentPeople', strict: 'wrong', none: 'noWrongMatches' },
  live,
  /** For an engine that gives some photos a score for masks only, so the number isn't the chance of a live person. */
  liveMask: { ...live, axis: 'axisLiveMask' },
  edited: { alarm: true, axis: 'axisEdited', above: 'flagged', below: 'notFlagged', wrong: 'originalsFlagged', missed: 'editsMissed', yes: 'b_manipulated', no: 'original', strict: 'missed', none: 'noEditsMissed', which: 'whichEdited' },
} satisfies Record<string, Words>

/** `out:` views follow the engine's own answer. The others follow the threshold. */
export type View = 'all' | 'above' | 'below' | 'near' | 'wrong' | `out:${string}` | { bin: number }
export const inView = (r: Scored | undefined, view: View, threshold: number) =>
  view === 'all' || (!!r && (typeof view === 'object' ? binOf(r.score) === view.bin : view === 'near' ? isNear(r.score, threshold) : view === 'wrong' ? isWrong(r, threshold) : r.score >= threshold === (view === 'above')))

/** The right answers, read from file names, marked by hand, or both. Marks made by hand win. */
export function useAnswers(names: string[], kind: 'pairs' | 'files') {
  const [mode, setMode] = useState<'off' | 'names' | 'hand'>('off'), [yes, setYes] = useState<string[]>([]), [marks, setMarks] = useState<Record<string, boolean | undefined>>({})
  const groups = useMemo(() => { const m = new Map<string, number>(); for (const n of names) m.set(groupOf(n), (m.get(groupOf(n)) ?? 0) + 1); return [...m].filter(([g]) => g).sort((a, b) => a[0].localeCompare(b[0])) }, [names])
  const usable = groups.length > 1 && (kind === 'pairs' ? groups.some(([, n]) => n > 1) : groups.length <= 8)
  const named = (files: string[]) => { const [a, b] = files.map(groupOf); return kind === 'pairs' ? (a && b ? a === b : undefined) : yes.length ? yes.includes(a) : undefined }
  return {
    mode, groups, usable, yes, kind,
    start: (m: 'names' | 'hand') => setMode(m), stop: () => { setMode('off'); setYes([]); setMarks({}) },
    toggle: (g: string) => setYes(y => (y.includes(g) ? y.filter(x => x !== g) : [...y, g])),
    mark: (key: string, v?: boolean) => { setMarks(m => ({ ...m, [key]: v })); setMode(m => (m === 'off' ? 'hand' : m)) },
    of: (key: string, ...files: string[]) => (mode === 'off' ? undefined : key in marks ? marks[key] : mode === 'names' && usable ? named(files) : undefined),
  }
}
type Answers = ReturnType<typeof useAnswers>

/** Puts the menu under its name on small screens, where both answers would be cut short beside it. */
export const answerCell = 'max-lg:flex-col max-lg:gap-1!'
/** The right answer for one row, and whether the threshold gets it wrong. Leave out `threshold` where another column says so. */
export function Answer({ answers, r, name, threshold, w }: { answers: Answers; r: Scored; name: string; threshold?: number; w: Words }) {
  const { t } = useI18n(), v = r.answer
  return <span className="flex flex-wrap items-center gap-2"><span className="w-52 max-lg:w-full"><SelectField hideLabel label={t('answerFor', { name })} value={v === undefined ? '' : v ? 'yes' : 'no'} onChange={e => answers.mark(r.key, e.target.value ? e.target.value === 'yes' : undefined)} options={[['', t('notSet')], ['yes', t(w.yes)], ['no', t(w.no)]]} /></span>{threshold !== undefined && isWrong(r, threshold) && <Badge tone="alert">{t('mistake')}</Badge>}</span>
}
/** Marks a score close enough to the threshold for a person to look at. */
export const Close = () => { const { t } = useI18n(); return <span className="rounded-lg bg-marker px-2 py-0.5 text-sm font-semibold whitespace-nowrap">{t('closeCall')}</span> }
export function ViewField({ view, onChange, w, known, picked }: { view: View; onChange: (v: View) => void; w: Words; known: boolean; /** The answer chosen in the row above, which has buttons of its own. */ picked?: string }) {
  const { t, num } = useI18n(), bin = typeof view === 'object' ? view.bin : -1
  return <SelectField label={t('show')} value={bin >= 0 ? 'bin' : (view as string)} onChange={e => e.target.value !== 'bin' && onChange(e.target.value as View)} options={[
    ['all', t('everything')], ...(picked ? [[view as string, picked] as [string, string]] : []), ['above', t(w.above)], ['below', t(w.below)], ['near', t('nearMark')], ...(known ? [['wrong', t('mistakes')] as [string, string]] : []),
    ...(bin >= 0 ? [['bin', t('scoresBetween', { from: num(bin / BINS, 2), to: num((bin + 1) / BINS, 2) })] as [string, string]] : [])]} />
}

const tops = [2, 4, 6, 8, 10, 14, 20, 30, 40, 60, 80, 100, 140, 200, 300]
const share = (n: number, of: number) => (of ? n / of : 0)
const Swatch = ({ green }: { green: boolean }) => <i aria-hidden="true" className={`inline-block size-3 shrink-0 rounded-sm ${green ? 'bg-yes' : 'bg-no'}`} />

interface Props { file: string; w: Words; rows: Scored[]; threshold: number; onThreshold: (n: number) => void; view: View; onView: (v: View) => void; answers: Answers; note?: string; picker?: ReactNode }
/** Shows how the scores of a set are spread out, and once the right answers are known, what each threshold would get wrong. */
export function Insights({ file, w, rows, threshold, onThreshold, view, onView, answers, note, picker }: Props) {
  const green = (yes: boolean) => yes !== !!w.alarm, bright = (yes: boolean) => (green(yes) ? 'bg-yes' : 'bg-no')
  const { t, num } = useI18n(), [over, setOver] = useState<number | null>(null), [at, setAt] = useState<number | null>(null)
  const bins = useMemo(() => { const b = Array.from({ length: BINS }, () => ({ all: 0, yes: 0, no: 0 })); for (const r of rows) { const x = b[binOf(r.score)]; x.all++; if (r.answer) x.yes++; else if (r.answer === false) x.no++ } return b }, [rows])
  const most = Math.max(...bins.map(b => b.all)), top = tops.find(n => n >= most) ?? most, near = rows.filter(r => isNear(r.score, threshold)).length, above = rows.filter(r => r.score >= threshold).length
  const m = mistakes(rows, threshold), known = m.yes > 0 && m.no > 0, best = useMemo(() => (known ? fewest(rows) : null), [rows, known]), strict = useMemo(() => (known ? none(rows, w.strict) : null), [rows, known, w.strict])
  const curve = useMemo(() => Array.from({ length: 101 }, (_, i) => { const x = mistakes(rows, i / 100); return { wrong: share(x.wrong, x.no), missed: share(x.missed, x.yes) } }), [rows])
  const path = (k: 'wrong' | 'missed') => curve.map((c, i) => `${i ? 'L' : 'M'}${i} ${(1 - c[k]) * 100}`).join(''), percent = (n: number) => `${num(n * 100)}%`
  const move = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 100) / 100 }
  const tip = (x: number) => ({ left: `${x * 100}%`, transform: `translateX(-${Math.round(x * 100)}%)` }), line = <i aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-marker" style={{ left: `${threshold * 100}%` }} />
  const table = Array.from({ length: 19 }, (_, i) => (i + 1) / BINS).map(x => ({ x, ...mistakes(rows, x) }))
  const outcome = (kind: 'wrong' | 'missed') => { const n = m[kind], of = kind === 'wrong' ? m.no : m.yes; return <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5"><dt className="flex items-baseline gap-2.5"><Swatch green={green(kind === 'missed')} />{t(w[kind])}</dt><dd className="shrink-0 tabular-nums"><b className="text-xl">{num(n)}</b> {t('ofTotal', { total: num(of) })}</dd></div> }
  if (!rows.length) return null
  return (
    <section aria-label={t('spread')} className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
      <div className="on-rind min-w-0 rounded-3xl bg-rind p-[clamp(1.25rem,1.7vw,2.2rem)]">
        <h2 className="say text-2xl leading-tight">{t('spread')}</h2>
        <p className="mt-1 max-w-[60ch] text-quiet">{t(known ? 'spreadKnown' : 'spreadBody')}</p>
        {picker && <div className="mt-4">{picker}</div>}
        <div className="mt-4 pr-3.5 pl-12">
          <div className="flex justify-between gap-4 pb-2 font-semibold tabular-nums"><span><span className="max-sm:hidden">← </span>{t(w.below)} {num(rows.length - above)}</span><span className="text-right">{t(w.above)} {num(above)}<span className="max-sm:hidden"> →</span></span></div>
          <div className="relative h-[clamp(8.5rem,19vh,15rem)]" onPointerLeave={() => setOver(null)}>
            <div aria-hidden="true" className="absolute inset-y-0 bg-marker/20" style={{ left: `${Math.max(0, threshold - NEAR) * 100}%`, right: `${Math.max(0, 1 - threshold - NEAR) * 100}%` }} />
            {[1, 0.5, 0].map(y => <div key={y} aria-hidden="true" className={`absolute inset-x-0 border-t ${y ? 'border-line' : 'border-white/60'}`} style={{ bottom: `${y * 100}%` }}><span className="absolute right-full -translate-y-1/2 pr-2 text-sm text-quiet tabular-nums">{num(y * top)}</span></div>)}
            <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${BINS}, minmax(0, 1fr))` }}>{bins.map((b, i) => {
              const parts = known ? [['bg-white/45', b.all - b.yes - b.no], [green(false) ? 'bg-yes' : 'bg-no', b.no], [green(true) ? 'bg-yes' : 'bg-no', b.yes]] as const : [['bg-quiet', b.all]] as const, on = typeof view === 'object' && view.bin === i, name = t('scoresBetween', { from: num(i / BINS, 2), to: num((i + 1) / BINS, 2) })
              return b.all ? <button key={i} type="button" aria-pressed={on} aria-label={`${name}: ${num(b.all)}${known ? `. ${t(w.yes)}: ${num(b.yes)}. ${t(w.no)}: ${num(b.no)}` : ''}`} onClick={() => onView(on ? 'all' : { bin: i })} onPointerEnter={() => setOver(i)} onFocus={() => setOver(i)} onBlur={() => setOver(null)}
                className={`flex h-full flex-col justify-end px-px -outline-offset-2 ${on ? 'bg-white/25' : 'hover:bg-white/10'}`}><span className="up mx-auto flex w-full max-w-6 flex-col justify-end gap-0.5 overflow-hidden rounded-t transition-[height]" style={{ height: `${(b.all / top) * 100}%`, animationDelay: `${i * 18}ms` }}>{parts.map(([c, n]) => n > 0 && <i key={c} className={c} style={{ flexGrow: n }} />)}</span></button> : <i key={i} />
            })}</div>
            {line}
            {over !== null && bins[over].all > 0 && <div aria-hidden="true" className="pointer-events-none absolute bottom-full z-20 mb-1 on-paper rounded-2xl bg-paper px-4 py-2.5 text-sm whitespace-nowrap shadow-[0_.6rem_2rem_-.6rem_#000,0_0_0_1px_var(--line)]" style={tip((over + 0.5) / BINS)}><b className="block text-lg tabular-nums">{num(bins[over].all)}</b>{t('scoresBetween', { from: num(over / BINS, 2), to: num((over + 1) / BINS, 2) })}{known && ([['yes', w.yes], ['no', w.no]] as const).map(([k, n]) => <span key={k} className="flex items-center gap-2"><i className={`h-0.5 w-3.5 ${bright(k === 'yes')}`} /><b className="tabular-nums">{num(bins[over][k])}</b>{t(n)}</span>)}</div>}
          </div>
          <div aria-hidden="true" className="relative h-6 text-sm text-quiet tabular-nums">{[0, 0.2, 0.4, 0.6, 0.8, 1].map(x => <span key={x} className="absolute top-1 -translate-x-1/2" style={{ left: `${x * 100}%` }}>{num(x, 1)}</span>)}</div>
          <div className="relative"><input type="range" min={0} max={1} step={0.01} value={threshold} onChange={e => onThreshold(+e.target.value)} aria-label={t('threshold')} aria-valuetext={num(threshold, 2)} className="on-axis block" />
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-lg bg-marker px-2.5 py-1 font-semibold whitespace-nowrap tabular-nums" style={threshold > 0.6 ? { right: `calc(${(1 - threshold) * 100}% + 26px)` } : { left: `calc(${threshold * 100}% + 26px)` }}>{t('threshold')} {num(threshold, 2)}</span></div>
          <p className="mt-1.5 text-right text-sm text-quiet">{t(w.axis)}</p>
          {known && <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">{([true, false] as const).map(y => <li key={String(y)} className="flex items-center gap-2"><Swatch green={green(y)} />{t(y ? w.yes : w.no)}</li>)}{m.yes + m.no < rows.length && <li className="flex items-center gap-2"><i className="size-3 rounded-sm bg-white/45" />{t('notSet')}</li>}</ul>}
        </div>
        {note && <p className="mt-4 max-w-[80ch] border-t border-line pt-4 text-sm text-quiet">{note}</p>}
        {known && <div className="mt-9">
          <h3 className="say text-xl">{t('errorCurve')}</h3><p className="mt-1 max-w-[60ch] text-quiet">{t('errorCurveBody')}</p>
          <div className="mt-5 pr-3.5 pl-12">
            <div className="relative h-36 cursor-crosshair touch-pan-y" onPointerMove={e => setAt(move(e))} onPointerLeave={() => setAt(null)} onClick={e => onThreshold(move(e as unknown as PointerEvent<HTMLElement>))}>
              {[1, 0.5, 0].map(y => <div key={y} aria-hidden="true" className={`absolute inset-x-0 border-t ${y ? 'border-line' : 'border-white/60'}`} style={{ bottom: `${y * 100}%` }}><span className="absolute right-full -translate-y-1/2 pr-2 text-sm text-quiet tabular-nums">{percent(y)}</span></div>)}
              {line}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="wipe absolute inset-0 size-full overflow-visible" fill="none" strokeWidth="2" strokeLinejoin="round">{(['wrong', 'missed'] as const).map(k => <path key={k} d={path(k)} className={green(k === 'missed') ? 'stroke-yes' : 'stroke-no'} vectorEffect="non-scaling-stroke" />)}</svg>
              {at !== null && <><i aria-hidden="true" className="pointer-events-none absolute inset-y-0 border-l border-white/60" style={{ left: `${at * 100}%` }} /><div aria-hidden="true" className="pointer-events-none absolute bottom-full z-20 mb-1 on-paper rounded-2xl bg-paper px-4 py-2.5 text-sm whitespace-nowrap shadow-[0_.6rem_2rem_-.6rem_#000,0_0_0_1px_var(--line)]" style={tip(at)}><span className="tabular-nums">{t('threshold')} {num(at, 2)}</span>{(['wrong', 'missed'] as const).map(k => <span key={k} className="flex items-center gap-2"><i className={`h-0.5 w-3.5 ${bright(k === 'missed')}`} /><b className="tabular-nums">{percent(curve[Math.round(at * 100)][k])}</b>{t(w[k])}</span>)}</div></>}
            </div>
            <div aria-hidden="true" className="relative h-6 text-sm text-quiet tabular-nums">{[0, 0.2, 0.4, 0.6, 0.8, 1].map(x => <span key={x} className="absolute top-1 -translate-x-1/2" style={{ left: `${x * 100}%` }}>{num(x, 1)}</span>)}</div>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">{(['wrong', 'missed'] as const).map(k => <li key={k} className="flex items-center gap-2"><i aria-hidden="true" className={`h-0.5 w-5 ${green(k === 'missed') ? 'bg-yes' : 'bg-no'}`} />{t(w[k])}</li>)}</ul>
          </div>
        </div>}
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-5">
        <div className={`rounded-3xl p-6 ${near ? 'bg-marker' : 'bg-tint'}`}><p className="flex items-baseline gap-3"><span className="say mid">{num(near)}</span><span className="text-lg font-semibold">{t('nearMark', { count: near })}</span></p><p className="mt-1.5">{t(near ? 'nearBody' : 'nearNone', { n: num(NEAR, 2), count: near })}</p>
          {near > 0 && <Button variant="outline" className="mt-3" aria-pressed={view === 'near'} onClick={() => onView(view === 'near' ? 'all' : 'near')}>{view === 'near' ? t('showEverything') : t('showThese', { count: near })}</Button>}</div>
        <div className="card p-6">
          <h3 className="say text-xl">{t(answers.mode === 'off' ? 'testMark' : 'rightAnswers')}</h3>
          {answers.mode === 'off' ? <><p className="mt-1">{t('testMarkBody')}</p>
            <div className="mt-4 flex flex-wrap gap-2">{answers.usable && <Button onClick={() => answers.start('names')}>{t('useNames')}</Button>}<Button variant="outline" onClick={() => answers.start('hand')}>{t('markByHand')}</Button></div>
            <p className="mt-3 text-sm text-quiet">{t(answers.kind === 'pairs' ? (answers.usable ? 'namesPairs' : 'namesPairsTip') : answers.usable ? 'namesFiles' : 'namesFilesTip')}</p></> : <>
            {answers.mode === 'names' && answers.usable && (answers.kind === 'files' && w.which ? <fieldset className="mt-1"><legend className="mb-1">{t(w.which)}</legend>{answers.groups.map(([g, n]) => <Check key={g} checked={answers.yes.includes(g)} onChange={() => answers.toggle(g)}>{t('groupCount', { name: g, n: num(n) })}</Check>)}</fieldset>
              : <p className="mt-1">{t('groupsFound', { n: num(answers.groups.length) })} {answers.groups.slice(0, 8).map(([g, n]) => `${g} (${num(n)})`).join(', ')}{answers.groups.length > 8 && '…'}</p>)}
            {!known ? answers.mode === 'hand' && <p className="mt-1">{t('markSome', { yes: t(w.yes), no: t(w.no) })}</p> : <>
              <dl className="mt-3 border-t border-line" aria-live="polite">{outcome('wrong')}{outcome('missed')}</dl>
              <div className="mt-4 grid gap-2">{best && <Button variant="outline" className="justify-between! text-left" onClick={() => onThreshold(best.threshold)}><span>{t('fewest')}</span><span className="tabular-nums">{num(best.threshold, 2)}</span></Button>}
                {strict && best && mistakes(rows, best.threshold)[w.strict] > 0 && <Button variant="outline" className="justify-between! text-left" onClick={() => onThreshold(strict.threshold)}><span>{t(w.none)}</span><span className="tabular-nums">{num(strict.threshold, 2)}</span></Button>}</div>
              <p className="mt-4 text-sm">{t('smallSample', { n: num(m.yes + m.no) })}</p>
              <details className="mt-3"><summary className="min-h-11 content-center textlink">{t('seeNumbers')}</summary><div className="max-h-80 overflow-y-auto"><table className="w-full text-left tabular-nums"><thead><tr className="align-bottom">{(['threshold', w.wrong, w.missed] as const).map(k => <th key={k} scope="col" className="sticky top-0 bg-tint py-2 pr-2 text-sm last:pr-0">{t(k)}</th>)}</tr></thead><tbody>{table.map(r => <tr key={r.x} className="border-t border-line"><td className="py-1.5">{num(r.x, 2)}</td><td>{num(r.wrong)}</td><td>{num(r.missed)}</td></tr>)}</tbody></table></div>
                <Button variant="outline" className="mt-3" onClick={() => saveCsv(`${file}-thresholds.csv`, [[t('threshold'), t(w.wrong), t('outOf'), t(w.missed), t('outOf')], ...table.map(r => [r.x, r.wrong, r.no, r.missed, r.yes])])}><Download size={18} aria-hidden="true" />{t('exportCsv')}</Button></details></>}
            <Button variant="quiet" className="mt-3 -ml-3" onClick={() => { answers.stop(); if (view === 'wrong') onView('all') }}><X size={18} aria-hidden="true" />{t('removeAnswers')}</Button></>}
        </div>
      </div>
    </section>
  )
}

export interface Part { id: string; label: string; n: number; fill: string }
/** One bar split by result. Each name under it filters the list. */
export function Outcomes({ parts, value, onChange }: { parts: Part[]; value: string; onChange: (id: string) => void }) {
  const { t, num } = useI18n(), total = parts.reduce((n, p) => n + p.n, 0)
  return (
    <section aria-label={t('outcomes')}>
      <div aria-hidden="true" className="wipe flex h-7 gap-0.5">{parts.map(p => <i key={p.id} className={`min-w-2 rounded transition-opacity ${p.fill} ${value === 'all' || value === p.id ? '' : 'opacity-30'}`} style={{ flexGrow: p.n }} />)}</div>
      <div className="mt-4 flex flex-wrap gap-2">{[{ id: 'all', label: t('everything'), n: total, fill: '' }, ...parts].map(p => <button key={p.id} type="button" aria-pressed={value === p.id} onClick={() => onChange(p.id)} className={`flex min-h-11 items-center gap-2.5 rounded-xl px-4 font-semibold ${value === p.id ? 'bg-strong text-ground' : 'bg-tint hover:bg-line'}`}>{p.fill && <i aria-hidden="true" className={`size-3 rounded-sm ${p.fill}`} />}{p.label} <span className="tabular-nums">{num(p.n)}</span></button>)}</div>
    </section>
  )
}
