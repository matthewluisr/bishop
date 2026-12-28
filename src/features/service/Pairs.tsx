import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { side } from '../../art/board'
import { Check, Download, Eye } from '../../ui/icons'
import { ApiError, api, type ErrorCode } from '../../api'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { isNear, type Scored } from '../../lib/scores'
import { Badge, Button, DataTable, Notice, Pager, saveCsv, useToast, type Tone } from '../../ui'
import { AtWork } from '../../ui/Reading'
import { AddMore, Board, useResults } from './Board'
import { CompareDialog, Thumbs, useImages, type Item } from './inputs'
import { Answer, answerCell, Close, Insights, inView, useAnswers, ViewField, words, type View } from './Insights'
import { EnginePicker } from './Workbench'

/** Says the same about a score as the page for two photos: there's an unclear stretch below the threshold. */
const said = (score: number, threshold: number): [Key, Tone] => (score >= threshold ? ['b_match', 'good'] : score >= config.pairUnclear ? ['b_inconclusive', 'warn'] : ['b_noMatch', 'alert'])
interface Pair { a: number; b: number; score: number }
/** What a square of the board looks like. Two different people is what most of them say, so that one steps back. */
const squares: Record<string, [string, typeof Check?]> = { b_match: ['bg-yes text-ground', Check], b_inconclusive: ['bg-marker text-[#141414]', Eye], b_noMatch: ['bg-edge/45'] }
/**
 * The set as a chessboard. The photos stand on its steps, and where the row of one meets the column of another is what the engine said about the two.
 * The list under it says the same in words and works with the keyboard, so this one is only for the eye and the mouse.
 */
