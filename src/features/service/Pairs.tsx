import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { ApiError, api, type ErrorCode } from '../../api'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { isNear, type Scored } from '../../lib/scores'
import { Badge, Button, DataTable, Notice, Pager, saveCsv, useToast, type Tone } from '../../ui'
import { AddMore, Board, useResults } from './Board'
import { CompareDialog, Thumbs, useImages } from './inputs'
import { Answer, answerCell, Close, Insights, inView, useAnswers, ViewField, words, type View } from './Insights'
import { EnginePicker } from './Workbench'

/** Says the same about a score as the page for two photos: there's an unclear stretch below the threshold. */
const said = (score: number, threshold: number): [Key, Tone] => (score >= threshold ? ['b_match', 'good'] : score >= config.pairUnclear ? ['b_inconclusive', 'warn'] : ['b_noMatch', 'alert'])
interface Pair { a: number; b: number; score: number }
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
  // Another photo has to be compared with all the others, so the results so far go when one is added.
  const held = useResults({ busy, seen: pairs.length, total, failed: !!error, answers, save: () => csv(pairs) }), adding = { ...images, take: async (files: File[]) => held.clear(() => { images.take(files) }) }
  return (
    <Board service={service} top={top} images={adding} max={max} busy={busy} read={!busy && pairs.length > 0} title={title} body={state !== 'done' ? t('pairsBody') : total < 1 ? t('pairsNone_body') : t('pairsDone_body', { total: pairs.length })} progress={busy ? [pairs.length, total] : undefined}
      actions={busy ? <Button big variant="outline" onClick={() => { ctrl.current?.abort(); toast(t('stopped')) }}>{t('stopRun')}</Button> : <>
        {state !== 'done' && <Button big data-ask="start-button" disabled={items.length < 2} onClick={run}>{t('pairsRun', { n: (items.length * (items.length - 1)) / 2 })}</Button>}<AddMore images={adding} />
        {pairs.length > 0 && <Button big variant="light" data-ask="export" onClick={() => { csv(); if (shown.length === pairs.length) held.keep() }}><Download size={20} aria-hidden="true" />{t('exportCsv')}</Button>}
        <Button variant="quiet" onClick={() => held.clear(() => { images.clear(); answers.stop(); setThreshold(config.pairThreshold) })}>{t('startOver')}</Button></>}>
      {held.question}
      {error && <p role="alert" className="mt-4 font-semibold text-danger">{error}</p>}
      {state !== 'ready' && !busy && <Insights file="bishop-face-pairs" w={w} rows={rows} threshold={threshold} onThreshold={setThreshold} view={view} onView={setView} answers={answers} />}
      {state === 'ready' || busy ? <div className="mt-7 grid gap-7">{config.engines[service.id] && <div className="max-w-xs"><EnginePicker id={service.id} value={engine} disabled={busy} onChange={setEngine} /></div>}<Thumbs items={items} onRemove={images.remove} locked={busy} /></div> : (
        <div className="mt-10">
          {out.length > 0 && <p className="mb-5 rounded-2xl bg-alarm px-4 py-3"><b>{t('leftOut')}</b> {out.map(o => `${name(o.a)} (${t(`e_${o.code}` as Key).toLowerCase()})`).join(', ')}</p>}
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
