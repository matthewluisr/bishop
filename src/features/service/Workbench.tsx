import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Download, Eye, EyeOff } from 'lucide-react'
import { api, type Options, type Sample } from '../../api'
import { filesFor, together } from '../../api/examples'
import { useScenario } from '../../api/mock/demo'
import { config } from '../../config'
import type { Service, ServiceId } from '../../data/services'
import { starts } from '../../data/ways'
import { useI18n, type Key } from '../../i18n'
import { forget, received } from '../../lib/carry'
import { wavRate } from '../../lib/media'
import { waysFor } from '../../lib/quality'
import { calm } from '../../lib/motion'
import { Button, buttonClass, Half, saveFile, SelectField, Sign, TextField, useLoad, useToast, type Tone } from '../../ui'
import { FLAT, PARTED, Picture, RISEN } from '../../ui/Picture'
import { AtWork } from '../../ui/Reading'
import { useMe } from '../../session'
import { useTouring } from '../tour'
import { Head } from './Frame'
import { AudioSlot, CompareDialog, DropSign, FileLabel, ImageSlot, SplitView, useAnywhere, useFileCheck } from './inputs'
import { Purpose } from './Purpose'
import { ResultBody, useSummary } from './results'
import { SendOn } from './SendOn'
import { Sheet } from './Sheet'
import { specs } from './specs'
import { useJob, type Job } from './useJob'

interface BenchProps { service: Service; job: Pick<Job, 'event' | 'running' | 'done'>; visual: ReactNode; children?: ReactNode; actions: ReactNode; top?: ReactNode; /** The engine that gave the answer, where there's more than one. */ engine?: string; /** Takes a wide picture. */ roomy?: boolean }
/** The lines take the ink of the sign that goes with the answer. Until there is one, they're gray. */
const inkOf = (tone?: Tone) => (tone === 'good' ? 'yes' : tone === 'alert' ? 'no' : tone === 'warn' ? 'look' : undefined)
/** What happened, in words, with its sign. */
function Outcome({ service, job, center, more }: Pick<BenchProps, 'service' | 'job'> & { center?: boolean; more?: ReactNode }) {
  const summary = useSummary(), s = job.event ? summary(service.id, job.event) : null, box = useRef<HTMLDivElement>(null), over = !!job.event && !job.running
  // On a low screen the answer can land below the edge. Moves the page only as far as needed, and not at all when it already shows.
  useEffect(() => { if (over) box.current?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }) }, [over])
  const place = `mb-4 size-11 ${center ? 'mx-auto' : ''}`
  return <div ref={box} data-ask={over ? 'answer' : undefined} data-place={over ? 'answer' : undefined} aria-live="polite" className={center ? 'beside mx-auto max-w-[62rem] text-center' : ''}>{s && (s.sign ? <Sign tone={s.sign} drawn className={place} /> : job.running && <AtWork className={place} />)}{s && <div key={job.running ? 'running' : s.title} className="rise"><h2 className="say title">{s.title}</h2><p className="mt-3 text-lg leading-relaxed text-pretty">{s.body}</p>{more}</div>}</div>
}
const Done = ({ job, engine, className = '' }: Pick<BenchProps, 'job' | 'engine'> & { className?: string }) => { const { t, time } = useI18n(); return job.done && <p className={`text-sm text-quiet ${className}`}>{job.done.example ? t('exampleDone') : <>{t('completed', { time: time(job.done.at) })}. {engine && `${engine}. `}{t('logged')}.</>}</p> }

/** There's only a result to read once there is one. */
const guideOf = (job: Pick<Job, 'done'>): Key => (job.done ? 'howToRead' : 'howItWorks')

/** The frame for checking one thing: the lines run on from it to the answer. */
export function Bench({ service, job, visual, children, actions, top, engine, roomy }: BenchProps) {
  const summary = useSummary(), ink = inkOf(job.done && !job.running ? summary(service.id, job.done).sign : undefined)
  return (
    <div className="flex flex-1 flex-col"><Head service={service} top={!job.running && top} label={guideOf(job)} />
      <div className={`facing flex-1 ${roomy ? 'roomy' : ''}`}><div className="holds"><Picture one up={FLAT} gray={!ink} answer={ink} works={job.running} /><Half side="l"><div data-place="file shown">{visual}</div></Half></div>
        <section data-clear="right down" className="answer">
          <Outcome service={service} job={job} />
          {children && <div data-place={job.done && !job.running ? 'result' : undefined} className={`grid gap-5 empty:hidden ${job.event ? 'mt-7' : ''}`}>{children}</div>}
          <div data-next data-place={job.done && !job.running ? 'next' : undefined} className="mt-7 flex flex-wrap items-center gap-3 first:mt-0">{actions}</div>
          <Done job={job} engine={engine} className="mt-5" />
          {!job.event && <Purpose id={service.id} className="mt-10" />}
        </section>
      </div>
    </div>
  )
}

