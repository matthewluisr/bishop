import { useEffect, useMemo, useRef, useState } from 'react'
import { Download } from '../../ui/icons'
import { ApiError, api, type ErrorCode, type LivenessRow } from '../../api'
import { config, type Named } from '../../config'
import type { Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { forget, received } from '../../lib/carry'
import { fewest, mistakes, type Scored } from '../../lib/scores'
import { Badge, Button, Check, DataTable, Notice, saveCsv, SelectField, useToast } from '../../ui'
import { Squares } from '../../ui/Squares'
import { AddMore, Board, useResults } from './Board'
import { Thumbs, useImages } from './inputs'
import { Answer, answerCell, Insights, inView, useAnswers, ViewField, words, type View } from './Insights'

type Row = { rows: LivenessRow[]; width: number; height: number } | { code: ErrorCode }
/** Puts the same photos through several liveness settings, so they can be judged side by side. */
export function LivenessPage({ service }: { service: Service }) {
  const { t, tx, num } = useI18n(), named = (list: Named[]) => list.map(([v, name]) => [v, tx(name)] as [string, string]), max = config.limits.batchFiles, images = useImages(max, 'photo', received(service.id)), { items } = images, all = named(config.calibrations), toast = useToast()
  const [picked, setPicked] = useState(all.map(c => c[0])), [threshold, setThreshold] = useState(config.livenessThreshold), [results, setResults] = useState<Record<number, Row>>({}), [state, setState] = useState<'ready' | 'busy' | 'done' | 'stopped'>('ready'), [error, setError] = useState('')
  const ctrl = useRef<AbortController | null>(null), busy = state === 'busy', used = all.filter(c => picked.includes(c[0])), w = words.live
  const [model, setModel] = useState(config.livenessModels[0][0]), [pipeline, setPipeline] = useState(config.livenessPipelines[0][0]), extra = ([['livenessModel', named(config.livenessModels), model, setModel], ['livenessPipeline', named(config.livenessPipelines), pipeline, setPipeline]] as const).filter(x => x[1].length > 1)
  const [chosen, choose] = useState(''), [view, setView] = useState<View>('all'), names = useMemo(() => items.filter(x => { const r = results[x.id]; return !r || 'rows' in r }).map(x => x.sample.name), [items, results]), answers = useAnswers(names, 'files'), current = picked.includes(chosen) ? chosen : used[0]?.[0] ?? ''
  useEffect(() => { forget(); return () => ctrl.current?.abort() }, [])
  useEffect(() => { setResults({}); setState('ready'); setError('') }, [items])
  const run = async () => {
    const c = (ctrl.current = new AbortController())
    setResults({}); setError(''); setView('all'); setState('busy')
    try {
      for await (const e of api.runBatch(service.id, items.map(x => x.sample), { calibrations: picked, model, pipeline }, c.signal)) { const { id } = items[e.index]; if (e.status === 'done' && e.result.kind === 'liveness') { const { rows, width, height } = e.result; setResults(r => ({ ...r, [id]: { rows, width, height } })) } else if (e.status === 'failed') setResults(r => ({ ...r, [id]: { code: e.code } })) }
      setState(c.signal.aborted ? 'stopped' : 'done')
    } catch (e) { setState('stopped'); if (!c.signal.aborted) setError(t(`e_${e instanceof ApiError ? e.code : 'unavailable'}` as Key)) }
  }
  const seen = Object.keys(results).length, good = Object.values(results).filter(r => 'rows' in r), passes = (c: string) => good.filter(r => 'rows' in r && (r.rows.find(x => x.calibration === c)?.probability ?? 0) >= threshold).length
  const cell = (id: number, c: string) => { const r = results[id]; return r && 'rows' in r ? r.rows.find(x => x.calibration === c) : undefined }
  const scored = (x: (typeof items)[number], c: string): Scored | undefined => { const v = cell(x.id, c); return v && { key: String(x.id), score: v.probability, answer: answers.of(String(x.id), x.sample.name) } }, rowsOf = (c: string) => items.map(x => scored(x, c)).filter(r => !!r)
  const rows = rowsOf(current), known = rows.some(r => r.answer !== undefined), shown = items.filter(x => view === 'all' || inView(scored(x, current), view, threshold))
  const best = (c: string) => { const r = rowsOf(c), m = mistakes(r, 0); if (!m.yes || !m.no) return ''; const f = fewest(r); return t('fewestAt', { n: f.mistakes, at: num(f.threshold, 2) }) }
  const csv = () => saveCsv('bishop-liveness.csv', [[t('file'), t('size_w'), t('size_h'), t('calibration'), t('scoreShort'), t('probability'), t('quality'), t('threshold'), t('result'), ...extra.map(x => t(x[0])), ...(known ? [t('rightAnswer')] : [])], ...items.flatMap(x => { const r = results[x.id]; return r && 'rows' in r ? r.rows.map(v => [x.sample.name, r.width, r.height, all.find(c => c[0] === v.calibration)?.[1] ?? v.calibration, v.score, v.probability, v.quality, threshold, t(v.probability >= threshold ? 'pass' : 'notPassed'), ...extra.map(x => x[1].find(o => o[0] === x[2])![1]), ...(known ? [(a => (a === undefined ? '' : t(a ? w.yes : w.no)))(answers.of(String(x.id), x.sample.name))] : [])]) : [] })])
  // One more photo, or another setting, means checking all of them again.
  const held = useResults({ busy, seen, total: items.length, failed: !!error, answers, save: csv }), adding = { ...images, take: async (files: File[]) => held.clear(() => { images.take(files) }) }
  return (
    <Board service={service} images={adding} max={max} busy={busy} read={!busy && seen > 0} title={state === 'ready' ? t('livenessLead') : busy ? t('batchProgress', { done: seen, total: items.length }) : state === 'stopped' ? t('batchStopped', { done: seen, total: items.length }) : t('livenessDone')} body={t(state === 'done' ? 'livenessDone_body' : 'livenessBody')} progress={busy ? [seen, items.length] : undefined} meter={<Squares of={items.map((x, i) => { const r = results[x.id]; return r ? ('rows' in r ? 'done' : 'bad') : i === seen ? 'working' : 'waiting' })} />}
      actions={busy ? <Button big variant="outline" onClick={() => { ctrl.current?.abort(); toast(t('stopped')) }}>{t('stopRun')}</Button> : <>
        {state !== 'done' && <Button big data-ask="start-button" disabled={!picked.length} onClick={run}>{t('batchRun', { n: items.length })}</Button>}{state === 'done' && <Button big onClick={() => held.clear(() => { setResults({}); setState('ready') })}>{t('changeSettings')}</Button>}<AddMore images={adding} />{state !== 'ready' && good.length > 0 && <Button big variant="light" onClick={() => { csv(); held.keep() }}><Download />{t('exportCsv')}</Button>}<Button variant="quiet" onClick={() => held.clear(() => { images.clear(); answers.stop(); setThreshold(config.livenessThreshold) })}>{t('startOver')}</Button></>}>
      {held.question}
      {error && <p role="alert" className="mt-4 font-semibold text-danger">{error}</p>}
      {state === 'ready' || busy ? <div className="mt-7 grid gap-7">
        <fieldset data-ask="calibrations" disabled={busy} className="max-w-xl card p-6"><legend className="sr-only">{t('calibrations')}</legend><p aria-hidden="true" className="font-semibold">{t('calibrations')}</p><div className="flex flex-wrap gap-x-8">{all.map(([id, n]) => <Check key={id} checked={picked.includes(id)} onChange={() => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]))}>{n}</Check>)}</div>{!picked.length && <p className="font-semibold text-danger">{t('calibrationMissing')}</p>}{extra.length > 0 && <div className="mt-4 grid gap-4 sm:grid-cols-2">{extra.map(([label, options, value, set]) => <SelectField key={label} label={t(label)} value={value} onChange={e => set(e.target.value)} options={options} />)}</div>}</fieldset>
        <Thumbs items={items} onRemove={images.remove} locked={busy} /></div> : <div>
        <Insights file="bishop-liveness" w={w} rows={rows} threshold={threshold} onThreshold={setThreshold} view={view} onView={setView} answers={answers} picker={
          <div>{extra.length > 0 && <p className="mb-2 font-semibold">{extra.map(x => x[1].find(o => o[0] === x[2])![1]).join(', ')}</p>}<div role="group" aria-label={t('calibrations')} className="grid gap-2 sm:grid-cols-3">{used.map(([id, n]) => <button key={id} type="button" aria-pressed={id === current} onClick={() => choose(id)} className={`px-4 py-3 text-left ${id === current ? 'bg-strong text-ground' : 'bg-paper hover:bg-line'}`}><b className="block text-lg">{n}</b><span className="block tabular-nums">{t('passCount', { n: passes(id), total: good.length })}</span>{known && <span className="block text-sm tabular-nums">{best(id)}</span>}</button>)}</div></div>} />
        <div className="mt-10"><div className="mb-3 max-w-xs"><ViewField view={view} onChange={setView} w={w} known={known} /></div>{!shown.length ? <Notice title={t('nothingHere')}>{t('nothingHere_body')}</Notice> : <DataTable label={t('result')} rows={shown} rowKey={x => String(x.id)} columns={[
          { head: t('photo'), cell: x => { const r = results[x.id]; return <span className="flex items-center gap-4 font-semibold"><img src={x.sample.url} alt="" className="photo h-16 w-13 object-cover" /><span className="min-w-28 [overflow-wrap:anywhere]">{x.sample.name}{r && 'code' in r && <span className="block text-sm font-semibold text-danger">{t(`e_${r.code}` as Key)}</span>}{r && 'rows' in r && <span className="block text-sm font-normal whitespace-nowrap text-quiet">{r.width} × {r.height} px</span>}</span></span> } },
          ...used.map(([id, n]) => ({ head: n, cell: (x: (typeof items)[number]) => { const v = cell(x.id, id); return v ? <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="num text-xl">{num(v.probability, 2)}</b><Badge tone={v.probability >= threshold ? 'good' : 'alert'}>{t(v.probability >= threshold ? 'pass' : 'notPassed')}</Badge><span className="w-full text-sm text-quiet tabular-nums">{t('scoreAndQuality', { score: num(v.score, 2), quality: num(v.quality, 2) })}</span></span> : '–' } })),
          ...(answers.mode === 'off' ? [] : [{ head: t('rightAnswer'), className: answerCell, cell: (x: (typeof items)[number]) => { const r = scored(x, current); return r ? <Answer answers={answers} r={r} name={x.sample.name} threshold={threshold} w={w} /> : '–' } }]),
        ]} />}</div></div>}
    </Board>
  )
}
