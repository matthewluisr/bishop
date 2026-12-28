import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Download, Reload, X } from '../../ui/icons'
import { ApiError, api, type ItemEvent, type PartKey, type RunResult } from '../../api'
import { config } from '../../config'
import type { Service, ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { zipFiles } from '../../lib/media'
import { isNear, isWrong, type Scored } from '../../lib/scores'
import { Badge, Button, DataTable, Notice, saveCsv, saveFile, SelectField, useToast, type Tone } from '../../ui'
import { AtWork, Reading } from '../../ui/Reading'
import { Squares, type Says1 } from '../../ui/Squares'
import { AddMore, Board, useResults } from './Board'
import { useImages, type Item } from './inputs'
import { Answer, answerCell, Close, Insights, inView, Outcomes, useAnswers, ViewField, words, type View, type Words } from './Insights'
import { EnginePicker } from './Workbench'

type State = { status: 'waiting' } | ItemEvent
const part = (r: RunResult & { kind: 'verdict' }, key: PartKey) => r.parts.find(p => p.key === key)?.value
/** Which way each kind of check is measured, and where its slider starts. Only checks with a score to spread out are listed. */
const measures: Partial<Record<ServiceId, { w: Words; start: number; score: (r: RunResult & { kind: 'verdict' }) => number | null }>> = {
  'spoof-detection': { w: words.live, start: 0.5, score: r => { const mask = part(r, 'mask'); return part(r, 'live') ?? (mask === undefined ? null : 1 - mask) } },
  'deepfake-detection': { w: words.edited, start: 0.5, score: r => part(r, 'combined') ?? part(r, 'altered') ?? null },
  'signature-biometrics': { w: words.pairs, start: config.pairThreshold, score: r => r.score },
}
const fills: Record<Tone, string> = { good: 'bg-yes', info: 'bg-quiet', warn: 'bg-marker', alert: 'bg-no', bad: 'bg-ink', plain: 'bg-line' }
const says1 = (s: State): Says1 => (s.status === 'done' ? tone[label(s)] ?? 'good' : s.status === 'failed' ? 'bad' : s.status)
const label = (s: State) => (s.status !== 'done' ? s.status : s.result.kind === 'verdict' ? s.result.verdict : 'found')
const tone: Record<string, Tone> = { waiting: 'plain', working: 'info', failed: 'bad', found: 'good', match: 'good', real: 'good', authentic: 'good', noMatch: 'alert', inconclusive: 'warn', spoof: 'alert', manipulated: 'alert' }
/** What the heading says once everything is checked: how many need a look, in the words of that check. */
const found: Partial<Record<ServiceId, { of: string; some: Key; /** What every result has to be before it can say that all is well. */ fine?: string; none?: Key; all?: Key }>> = { 'spoof-detection': { of: 'spoof', some: 'foundSpoof', fine: 'real', none: 'foundSpoof_none' }, 'deepfake-detection': { of: 'manipulated', some: 'foundManipulated', fine: 'authentic', none: 'foundManipulated_none' }, 'face-detection': { of: 'found', some: 'foundFaces', all: 'foundFaces_all' } }
const urgency = ['failed', 'spoof', 'manipulated', 'noMatch', 'inconclusive']
const rank = (s: State) => { const i = urgency.indexOf(label(s)); return i < 0 ? 9 : i }

export function BatchPanel({ service, top }: { service: Service; top: ReactNode }) {
  const { t, num } = useI18n(), kind = service.id === 'signature-biometrics' ? 'signature' : 'photo', max = config.limits.batchFiles, images = useImages(max, kind), toast = useToast()
  const [states, setStates] = useState<Record<number, State>>({}), [busy, setBusy] = useState(false), [sort, setSort] = useState('file'), [engine, setEngine] = useState(config.engines[service.id]?.[0][0]), [error, setError] = useState('')
  const measure = measures[service.id], masks = Object.values(states).some(s => s.status === 'done' && s.result.kind === 'verdict' && part(s.result, 'mask') !== undefined), [threshold, setThreshold] = useState(measure?.start ?? 0.5), [view, setView] = useState<View>('all'), names = useMemo(() => images.items.filter(x => states[x.id]?.status !== 'failed').map(x => x.sample.name), [images.items, states]), answers = useAnswers(names, 'files')
  const ctrl = useRef<AbortController | null>(null), at = (x: Item): State => states[x.id] ?? { status: 'waiting' }
  useEffect(() => () => ctrl.current?.abort(), [])
  const run = async (target: Item[]) => {
    const c = (ctrl.current = new AbortController()), put = (id: number, s: State) => setStates(m => ({ ...m, [id]: s }))
    setBusy(true); setError(''); setView('all')
    target.forEach(x => put(x.id, { status: 'waiting' }))
    try { for await (const e of api.runBatch(service.id, target.map(x => x.sample), { engine }, c.signal)) put(target[e.index].id, e) }
    catch (e) { if (!c.signal.aborted) setError(t(`e_${e instanceof ApiError ? e.code : 'unavailable'}` as Key)) }
    setStates(m => Object.fromEntries(Object.entries(m).filter(([, s]) => s.status !== 'working')))
    setBusy(false)
  }
  const { items } = images, total = items.length, done = items.filter(x => at(x).status === 'done').length, failed = items.filter(x => at(x).status === 'failed').length, waiting = items.filter(x => at(x).status === 'waiting'), seen = done + failed, finished = !busy && seen === total && total > 0
  // Some answers about a live person are a mask score, not a chance, and only the answers show which. Until they're in, the title fits both, so it doesn't change while someone is watching.
  const w: Words = masks || (measure?.w === words.live && (busy || !seen)) ? words.liveMask : measure?.w ?? words.pairs
  const got = (id?: string) => items.filter(x => label(at(x)) === id).length, says = finished && done > 1 ? found[service.id] : undefined, n = got(says?.of), of = says?.all ? total : done, counted = says && (n || says.all || got(says.fine) === done) ? says : undefined
  const checked = !total || (!seen && !busy) ? t('batchLead') : busy ? t('batchProgress', { done: seen, total }) : !finished ? t('batchStopped', { done: seen, total }) : failed ? t('batchPartial', { done, total, failed }) : total === 1 ? t('batchDone_one') : t('batchDone', { total })
  const title = counted ? t((!n && counted.none) || (n === of && counted.all) || counted.some, { n, total: of }) : checked
  const scored = (x: Item): Scored | undefined => { const s = at(x), v = s.status === 'done' && s.result.kind === 'verdict' ? measure?.score(s.result) ?? null : null; return v === null ? undefined : { key: String(x.id), score: +v.toFixed(4), answer: answers.of(String(x.id), x.sample.name) } }
  const rows = items.map(scored).filter(r => !!r), known = rows.some(r => r.answer !== undefined), moved = !!measure && (known || threshold !== measure.start), read = !busy && seen > 0
  const labels = items.map(at).filter(s => s.status === 'done' || s.status === 'failed').map(label), parts = [...new Set(labels)].map(id => ({ id, label: t(`b_${id}` as Key), n: labels.filter(x => x === id).length, says: tone[id] ?? 'good', fill: fills[tone[id] ?? 'plain'] })).sort((a, b) => b.n - a.n)
  const shown = items.filter(x => (view === 'all' || !read ? true : typeof view === 'string' && view.startsWith('out:') ? label(at(x)) === view.slice(4) : inView(scored(x), view, threshold))).sort((a, b) => (sort === 'result' ? rank(at(a)) - rank(at(b)) : 0) || a.sample.name.localeCompare(b.sample.name, undefined, { numeric: true }))
  const crops = items.flatMap(x => { const s = at(x); return s.status === 'done' && s.result.kind === 'face' ? [{ name: `${x.sample.name.replace(/\.\w+$/, '')}-face.png`, url: s.result.url }] : [] })
  const csv = (list = shown) => saveCsv(`bishop-${service.id}.csv`, [[t('file'), t('result'), measure ? t(w.axis) : t('scoreShort'), ...(moved ? [t('atThreshold', { n: num(threshold, 2) })] : []), t('details'), ...(known ? [t('rightAnswer')] : [])], ...list.map(x => { const s = at(x), a = scored(x)?.answer; return [x.sample.name, t(`b_${label(s)}` as Key), scored(x)?.score ?? '', ...(moved ? [scored(x) ? t(scored(x)!.score >= threshold ? w.above : w.below) : ''] : []), s.status === 'failed' ? t(`e_${s.code}` as Key) : s.status === 'done' && s.result.kind === 'verdict' ? s.result.parts.map(p => `${t(`part_${p.key}`)} ${p.value}`).join('; ') : '', ...(known ? [a === undefined ? '' : t(a ? w.yes : w.no)] : [])] })])
  const zip = async () => { const url = await zipFiles(crops); saveFile('bishop-faces.zip', url); setTimeout(() => URL.revokeObjectURL(url), 1000) }
  const held = useResults({ busy, seen, total, failed: !!error, answers, ...(crops.length ? { save: zip, as: 'faces' } : { save: () => csv(items) }) })
  return (
    <Board service={service} top={top} title={title} body={counted ? checked : kind === 'signature' ? t('batchBodySignature') : seen ? '' : t('batchBody')} images={images} max={max} kind={kind} busy={busy} read={read} progress={busy || (seen && !finished) ? [seen, total] : undefined} meter={<Squares of={items.map(x => says1(at(x)))} />}
      actions={busy ? <Button big variant="outline" onClick={() => { ctrl.current?.abort(); toast(t('stopped')) }}>{t('stopRun')}</Button> : <>
        {waiting.length > 0 && <Button big data-ask="start-button" onClick={() => run(waiting)}>{seen ? t('batchResume') : t('batchRun', { n: total })}</Button>}
        {crops.length > 0 && <Button big onClick={async () => { await zip(); held.keep() }}><Download />{t('downloadAll', { n: crops.length })}</Button>}
        <AddMore images={images} kind={kind} />{seen > 0 && <Button big variant="light" data-ask="export" onClick={() => { csv(); if (shown.length === items.length) held.keep() }}><Download />{t('exportCsv')}</Button>}
        <Button variant="quiet" onClick={() => held.clear(() => { images.clear(); setStates({}); setError(''); setView('all'); answers.stop(); setThreshold(measure?.start ?? 0.5) })}>{t('startOver')}</Button></>}>
      {held.question}
      {error && <p role="alert" className="mt-4 font-semibold text-danger">{error}</p>}
      {read && measure && rows.length > 1 && <Insights file={`bishop-${service.id}`} w={w} rows={rows} threshold={threshold} onThreshold={setThreshold} view={view} onView={setView} answers={answers} note={`${masks ? `${t('maskScores')} ` : ''}${t('whatIf')}`} />}
      <div className="mt-10">
        {read && <Outcomes parts={parts} value={view === 'all' ? 'all' : typeof view === 'string' && view.startsWith('out:') ? view.slice(4) : ''} onChange={id => setView(id === 'all' ? 'all' : `out:${id}`)} />}
        <div className="mt-6 mb-3 grid max-w-3xl gap-3 sm:grid-cols-3">{read && rows.length > 1 && <ViewField view={view} onChange={setView} w={w} known={known} picked={parts.find(p => view === `out:${p.id}`)?.label} />}<SelectField label={t('sortBy')} value={sort} onChange={e => setSort(e.target.value)} options={[['file', t('sortFile')], ['result', t('sortResult')]]} /><EnginePicker id={service.id} value={engine} disabled={busy || seen > 0} onChange={setEngine} /></div>
        {!shown.length ? <Notice title={t('nothingHere')}>{t('nothingHere_body')}</Notice> : <DataTable label={t('batch')} rows={shown} rowKey={x => String(x.id)} columns={[
          // While answers come in, the columns keep their width, so nothing moves under someone's eyes.
          { head: t('file'), className: read ? '' : 'lg:w-[34%]', cell: x => <span className="flex items-center gap-4 font-semibold"><span className={`relative shrink-0 overflow-hidden ${kind === 'signature' ? 'h-12 w-28 border border-line bg-white' : 'photo h-16 w-13 bg-tint'}`}><img src={x.sample.url} alt="" className={`size-full ${kind === 'signature' ? 'object-contain' : 'object-cover'}`} /><Reading on={at(x).status === 'working'} src={x.sample.url} /></span><span className="min-w-28 [overflow-wrap:anywhere]">{x.sample.name}</span></span> },
          { head: t('result'), className: read ? '' : 'lg:w-[26%]', cell: x => { const s = at(x); return <span className="flex flex-wrap items-center gap-3">{s.status === 'done' && s.result.kind === 'face' && <img src={s.result.url} alt={t('faceCrop')} className="photo h-16 w-13 object-cover" />}{s.status === 'working' ? <span className="inline-flex items-center gap-2 leading-tight font-semibold"><AtWork />{t('b_working')}</span> : <Badge tone={tone[label(s)]}>{t(`b_${label(s)}` as Key)}</Badge>}{s.status === 'failed' && <span className="text-sm">{t(`e_${s.code}` as Key)}</span>}</span> } },
          ...(measure ? [{ head: t(w.axis), cell: (x: Item) => { const v = scored(x)?.score; return v === undefined ? '–' : <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="num text-xl">{num(v, 2)}</b>{read && rows.length > 1 && isNear(v, threshold) && <Close />}</span> } }] : []),
          // What the engine said stays as it was. Another threshold gets a column of its own, and so does a mistake.
          ...(read && moved ? [{ head: t('atThreshold', { n: num(threshold, 2) }), cell: (x: Item) => { const r = scored(x), up = !!r && r.score >= threshold; return r ? <span className="flex flex-wrap items-center gap-x-4 gap-y-1"><Badge tone={up !== !!w.alarm ? 'good' : 'alert'}>{t(up ? w.above : w.below)}</Badge>{isWrong(r, threshold) && <Badge tone="bad">{t('mistake')}</Badge>}</span> : '–' } }] : []),
          ...(read && answers.mode !== 'off' ? [{ head: t('rightAnswer'), className: answerCell, cell: (x: Item) => { const r = scored(x); return r ? <Answer answers={answers} r={r} name={x.sample.name} w={w} /> : '–' } }] : []),
          { head: '', className: 'lg:text-right', cell: x => { const s = at(x); return !busy && (s.status === 'failed' ? <Button variant="outline" onClick={() => run([x])}><Reload />{t('retry')}</Button> : s.status === 'done' && s.result.kind === 'face' ? <Button variant="outline" aria-label={t('downloadNamed', { name: x.sample.name })} onClick={() => s.result.kind === 'face' && saveFile('face.png', s.result.url)}><Download />{t('download')}</Button> : s.status === 'waiting' ? <button type="button" aria-label={`${t('remove')} ${x.sample.name}`} onClick={() => images.remove(x.id)} className="key lg:ml-auto"><X /></button> : null) } },
        ]} />}
      </div>
    </Board>
  )
}