/** The frame for two photos. When it's one person, the lines part between them and the bishop rises there. When it isn't, its place stays empty: the lines end at its outline. */
function PairBench({ service, job, slots, children, action, sample, actions, top, look, score, engine }: Omit<BenchProps, 'visual'> & { slots: ReactNode[]; action: ReactNode; sample?: ReactNode; /** The answer isn't clear. This is what someone needs to judge for themselves. */ look?: ReactNode; score?: string }) {
  const { t } = useI18n(), summary = useSummary(), ink = inkOf(job.done && !job.running ? summary(service.id, job.done).sign : undefined)
  return (
    <div className="flex-1 pb-32"><Head service={service} top={!job.running && top} label={guideOf(job)} open />
      <section aria-label={t('pairOf')} className={`pair ${look ? 'look' : ''}`}><Picture up={ink === 'yes' ? RISEN : ink ? PARTED : FLAT} gray={!ink || ink === 'look'} answer={ink} works={job.running} />
        <Half side="l"><div data-place="file">{slots[0]}</div></Half><Half side="r"><div data-place="file">{slots[1]}</div></Half><div data-clear={ink === 'look' || ink === 'no' ? undefined : ''} className={`between ${look ? 'on-light' : ''}`}>{score ? <output data-place="shown" className="num" aria-label={`${t('score')} ${score}`}>{score}</output> : action}</div>{!score && sample && <div data-clear="" className="foot">{sample}</div>}</section>
      <div className="wrap pt-[clamp(1.2rem,3vh,3rem)]">
        <Outcome service={service} job={job} center more={look} />
        <div data-next className="next mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-3 empty:hidden">{actions}</div>
        {children && <div className="mx-auto mt-8 grid max-w-2xl gap-5 empty:hidden">{children}</div>}
        <Done job={job} engine={engine} className="mt-6 text-center" />
        {!job.event && <Purpose id={service.id} wide className="mt-[clamp(2.5rem,6vh,4rem)]" />}
      </div>
    </div>
  )
}

/** Shown wherever a service has more than one engine. */
export function EnginePicker({ id, value, onChange, disabled }: { id: ServiceId; value?: string; onChange: (v: string) => void; disabled?: boolean }) {
  const { t, tx } = useI18n(), list = config.engines[id]?.map(([v, name]) => [v, tx(name)] as [string, string])
  return list ? <SelectField label={t('engine')} data-ask="engine" value={value ?? list[0][0]} disabled={disabled} onChange={e => onChange(e.target.value)} options={list} /> : null
}

export function useSamples(id: ServiceId, onReset: () => void) {
  const scenario = useScenario(id), touring = useTouring(), [files, setFiles] = useState<{ a?: Sample; b?: Sample }>(() => { const a = received(id); return a ? { a } : {} })
  useEffect(forget, [])
  // A photo that came from another service stays, and the sample goes beside it. An example only goes with another one.
  const load = async () => { onReset(); const s = await filesFor(id, scenario); setFiles(f => (s.b && !s.b.example && f.a && !f.a.isSample && !f.b ? { a: f.a, b: s.b } : s)) }
  const usingSamples = [files.a, files.b].some(s => s?.isSample && !s.example)
  // An example would take the place of a photo of their own, so there's no button for it next to one.
  const examples = config.examples && (config.demo || touring || ![files.a, files.b].some(s => s && !s.isSample))
  // Changing the demo result swaps in samples that suit it.
  useEffect(() => { if (usingSamples) load() }, [scenario]) // eslint-disable-line react-hooks/exhaustive-deps
  return { files, setFiles: (f: { a?: Sample; b?: Sample }) => { onReset(); setFiles(f) }, setFile: (slot: 'a' | 'b', s?: Sample) => { onReset(); setFiles(f => together({ ...f, [slot]: s })) }, clear: () => { onReset(); setFiles({}) }, load, examples }
}

