import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Answered, Question } from '../../api'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { Button, buttonClass, ScoreBar, SelectField, TextArea, TextField, useToast } from '../../ui'
import { DropSign, FileLabel, ImageSlot, useAnywhere, useFileCheck } from './inputs'
import { SendOn } from './SendOn'
import { answerName, Sheet } from './Sheet'
import { useJob } from './useJob'
import { Bench, useSamples } from './Workbench'

type Draft = { id: number; kind: Question['kind']; text: string; options: string }
const { questions: most, options: mostOptions } = config.limits.ask
const kinds: Question['kind'][] = ['yesNo', 'choice', 'rating']
const listed = (d: Draft) => d.options.split('\n').map(x => x.trim()).filter(Boolean)
let next = 1
const draft = (kind: Question['kind'] = 'yesNo', text = '', options = ''): Draft => ({ id: next++, kind, text, options })

/** The model's answers: the likeliest one in words and the chance it gave each, or its number for a rating. */
export function Answers({ items }: { items: Answered[] }) {
  const { t, num } = useI18n(), name = (q: Answered, n: string) => answerName(t, q, n)
  return <ol className="grid gap-3">{items.map((q, i) => { const top = q.chances.reduce((a, b) => (b.value > a.value ? b : a), q.chances[0]); return (
    <li key={i} className="card p-6"><h2 className="break-words">{q.question}</h2>
      {q.rating !== null ? <><p className="num mt-1 mb-3 text-2xl font-semibold">{num(q.rating, 2)}</p><ScoreBar score={q.rating} className="h-2.5" /><p className="mt-2 text-sm text-quiet">{t('ratingScale')}</p></> : !top ? <p className="mt-1 text-2xl say">{t('cannotAnswer')}</p> : <><p className="mt-1 text-2xl say break-words">{name(q, top.name)}</p>
        <dl className="mt-4 grid gap-3">{q.chances.map(c => <div key={c.name}><div className="flex justify-between gap-4"><dt className="min-w-0 break-words">{name(q, c.name)}</dt><dd className="num font-semibold">{num(c.value, 2)}</dd></div><ScoreBar score={c.value} className="mt-1 h-2.5" /></div>)}</dl></>}</li>
  ) })}</ol>
}

/** Puts written questions about one photo, or two, to the decision model. */
export function AskPage({ service }: { service: Service }) {
  const { t } = useI18n(), job = useJob(service), { files, setFile, clear, load } = useSamples(service.id, job.reset)
  const [asked, setAsked] = useState<Draft[]>(() => [draft()]), [tried, setTried] = useState(false), check = useFileCheck(), toast = useToast()
  const over = useAnywhere(([f]) => { const r = check(f, 'photo'); if (typeof r === 'string') toast(r); else setFile(files.a ? 'b' : 'a', r) }, !job.running)
  const change = (id: number, p: Partial<Draft>) => { setAsked(a => a.map(d => (d.id === id ? { ...d, ...p } : d))); if (job.failed) job.reset() }
  const wrong = (d: Draft): Key | null => { const o = listed(d); return d.kind !== 'choice' ? null : o.length < 2 || new Set(o).size < o.length ? 'optionsRule' : o.length > mostOptions || o.some(x => x.length > 100) ? 'optionsLimit' : null }
  const run = () => { setTried(true); if (asked.every(d => d.text.trim() && !wrong(d))) job.run({ ...files, options: { questions: asked.map(d => ({ kind: d.kind, text: d.text.trim(), options: d.kind === 'choice' ? listed(d) : [] })) } }) }
  const sample = async () => { setTried(false); setAsked([draft('yesNo', t('sampleAsk1')), draft('choice', t('sampleAsk2'), t('sampleAsk2_options')), draft('rating', t('sampleAsk3'))]); await load() }
  const bad = ['noFace', 'invalidFile', 'tooLarge'].includes(job.failed ?? ''), slot = (id: 'a' | 'b', label: string) => <ImageSlot ask={id === 'b' ? 'second-file' : 'file'} sample={files[id]} onChange={x => setFile(id, x)} onRemove={id === 'b' ? () => setFile('b') : undefined} label={label} bad={bad && !!files[id]} locked={job.running} reading={job.running && !job.sending} kind="photo" height="slot" />
  const second = ([f]: File[]) => { const r = check(f, 'photo'); if (typeof r === 'string') toast(r); else setFile('b', r) }
  const go = <Button key="go" data-ask="start-button" big disabled={!files.a || job.running} onClick={run}>{t(job.failed ? 'retry' : 'runAsk')}</Button>
  return (<>
    <Bench service={service} job={job} roomy={!!files.b} visual={files.b ? <div className="two-up">{slot('a', t('photo'))}{slot('b', t('secondPhoto'))}</div> : slot('a', t('photo'))} actions={
      job.running ? <>{go}<Button big variant="outline" onClick={job.stop}>{t('stopRun')}</Button></> : job.done ? <><Button big onClick={job.reset}>{t('changeQuestions')}</Button><SendOn from={service.id} input={files.a} /><span className="flex items-center gap-3"><Sheet service={service} done={job.done} files={files} labels={['photo', 'secondPhoto']} /><Button variant="quiet" onClick={() => { clear(); setAsked([draft()]); setTried(false) }}>{t('startOver')}</Button></span></>
        : <>{go}{!files.a && config.demo && <Button big variant="light" onClick={sample}>{t('useSample')}</Button>}</>}>
      {job.done?.result.kind === 'answers' ? <Answers items={job.done.result.items} /> : !job.running && <>
        <ol data-ask="questions" className="grid gap-3">{asked.map((d, i) => { const problem = tried ? wrong(d) : null; return (
          <li key={d.id} className="grid gap-4 card p-6">
            <div className="flex items-center justify-between gap-4"><h2 className="text-lg font-semibold">{t('questionN', { n: i + 1 })}</h2>{asked.length > 1 && <button type="button" aria-label={t('removeQuestion', { n: i + 1 })} onClick={() => setAsked(a => a.filter(x => x.id !== d.id))} className="-m-2 flex size-11 items-center justify-center rounded-full hover:bg-paper"><Trash2 size={18} aria-hidden="true" /></button>}</div>
            <TextField label={t('question')} maxLength={500} value={d.text} onChange={e => change(d.id, { text: e.target.value })} error={tried && !d.text.trim() ? t('questionMissing') : ''} />
            <SelectField label={t('answerKind')} value={d.kind} onChange={e => change(d.id, { kind: e.target.value as Draft['kind'] })} options={kinds.map(k => [k, t(`ask_${k}`)] as [string, string])} />
            {d.kind === 'choice' && <TextArea label={t('answerOptions')} hint={t('answerOptionsHint')} rows={3} value={d.options} onChange={e => change(d.id, { options: e.target.value })} error={problem ? t(problem, { n: mostOptions }) : ''} />}
          </li>
        ) })}</ol>
        <div className="flex flex-wrap gap-3">{asked.length < most && <Button variant="outline" onClick={() => { setTried(false); setAsked(a => [...a, draft()]) }}><Plus size={18} aria-hidden="true" />{t('addQuestion')}</Button>}
          {files.a && !files.b && <FileLabel kind="photo" onFiles={second} label={t('addSecond')} className={buttonClass('outline')}><Plus size={18} aria-hidden="true" />{t('addSecond')}</FileLabel>}</div>
      </>}
    </Bench><DropSign on={over} /></>
  )
}