function Chessboard({ items, pairs, out, threshold, seen, busy, onOpen }: { items: Item[]; pairs: Pair[]; out: number[]; threshold: number; /** Which pairs to show. The others step back. */ seen: (p: Pair) => boolean; busy: boolean; onOpen: (p: Pair) => void }) {
  const { t, num } = useI18n(), n = items.length, [size, setSize] = useState(40), [at, setAt] = useState<Pair | null>(null), of = useMemo(() => new Map(pairs.map(p => [`${p.a}-${p.b}`, p])), [pairs])
  useLayoutEffect(() => { const fit = () => setSize(Math.floor(Math.min(side() * 1.2, (side() * 11) / n))); fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit) }, [n])
  const find = (e: React.PointerEvent | React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return of.get(`${Math.floor((e.clientX - r.left) / size)}-${Math.floor((e.clientY - r.top) / size)}`) ?? null }
  const next = busy ? items.flatMap((_, a) => items.slice(a + 1).map((_, i) => `${a}-${a + 1 + i}`)).find(k => !of.has(k) && !k.split('-').some(i => out.includes(+i))) : '', count = (k: string) => pairs.filter(p => said(p.score, threshold)[0] === k).length
  const photo = (i: number, className: string) => <img src={items[i].sample.url} alt="" className={`object-cover ${className}`} />
  return (
    <div aria-hidden="true" className="grid items-start gap-x-[clamp(2rem,4vw,5rem)] gap-y-8 lg:grid-cols-[auto_minmax(0,1fr)]">
      <div className={`grid w-fit ${at ? 'cursor-pointer' : ''}`} style={{ gridTemplateColumns: `repeat(${n}, ${size}px)`, gridAutoRows: size }} onPointerMove={e => setAt(find(e))} onPointerLeave={() => setAt(null)} onClick={e => { const p = find(e); if (p) onOpen(p) }}>
        {items.flatMap((x, r) => items.slice(0, r + 1).map((_, c) => {
          const place = { gridColumn: c + 1, gridRow: r + 1 }
          if (c === r) return <span key={x.id} style={place} className={`relative overflow-hidden ${out.includes(r) ? 'opacity-30' : ''}`}>{photo(r, 'photo size-full')}{at && (at.a === r || at.b === r) && <i className="absolute inset-0 ring-3 ring-strong ring-inset" />}</span>
          const p = of.get(`${c}-${r}`), k = p ? said(p.score, threshold)[0] : '', [color, Sign] = squares[k] ?? [], odd = (r + c) % 2
          return <span key={`${c}-${r}`} style={place} className={`relative grid place-items-center ${odd ? 'bg-tint' : 'bg-line'}`}>
            {k ? <i key={k} className={`fade absolute inset-0 grid place-items-center ${color} ${seen(p!) ? '' : 'opacity-20'} ${k === 'b_noMatch' && odd ? 'brightness-110' : ''}`}>{Sign && size >= 30 && <Sign />}</i> : next === `${c}-${r}` && size >= 26 && <AtWork />}
            {p && p === at && <i className="absolute inset-0 z-1 ring-3 ring-strong ring-inset" />}</span>
        }))}
      </div>
      <div className="max-w-xl">
        <h3 className="say text-2xl leading-tight">{t('board')}</h3><p className="mt-1.5 text-quiet">{t('board_body')}</p>
        <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2">{(['b_match', 'b_inconclusive', 'b_noMatch'] as const).map(k => <li key={k} className="flex items-center gap-2.5 font-semibold"><i className={`size-6 ${squares[k][0]}`} />{t(k)}<span className="font-normal tabular-nums">{num(count(k))}</span></li>)}</ul>
        <div className="mt-7 flex min-h-56 items-end gap-5">{at && <>{[at.a, at.b].map(i => <figure key={i} className="w-36">{photo(i, 'aspect-[4/5] w-full')}<figcaption className="mt-1.5 truncate text-sm">{items[i].sample.name}</figcaption></figure>)}<p className="mb-7"><b className="num block text-3xl leading-none">{num(at.score, 2)}</b><span className="mt-2.5 block"><Badge tone={said(at.score, threshold)[1]}>{t(said(at.score, threshold)[0])}</Badge></span></p></>}</div>
      </div>
    </div>
  )
}
/** Compares every photo in a set with every other. The threshold only sorts the results, so moving it costs nothing. */
export function PairsPanel({ service, top }: { service: Service; top: ReactNode }) {
  const { t, num } = useI18n(), max = config.limits.pairImages, images = useImages(max), { items } = images, toast = useToast()
  const [pairs, setPairs] = useState<Pair[]>([]), [out, setOut] = useState<{ a: number; code: ErrorCode }[]>([]), [state, setState] = useState<'ready' | 'busy' | 'done' | 'stopped'>('ready')
  const [engine, setEngine] = useState(config.engines[service.id]?.[0][0]), [threshold, setThreshold] = useState(config.pairThreshold), [view, look] = useState<View>('all'), [page, setPage] = useState(1), [open, setOpen] = useState<Pair | null>(null), [error, setError] = useState('')
  const ctrl = useRef<AbortController | null>(null), busy = state === 'busy', w = words.pairs, names = useMemo(() => items.filter((_, i) => !out.some(o => o.a === i)).map(x => x.sample.name), [items, out]), answers = useAnswers(names, 'pairs'), setView = (v: View) => { look(v); setPage(1) }
  useEffect(() => () => ctrl.current?.abort(), [])
  useEffect(() => { setPairs([]); setOut([]); setState('ready'); setError('') }, [items]) // New photos make old results incomplete.
  const run = async () => {
    const c = (ctrl.current = new AbortController())
    setPairs([]); setOut([]); setView('all'); setError(''); setState('busy')
    try {
      for await (const e of api.runPairs(items.map(x => x.sample), { engine }, c.signal)) { if (c.signal.aborted) break; if ('b' in e) setPairs(p => [...p, e]); else setOut(o => [...o, e]) }
      setState(c.signal.aborted ? 'stopped' : 'done')
    } catch (e) { setState('stopped'); if (!c.signal.aborted) setError(t(`e_${e instanceof ApiError ? e.code : 'unavailable'}` as Key)) }
  }
  const usable = items.length - out.length, total = (usable * (usable - 1)) / 2, name = (i: number) => items[i]?.sample.name ?? '', url = (i: number) => items[i]?.sample.url ?? ''
  const id = (p: Pair) => `${items[p.a]?.id}-${items[p.b]?.id}`, scored = (p: Pair): Scored => ({ key: id(p), score: p.score, answer: answers.of(id(p), name(p.a), name(p.b)) }), rows = pairs.map(scored), known = rows.some(r => r.answer !== undefined)
  const hits = pairs.filter(p => p.score >= threshold).length, shown = pairs.filter(p => inView(scored(p), view, threshold)).sort((x, y) => y.score - x.score), at = Math.min(page, Math.max(1, Math.ceil(shown.length / 10)))
  const step = (by: number) => { const i = shown.findIndex(p => open && id(p) === id(open)), to = i < 0 ? undefined : shown[i + by]; return to && (() => setOpen(to)) }
  const title = state === 'ready' ? t('pairsLead') : busy ? t('pairsProgress', { done: pairs.length, total }) : state === 'stopped' ? t('pairsStopped', { done: pairs.length, total }) : total < 1 ? t('pairsNone') : hits === 1 ? t('pairsDone_one') : t('pairsDone_many', { n: hits })
  const csv = (list = shown) => saveCsv('bishop-face-pairs.csv', [[t('imageA'), t('imageB'), t('score'), t('threshold'), t('result'), ...(known ? [t('rightAnswer')] : [])], ...list.map(p => { const r = scored(p).answer; return [name(p.a), name(p.b), p.score, threshold, t(said(p.score, threshold)[0]), ...(known ? [r === undefined ? '' : t(r ? w.yes : w.no)] : [])] })])
  const board = <Chessboard items={items} pairs={pairs} out={out.map(o => o.a)} threshold={threshold} seen={p => view === 'all' || inView(scored(p), view, threshold)} busy={busy} onOpen={setOpen} />
  // Another photo has to be compared with all the others, so the results so far go when one is added.
  const held = useResults({ busy, seen: pairs.length, total, failed: !!error, answers, save: () => csv(pairs) }), adding = { ...images, take: async (files: File[]) => held.clear(() => { images.take(files) }) }
  return (
    <Board service={service} top={top} images={adding} max={max} busy={busy} read={!busy && pairs.length > 0} title={title} body={state !== 'done' ? t('pairsBody') : total < 1 ? t('pairsNone_body') : t('pairsDone_body', { total: pairs.length })} progress={busy ? [pairs.length, total] : undefined} meter={board}
      actions={busy ? <Button big variant="outline" onClick={() => { ctrl.current?.abort(); toast(t('stopped')) }}>{t('stopRun')}</Button> : <>
        {state !== 'done' && <Button big data-ask="start-button" disabled={items.length < 2} onClick={run}>{t('pairsRun', { n: (items.length * (items.length - 1)) / 2 })}</Button>}<AddMore images={adding} />
        {pairs.length > 0 && <Button big variant="light" data-ask="export" onClick={() => { csv(); if (shown.length === pairs.length) held.keep() }}><Download />{t('exportCsv')}</Button>}
        <Button variant="quiet" onClick={() => held.clear(() => { images.clear(); answers.stop(); setThreshold(config.pairThreshold) })}>{t('startOver')}</Button></>}>
      {held.question}
      {error && <p role="alert" className="mt-4 font-semibold text-danger">{error}</p>}
      {state !== 'ready' && !busy && <Insights file="bishop-face-pairs" w={w} rows={rows} threshold={threshold} onThreshold={setThreshold} view={view} onView={setView} answers={answers} />}
      {state === 'ready' ? <div className="mt-7 grid gap-7">{config.engines[service.id] && <div className="max-w-xs"><EnginePicker id={service.id} value={engine} onChange={setEngine} /></div>}<Thumbs items={items} onRemove={images.remove} /></div> : !busy && (
        <div className="mt-10">
          {pairs.length > 0 && <div className="mb-12">{board}</div>}
          {out.length > 0 && <p className="mb-5 bg-alarm px-4 py-3"><b>{t('leftOut')}</b> {out.map(o => `${name(o.a)} (${t(`e_${o.code}` as Key).toLowerCase()})`).join(', ')}</p>}
          {total > 0 && <div className="mb-3 max-w-xs"><ViewField view={view} onChange={setView} w={w} known={known} /></div>}
          {total < 1 ? null : shown.length === 0 ? <Notice title={t(view === 'above' ? 'noPairs' : 'nothingHere')}>{t(view === 'above' ? 'noPairs_body' : 'nothingHere_body')}</Notice> : <>
            <DataTable label={t('pairs')} rows={shown.slice((at - 1) * 10, at * 10)} rowKey={p => `${p.a}-${p.b}`} columns={[
              { head: t('pair'), cell: p => <span className="flex flex-wrap items-center gap-x-6 gap-y-2 font-semibold">{[p.a, p.b].map((i, n) => <span key={n} className="flex items-center gap-3"><img src={url(i)} alt="" className={`h-16 w-13 object-cover photo`} /><span className="min-w-20 [overflow-wrap:anywhere]">{name(i)}</span></span>)}</span> },
              { head: t('score'), cell: p => <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="num text-xl">{num(p.score, 2)}</b>{isNear(p.score, threshold) && <Close />}</span> }, { head: t('result'), cell: p => { const [k, tone] = said(p.score, threshold); return <Badge tone={tone}>{t(k)}</Badge> } },
              ...(answers.mode === 'off' ? [] : [{ head: t('rightAnswer'), className: answerCell, cell: (p: Pair) => <Answer answers={answers} r={scored(p)} name={`${name(p.a)}, ${name(p.b)}`} threshold={threshold} w={w} /> }]),
              { head: '', className: 'lg:text-right', cell: p => <Button variant="outline" aria-label={t('compareWith', { name: `${name(p.a)}, ${name(p.b)}` })} onClick={() => setOpen(p)}>{t('runMatch')}</Button> },
            ]} /><Pager page={at} pageSize={10} total={shown.length} onPage={setPage} /></>}
        </div>)}
      {open && <CompareDialog title={t('compareClosely')} a={url(open.a)} b={url(open.b)} labelA={name(open.a)} labelB={name(open.b)} onClose={() => setOpen(null)} onStep={{ prev: step(-1), next: step(1) }}>
        <span className="flex flex-wrap items-center gap-x-5 gap-y-2"><span className="text-lg">{t('score')} <b className="num text-2xl">{num(open.score, 2)}</b></span><Badge tone={said(open.score, threshold)[1]}>{t(said(open.score, threshold)[0])}</Badge><span className="flex items-center gap-3"><span className="font-semibold">{t('rightAnswer')}</span><Answer answers={answers} r={scored(open)} name={`${name(open.a)}, ${name(open.b)}`} threshold={threshold} w={w} /></span></span></CompareDialog>}
    </Board>
  )
}