/** A cut-out that may be explicit. Covered until someone chooses to look. */
function CoveredCrop({ url }: { url: string }) {
  const { t } = useI18n(), [shown, setShown] = useState(false)
  return <div className="card p-6"><div className="relative overflow-hidden rounded-2xl"><img src={url} alt={shown ? t('areaFound') : ''} className={`max-h-64 w-full object-contain ${shown ? '' : 'scale-110 blur-2xl'}`} />{!shown && <p className="absolute inset-0 flex items-center justify-center gap-2 bg-tint/85 font-semibold"><EyeOff aria-hidden="true" />{t('hidden')}</p>}</div>
    <Button variant="outline" className="mt-4" onClick={() => setShown(!shown)}>{shown ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}{t(shown ? 'hideArea' : 'showArea')}</Button></div>
}

/** What the run button and the button for the next file say once there's an answer. */
const again: Partial<Record<Key, Key>> = { runCheck: 'checkAgain', runMatch: 'compareAgain', runSearch: 'searchAgain' }
const others: Partial<Record<Sample['kind'], Key>> = { audio: 'nextAudio', document: 'nextDocument' }
const outputs: Partial<Record<ServiceId, string>> = { 'image-enhancer': 'enhanced.png', 'signature-extraction': 'signature.png', 'sensitive-crop': 'sensitive-area.png' }
export function Workbench({ service, top }: { service: Service; top?: ReactNode }) {
  const { t, tx, num } = useI18n(), { id } = service, spec = specs[id]!, job = useJob(service), ways = waysFor(useMe().services), { files, setFiles, setFile, clear, load, examples } = useSamples(id, job.reset), check = useFileCheck(), toast = useToast(), main = useRef<HTMLButtonElement>(null)
  const [options, setOptions] = useState<Options>({ engine: config.engines[id]?.[0][0], sampleRate: spec.options === 'rate' ? 16000 : undefined }), [tried, setTried] = useState(false), [closer, setCloser] = useState(false), [rate, setRate] = useState<number | null>(null)
  const set = (p: Options) => { setOptions(o => ({ ...o, ...p })); job.reset() }
  const speakers = useLoad(async () => (spec.options === 'speaker' ? api.listSpeakers() : []), []), listId = useId()
  const recording = spec.options === 'rate' ? files.a?.url : undefined
  useEffect(() => { // A WAV file says how it was recorded, so pick that rate when we support it.
    let live = true
    setRate(null)
    if (recording) wavRate(recording).then(r => { if (live) { setRate(r); if (r === 8000 || r === 16000) setOptions(o => ({ ...o, sampleRate: r })) } }, () => {})
    return () => { live = false }
  }, [recording])
  const ready = spec.slots.every(s => files[s.id]), result = job.done?.result, pair = spec.slots.length === 2, verdict = result?.kind === 'verdict' ? result : null, unclear = pair && verdict?.verdict === 'inconclusive'
  const missing = (spec.options === 'speaker' && !options.speaker) || (spec.options === 'category' && !options.category?.trim())
  const run = () => { setTried(true); if (!missing) job.run({ ...files, options }) }
  /** Puts chosen files where they belong. With `go`, they're checked straight away. */
  const put = async (list: File[], { only, go }: { only?: 'a' | 'b'; go?: boolean } = {}) => {
    const add = only || (pair && !ready && list.length === 1), places = only ? [only] : add ? [files.a ? 'b' : 'a'] as const : spec.slots.map(s => s.id), own = add ? { ...files } : {}
    for (const [i, place] of places.entries()) if (list[i]) { const r = check(list[i], spec.slots.find(s => s.id === place)!.kind); if (typeof r === 'string') { toast(r); return } own[place] = r }
    const next = together(own)
    const heard = go && recording && next.a ? await wavRate(next.a.url).catch(() => null) : null
    setFiles(next)
    if (go && spec.slots.every(s => next[s.id])) job.run({ ...next, options: heard === 8000 || heard === 16000 ? { ...options, sampleRate: heard } : options })
  }
  const over = useAnywhere(put, !job.running)
  // Once everything is chosen, Enter starts the check.
  useEffect(() => { if (ready) main.current?.focus({ preventScroll: true }) }, [ready])
  const badSlot = (slot: string) => (['noFacePair', 'invalidFile', 'tooLarge'].includes(job.failed ?? '') || (job.failed === 'noFaceB' ? slot === 'b' : ['noFace', 'noFaceA', 'noSignature'].includes(job.failed ?? '') && slot === 'a'))
  // The button that had the focus is gone or switched off by the time there's an answer, so the next step takes it.
  useEffect(() => {
    const at = document.activeElement
    if (!(job.done || job.failed) || (at && at !== document.body && !(at as HTMLButtonElement).disabled)) return
    const step = document.querySelector<HTMLElement>('[data-next] :is(input, button):not(:disabled)'), retry = job.failed && main.current && !main.current.disabled ? main.current : null;
    (spec.slots.some(s => badSlot(s.id)) ? step : retry ?? step)?.focus({ preventScroll: true })
  }, [job.done, job.failed])
  const points = result?.kind === 'face' ? result.points : undefined
  const reading = job.running && !job.sending && job.sends
  const slots = spec.slots.map(s => {
    const p = { ask: s.id === 'b' ? 'second-file' : 'file', sample: files[s.id], onChange: (x?: Sample) => setFile(s.id, x), label: t(s.label), bad: badSlot(s.id), locked: job.running, reading }
    if (s.kind === 'audio') return <AudioSlot key={s.id} {...p} />
    return <ImageSlot key={s.id} {...p} toward={s.id === 'b' ? -1 : 1} paired={pair} kind={s.kind} height={points?.length ? '' : 'slot'} points={points} concealed={id === 'nudity-detection' || id === 'sensitive-crop'} />
  })
  const image = result?.kind === 'image' ? result : null, enhanced = id === 'image-enhancer' ? image : null
  const visual = enhanced && files.a ? <SplitView a={files.a.url} b={enhanced.url} labelA={t('before')} labelB={t('after')} height="slot" />
    : <div>{slots}</div>
  const card = 'card grid gap-4 p-6'
  const engine = config.engines[id]?.find(e => e[0] === options.engine), named = engine && tx(engine[1]), bad = spec.slots.filter(s => badSlot(s.id)), one = bad.length === 1 ? bad[0] : undefined, small = (k: Key) => t(k).replace(/^./, c => c.toLowerCase())
  // It stays where it is while the check runs, so a double click does no harm.
  const go = <Button key="go" data-ask="start-button" data-place="start" ref={main} big variant={job.done || one ? 'light' : 'primary'} disabled={!ready || job.running} onClick={run}>{t(job.failed ? 'retry' : job.done ? again[starts[id]!] ?? 'runAgain' : starts[id]!)}</Button>, sample = !ready && examples && <Button data-place="example" big variant="light" onClick={load}>{t('useSample')}</Button>
  const next = one ? <FileLabel kind={one.kind} onFiles={f => put(f, { only: one.id, go: true })} label={t('replaceNamed', { name: small(one.label) })} className={buttonClass('primary', true)}>{t('replaceNamed', { name: small(one.label) })}</FileLabel>
    : job.done && <FileLabel kind={spec.slots[0].kind} multiple={pair} onFiles={f => put(f, { go: true })} label={t(pair ? 'nextPair' : others[spec.slots[0].kind] ?? 'nextPhoto')} className={buttonClass(image || unclear ? 'light' : 'primary', true)}>{t(pair ? 'nextPair' : others[spec.slots[0].kind] ?? 'nextPhoto')}</FileLabel>
  const stop = <Button data-place="stop" big variant="outline" onClick={job.stop}>{t('stopRun')}</Button>, carry = spec.slots[0].kind !== 'audio' && !pair && id !== 'nudity-detection' && id !== 'sensitive-crop' && result?.kind !== 'face' && (job.done || job.failed === 'noFace') && <SendOn from={id} input={files.a} {...(image && { url: image.url, change: enhanced ? 'enhanced' : 'signature' } as const)} />
  const more = ([['category', spec.options === 'category' && options.category?.trim()], ['sampleRate', spec.options === 'rate' && t(options.sampleRate === 8000 ? 'rate8' : 'rate16')], ['speaker', spec.options === 'speaker' && speakers.data?.find(s => s.id === options.speaker)?.name]] as [Key, string | false | undefined][]).filter((x): x is [Key, string] => !!x[1])
  // These two stay together, so the last one never stands on a line of its own.
  const last = (job.done || job.failed) && <span className="flex items-center gap-3">{job.done && <Sheet service={service} done={job.done} files={files} labels={spec.slots.map(s => s.label)} engine={named} more={more} />}<Button data-place="again" variant="quiet" onClick={clear}>{t('startOver')}</Button></span>
  const body = <>
      {image && !enhanced && (id === 'sensitive-crop' ? <CoveredCrop key={image.url} url={image.url} /> : <img src={image.url} alt={t('extracted')} className="max-h-72 w-full rounded-3xl bg-white object-contain p-5 ring-1 ring-line ring-inset" />)}
      {result && !image && <ResultBody id={id} result={result} input={files} pair={pair} />}
      {!job.running && !job.done && id === 'image-quality-check' && <p className="text-quiet text-pretty">{t(ways.find ? (ways.ask ? 'quality_way_both' : 'quality_way_find') : ways.ask ? 'quality_way_ask' : 'quality_way_here')}</p>}
      {!job.running && !job.done && config.engines[id] && <div data-place="options" className={card}><EnginePicker id={id} value={options.engine} onChange={engine => set({ engine })} /></div>}
      {!job.running && !job.done && spec.options === 'rate' && <div data-place="options" className={card}><SelectField label={t('sampleRate')} data-ask="sample-rate" value={options.sampleRate} onChange={e => set({ sampleRate: +e.target.value })} hint={rate ? t('rateDetected', { n: num(rate / 1000, rate % 1000 ? 1 : 0) }) : t('rateHint')} options={[['16000', t('rate16')], ['8000', t('rate8')]]} />
        {rate !== null && rate !== options.sampleRate && <p className="font-semibold text-danger">{t('rateMismatch')}</p>}</div>}
      {!job.running && !job.done && spec.options === 'category' && <div data-place="options" className={card}><TextField label={t('category')} data-ask="category" hint={t('categoryHint')} list={listId} maxLength={64} autoCapitalize="none" spellCheck={false} value={options.category ?? ''} onChange={e => set({ category: e.target.value })} error={tried && missing ? t('categoryMissing') : ''} /><datalist id={listId}>{config.searchCategories.map(c => <option key={c} value={c} />)}</datalist></div>}
      {!job.running && !job.done && spec.options === 'speaker' && <div className={card}><SelectField label={t('speaker')} value={options.speaker ?? ''} onChange={e => set({ speaker: e.target.value })} error={tried && missing ? t('speakerMissing') : ''} options={[['', t('choose')], ...(speakers.data ?? []).map(s => [s.id, `${s.name} (${s.id})`] as [string, string])]} /></div>}
      {closer && files.a && files.b && <CompareDialog title={t('compareClosely')} a={files.a.url} b={files.b.url} labelA={t(spec.slots[0].label)} labelB={t(spec.slots[1].label)} onClose={() => setCloser(false)}>{verdict?.score != null && <p className="flex flex-wrap items-baseline gap-x-4"><span className="text-lg">{t('score')} <b className="num text-2xl">{num(verdict.score, 2)}</b></span>{verdict.thresholds && <span className="text-quiet">{t('limitDifferent', { n: num(verdict.thresholds.unclear, 2) })}. {t('limitSame', { n: num(verdict.thresholds.match, 2) })}.</span>}</p>}</CompareDialog>}
    </>
  const close = <Button key="close" big variant={unclear ? 'primary' : 'light'} onClick={() => setCloser(true)}>{t('compareClosely')}</Button>
  if (pair) return <><PairBench service={service} job={job} top={top} engine={named} slots={slots} score={typeof verdict?.score === 'number' ? num(verdict.score, 2) : undefined} action={go}
    look={unclear && (verdict?.thresholds ? <p className="mt-1 flex flex-wrap justify-center gap-x-8 text-quiet"><span>{t('limitDifferent', { n: num(verdict.thresholds.unclear, 2) })}</span><span>{t('limitSame', { n: num(verdict.thresholds.match, 2) })}</span></p> : <></>)}
    actions={job.running ? stop : <>{unclear && close}{next}{job.done && go}{verdict && !unclear && close}{last}</>} sample={!job.running && sample}>{body}</PairBench><DropSign on={over} /></>
  return <><Bench service={service} job={job} visual={visual} roomy={!!enhanced && enhanced.width > enhanced.height * 1.1} top={top} engine={named} actions={job.running ? <>{go}{stop}</> : <>{image && <Button big onClick={() => saveFile(outputs[id]!, image.url)}><Download size={20} aria-hidden="true" />{t('download')}</Button>}{image && carry}{next}{go}{sample}{!image && carry}{last}</>}>{body}</Bench><DropSign on={over} /></>
}
