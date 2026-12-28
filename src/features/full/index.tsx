import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Check, Lock, Minus, Settings2, X } from 'lucide-react'
import type { RunResult, Sample } from '../../api'
import { filesFor } from '../../api/examples'
import { useScenario } from '../../api/mock/demo'
import { config } from '../../config'
import { full, fullNeeds, serviceById } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { glideTo } from '../../lib/motion'
import { useTab } from '../../lib/title'
import { useMe } from '../../session'
import { Button, buttonClass, ChessBishop, Dialog, Scored, Sign, useToast, type Tone } from '../../ui'
import { AtWork, Reading } from '../../ui/Reading'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { useWater } from '../../ui/Water'
import { useAccess } from '../catalog/find'
import { RequestAccess } from '../catalog/RequestAccess'
import { Head } from '../service/Frame'
import { CompareDialog, DropArea, DropSign, FileLabel, useAnywhere, useFileCheck } from '../service/inputs'
import { Purpose } from '../service/Purpose'
import { useSummary } from '../service/results'
import { answerName } from '../service/Sheet'
import { useStatus } from '../status'
import { useTouring } from '../tour'
import { saidYes, serviceOf, steps, useChain, type Given, type Plan, type State, type StepId, type Why } from './chain'
import { FullSheet } from './FullSheet'
import { Settings, standard } from './Settings'
import { Way } from './Way'

/** What a step found, in words. The page of its own service says it the same way. */
export function useWords() {
  const { t } = useI18n(), summary = useSummary()
  return (step: StepId, s: State, plan: Plan): { title: string; body: string; sign?: Tone } => {
    if (s.at === 'out') return { title: t(`full_out_${s.why}`), body: '', sign: 'info' }
    if (s.at === 'failed') return summary(serviceOf(step, plan), { type: 'failed', code: s.code })
    if (s.at !== 'done') return { title: '', body: '' }
    const r = s.done.result
    if (r.kind === 'answers') return { title: t(s.says === 'yes' ? 'quality_pass' : 'quality_fail'), body: s.says === 'yes' ? '' : t('full_ask_fix', { questions: r.items.filter(q => !saidYes(q.chances)).map(q => `“${q.question}”`).join(', ') }), sign: s.says === 'yes' ? 'good' : 'warn' }
    const w = summary(serviceOf(step, plan), s.done)
    if (r.kind === 'quality') return { ...w, body: r.checks.filter(c => !c.pass).map(c => (c.key === 'resolution' && s.got === 'photo' ? t('q_resolution_fix') : t(`full_fix_${c.key}`, { n: config.full.smallestFace }))).join(' ') }
    return r.kind === 'face' ? { ...w, body: '' } : w
  }
}
/** What a step gets to see. */
export const useGets = () => { const { t } = useI18n(); return (step: StepId, got: 'face' | 'photo') => t(`full_got_${got}${step === 'match' ? '_two' : ''}` as Key) }

/** The numbers under an answer. */
function Numbers({ r }: { r: RunResult }) {
  const { t, num } = useI18n(), row = 'flex items-baseline justify-between gap-3'
  if (r.kind === 'face') return r.points.length ? <p className="text-sm text-quiet">{t('full_points')}</p> : null
  if (r.kind === 'quality') return <dl className="grid text-sm">{r.checks.map(c => <div key={c.key} className="flex items-center gap-2"><dt className="flex-1">{t(`q_${c.key}`)}</dt><dd className={c.pass ? 'text-quiet' : 'font-semibold'}>{c.detail}</dd><dd className={c.pass ? 'text-yes' : 'text-no'}>{c.pass ? <Check size={18} strokeWidth={2.6} aria-hidden="true" /> : <X size={18} strokeWidth={2.6} aria-hidden="true" />}<span className="sr-only">{t(c.pass ? 'pass' : 'fix')}</span></dd></div>)}</dl>
  if (r.kind === 'answers') return <dl className="grid gap-1 text-sm leading-snug">{r.items.map((q, i) => { const top = q.chances.reduce((a, b) => (b.value > a.value ? b : a), q.chances[0]); return <div key={i} className={row}><dt className="line-clamp-2 min-w-0" title={q.question}>{q.question}</dt><dd className="shrink-0 font-semibold">{top ? <>{answerName(t, q, top.name)} <span className="num font-normal">{num(top.value, 2)}</span></> : t('cannotAnswer')}</dd></div> })}</dl>
  if (r.kind !== 'verdict') return null
  return <dl className="grid gap-1.5">{[...(r.score === null ? [] : [[t('score'), r.score] as const]), ...r.parts.map(p => [t(`part_${p.key}`), p.value] as const)].map(([name, value]) => <Scored key={name} name={<span className="text-sm">{name}</span>} score={value} marks={value === r.score && r.thresholds ? [r.thresholds.unclear, r.thresholds.match] : []} />)}</dl>
}

/** A picture on the way. It keeps its shape, and opens large when someone presses it. `fills` crops it to the space, so two faces are the same size. */
function Picture({ sample, label, fills, now = false, reading = false, points, onRemove }: { sample: Sample; label: string; fills?: boolean; /** This step is on, so the ink turns around it. */ now?: boolean; reading?: boolean; points?: { x: number; y: number }[]; onRemove?: () => void }) {
  const { t } = useI18n(), [large, setLarge] = useState(false), [shape, setShape] = useState(0)
  return <div className={`pic ${shape ? 'fade' : 'invisible'} ${fills ? 'fills' : ''}`} style={{ '--shape': shape || 1 } as CSSProperties} {...(now && { 'data-water': '', 'data-photo': '' })}>
    <button type="button" onClick={() => setLarge(true)} aria-label={`${t('viewFull')}: ${label}`} title={t('viewFull')} className="relative block size-full cursor-zoom-in overflow-hidden rounded-[inherit]">
      <img src={sample.url} alt="" onLoad={e => setShape(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} className="block size-full object-cover" />
      {points?.map((p, i) => <i key={i} className="on-light pop absolute size-1.5 -translate-1/2 rounded-full bg-white shadow-[0_0_0_1.5px_var(--one)]" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, animationDelay: `${i * 80}ms` }} />)}
      <Reading on={reading} />
    </button>
    {onRemove && <button type="button" onClick={onRemove} aria-label={`${t('remove')}: ${label}`} title={t('remove')} className="on-light absolute top-1.5 right-1.5 flex size-9 items-center justify-center rounded-full bg-white ring-1 ring-black/15 hover:ring-black"><X size={17} aria-hidden="true" /></button>}
    {large && <Dialog wide title={`${label}: ${sample.name}`} onClose={() => setLarge(false)}><img src={sample.url} alt={sample.name} className="mx-auto max-h-[72vh] rounded-2xl object-contain" /></Dialog>}
  </div>
}

/**
 * One photo through every face check in a row, from left to right. Behind the four steps runs a stream of ink, and it takes the color of each answer as the check goes along: see `Way.tsx`.
 * At the end two photos face each other, and what's between them is the bishop, which is the logo.
 */
export function FullCheck() {
  const { t, tx, lang } = useI18n(), me = useMe(), check = useFileCheck(), toast = useToast(), words = useWords(), gets = useGets(), access = useAccess(), status = useStatus(), scenario = useScenario('full-check'), touring = useTouring(), main = useRef<HTMLButtonElement>(null), top = useRef<HTMLDivElement>(null), board = useRef<HTMLDivElement>(null)
  const [photo, setPhoto] = useState<Sample>(), [other, setOther] = useState<Sample>(), [own, setOwn] = useState<Plan>(), plan = own ?? standard(lang)
  const [setting, setSetting] = useState(false), [closer, setCloser] = useState(false), [asking, setAsking] = useState<StepId | null>(null)
  const shut = (step: StepId, p: Plan): Why | null => { const id = serviceOf(step, p); return !me.available.includes(id) ? 'off' : me.services.includes(id) ? null : 'locked' }
  const chain = useChain((step, g) => shut(step, g.plan) ?? (step === 'match' && !g.other ? 'noPhoto' : null)), { states, face, running, now, held, over, last } = chain
  const given = photo && ({ photo, other, plan } as Given), n = steps.length, title = (i: number) => t(`full_${steps[i]}`), usable = fullNeeds.some(id => me.services.includes(id))
  useTab(running && `${now + 1}/${n}`, t(held >= 0 ? 'tabStopped' : 'tabDone'))

  const put = (list: File[], { where, go }: { where?: 'photo' | 'other'; go?: boolean } = {}) => {
    const good: Sample[] = []
    for (const f of list.slice(0, where ? 1 : 2)) { const r = check(f, 'photo'); if (typeof r === 'string') { toast(r); return } good.push(r) }
    const [a, b] = good, kept = other?.example ? undefined : other, to = photo?.example ? 'photo' : where ?? (photo && !other && !b && !shut('match', plan) ? 'other' : 'photo') // The examples make way for someone's own photo.
    if (!a) return
    // A second photo only concerns the last step. When that one has had its turn, it runs again with this one.
    if (to === 'other') { setOther(a); if (photo && states[n - 1].at !== 'next') chain.run(n - 1, { photo, other: a, plan }, states, face); return }
    chain.reset(); setPhoto(a); setOther(b ?? kept)
    if (go) start({ photo: a, other: b ?? kept, plan })
  }
  /** All four steps should be in view while it runs. */
  const start = (g: Given) => { chain.run(0, g); if (board.current!.getBoundingClientRect().bottom > innerHeight) glideTo(top.current!) }
  const clear = () => { chain.reset(); setPhoto(undefined); setOther(undefined) }
  const drop = () => { setOther(undefined); if (photo && states[n - 1].at !== 'next') chain.run(n - 1, { photo, plan }, states, face) }
  const over_ = useAnywhere(put, !running)
  const load = async () => { const s = await filesFor('full-check', scenario); chain.reset(); setPhoto(s.a); setOther(s.b) }
  useEffect(() => { if (photo?.isSample && !photo.example) load() }, [scenario]) // eslint-disable-line react-hooks/exhaustive-deps
  // Once there's a photo, Enter starts the check. When there's an answer, the next thing to do takes the place of the button that's gone.
  useEffect(() => { if (photo) main.current?.focus({ preventScroll: true }) }, [photo])
  useEffect(() => { const at = document.activeElement; if ((held >= 0 || over) && (!at || at === document.body || (at as HTMLButtonElement).disabled)) document.querySelector<HTMLElement>('[data-next] :is(input, button):not(:disabled)')?.focus({ preventScroll: true }) }, [held, over])

  // The living ink goes along with the photo, from step to step. Behind it, the stream keeps the answers.
  useWater(running ? { scene: 'frame', at: 'around', on: `step-${steps[now]}`, reach: 2.7, works: true } : null)
  const passed = states.filter(s => s.at === 'done' && s.says === 'yes').length, left = states.filter(s => s.at === 'out').length, not = states.flatMap((s, i) => (s.at === 'done' && s.says !== 'yes' ? [i] : []))
  const said = (id: StepId) => { const s = states[steps.indexOf(id)]; return s.at === 'done' && s.says === 'yes' }
  const answer = (): { sign?: Tone; title: string; body: string } => {
    if (running) return { title: t('full_now', { n: now + 1, total: n, name: title(now) }), body: t((states[now] as State & { at: 'now' }).slow ? 'slow_body' : 'working') }
    const s = states[last]
    if (held >= 0 && (s.at === 'out' || (s.at === 'done' && s.says === 'yes'))) return { title: t('full_paused', { n: held + 2 }), body: t('full_paused_body') }
    if (held >= 0) { const w = words(steps[held], s, plan); return { ...w, body: `${t('full_held', { n: held + 1, total: n })} ${w.body}` } }
    if (over && !not.length) return { sign: passed > 1 ? 'good' : 'info', title: left ? t('full_most', { yes: passed, n: left }) : t('full_all'), body: t(said('live') ? (said('match') ? 'full_end_both' : 'full_end_live') : said('match') ? 'full_end_match' : 'full_end_neither') }
    if (over && not.length === 1 && not[0] === n - 1) return words('match', s, plan)
    if (over) return { sign: not.some(i => (states[i] as State & { at: 'done' }).says === 'no') ? 'alert' : 'warn', title: t('full_some', { yes: passed, n: n - left }), body: t('full_some_body', { names: not.map(title).join(', ') }) }
    if (!usable) return { title: t('full_none'), body: t('full_none_body') }
    if (!photo) return { title: t('full_start'), body: t('full_start_body') }
    return { title: t('full_ready'), body: t(!other && !shut('match', plan) ? 'full_ready_one' : plan.stops ? 'full_ready_stops' : 'full_ready_all') }
  }
  const a = answer(), state = held >= 0 ? states[held] : undefined, code = state?.at === 'failed' ? state.code : '', unclear = over && not.length === 1 && words('match', states[n - 1], plan).sign === 'warn'
  const pick = (label: Key, where: 'photo' | 'other', strong = true) => <FileLabel kind="photo" onFiles={f => put(f, { where, go: true })} label={t(label)} className={buttonClass(strong ? 'primary' : 'light', true)}>{t(label)}</FileLabel>
  const from = (i: number, was = states) => chain.run(i, given!, was, face), without = () => from(held + 1, states.map((s, i) => (i === held ? { at: 'out', why: 'chosen' } : s)))
  const badPhoto = !!code && ['noFace', 'noFaceA', 'noFacePair', 'invalidFile', 'tooLarge'].includes(code)
  const actions = running ? <Button data-place="stop" big variant="outline" onClick={() => { if (chain.stop()) toast(t('stopped')) }}>{t('stopRun')}</Button>
    : held >= 0 ? <>
      {code === 'noFaceB' ? pick('full_replaceOther', 'other') : badPhoto || (state!.at === 'done' && state!.says !== 'yes') ? pick('nextPhoto', 'photo') : code ? <Button big onClick={() => from(held)}>{t('retry')}</Button> : <Button big onClick={() => from(held + 1)}>{t('continue')}<ArrowRight size={20} aria-hidden="true" /></Button>}
      {code && !(badPhoto && steps[held] === 'find') ? <Button big variant="outline" onClick={without}>{t('full_without')}</Button> : (code || (state!.at === 'done' && state!.says !== 'yes')) && <Button big variant="outline" onClick={code ? without : () => from(held + 1)}>{t('full_goOn')}</Button>}</>
    : over ? <>{unclear && <Button big onClick={() => setCloser(true)}>{t('compareClosely')}</Button>}{pick('nextPhoto', 'photo', !unclear)}</>
    : photo ? <Button ref={main} data-ask="start-button" data-place="start" big disabled={!usable} onClick={() => start(given!)}>{t('full_go')}<ArrowRight size={20} aria-hidden="true" /></Button> : config.examples && usable && (config.demo || touring || !other || other.isSample) && <Button data-place="example" big variant="light" onClick={load}>{t('useSample')}</Button>

  const spot = (id: StepId, i: number) => {
    const s = states[i], closed = shut(id, plan), got = s.at === 'done' ? s.got : id !== 'find' && face && plan.gets[id] === 'face' ? 'face' : 'photo', met = s.at === 'now' || s.at === 'done' || s.at === 'failed', alone = s.at === 'out' && s.why === 'noPhoto', two = id === 'find' || id === 'match'
    const tone = s.at === 'done' ? s.says : s.at === 'failed' ? 'failed' : '', reading = s.at === 'now' && !s.sending && !(id === 'quality' && plan.quality === 'measure'), wait = (icon: ReactNode) => <span aria-hidden="true" className="waits">{icon}</span>, sign = <ServiceIcon id={serviceOf(id, plan)} className="size-[2.6rem]" />
    const shown = id === 'find' || met || alone ? (got === 'face' ? face : photo) : undefined, points = s.at === 'done' && s.done.result.kind === 'face' ? s.done.result.points : undefined
    if (id === 'find' && !photo && usable) return <div className="view"><div data-ask="file" data-place="file" className="size-full"><DropArea kind="photo" onFiles={f => put(f)} label={t('choosePhoto')} className="h-full" /></div></div>
    if (((closed || s.at === 'out') && !alone && !(id === 'find' && photo)) || (id === 'find' && !photo)) return <div className="view">{wait(closed === 'locked' ? <Lock size={34} strokeWidth={1.6} className="text-quiet" /> : closed || s.at === 'out' ? <Minus size={34} strokeWidth={1.8} className="text-quiet" /> : sign)}</div>
    return <div className={`view ${two ? 'twice' : ''} ${tone}`}>
      <div className="holds-one">{shown ? <Picture key={shown.url} sample={shown} label={t(got === 'face' ? 'faceCrop' : 'photo')} fills={got === 'face' || id === 'match'} now={s.at === 'now'} reading={reading} points={points} onRemove={id === 'find' && !running && last < 0 ? clear : undefined} /> : wait(sign)}</div>
      {id === 'find' && <><ArrowRight size={22} aria-hidden="true" className={`goes ${face ? '' : 'opacity-35'}`} /><div className="holds-one">{face ? <Picture key={face.url} sample={face} label={t('faceCrop')} fills /> : wait(closed ? <Minus size={34} strokeWidth={1.8} className="text-quiet" /> : sign)}</div></>}
      {id === 'match' && <><div className="holds-one">{other ? <Picture key={other.url} sample={other} label={t('secondPhoto')} fills now={s.at === 'now'} reading={reading} onRemove={running ? undefined : drop} /> : running ? wait(sign) : <div data-ask="second-file" data-place="file" className="size-full"><DropArea ask="second-file" narrow kind="photo" onFiles={f => put(f, { where: 'other' })} label={t('full_other')} hint={t('optional')} className="size-full" /></div>}</div>
        {shown && other && <ChessBishop key={tone} className={`stands ${tone ? 'pop' : ''}`} />}</>}
    </div>
  }
  const text = (id: StepId, i: number) => {
    const s = states[i], closed = shut(id, plan), w = words(id, s, plan), service = serviceById(serviceOf(id, plan))!, engine = config.engines[service.id]?.find(e => e[0] === plan.engines[service.id]), down = s.at === 'next' && !closed && status[service.id]
    const got = s.at === 'done' ? s.got : id !== 'find' && plan.gets[id] === 'face' && (face || (states[0].at !== 'failed' && states[0].at !== 'out' && !shut('find', plan))) ? 'face' : 'photo', q = access(service)
    return <div className="said">
      <h2 className="flex items-center gap-3 text-lg leading-tight font-semibold">{s.at === 'now' ? <AtWork className="size-[1.6rem] shrink-0" /> : w.sign ? <Sign tone={w.sign} className="pop size-[1.6rem]" /> : <b aria-hidden="true" className="grid size-[1.6rem] shrink-0 place-items-center rounded-full bg-strong/8 text-sm leading-none">{i + 1}</b>}{title(i)}</h2>
      {s.at !== 'out' && !closed && <p className="mt-1 text-sm text-quiet">{gets(id, got)}{engine && `, ${tx(engine[1])}`}</p>}
      {w.title && s.at !== 'out' ? <div key={w.title} className="rise mt-2.5"><p className="say mb-1 text-2xl leading-tight">{w.title}</p>{s.at === 'done' && <Numbers r={s.done.result} />}</div>
        : closed || s.at === 'out' ? <div className="mt-2 grid justify-items-start gap-3"><p>{t(`full_out_${s.at === 'out' ? s.why : closed!}`)}</p>{closed === 'locked' && !running && (q.can ? <Button variant="light" onClick={() => setAsking(id)}>{t('requestAccess')}</Button> : q.pending && <p className="font-semibold">{t('requested')}</p>)}</div>
        : <p className="mt-2 text-pretty">{id === 'quality' && plan.quality === 'ask' ? t('full_quality_ask', { n: plan.questions.length }) : t(`full_${id}_what`)}</p>}
      {down && <p className={`mt-2 text-sm font-semibold ${down.state === 'down' ? 'text-danger' : ''}`}>{t(down.state === 'down' ? 'isDown' : 'isSlow')}</p>}
    </div>
  }
  return (
    <div className="full flex flex-1 flex-col pb-16">
      <Head service={full} label={over || held >= 0 ? 'howToRead' : 'howItWorks'} busy={running} top={<Button data-place="settings" variant="outline" big aria-haspopup="dialog" onClick={() => setSetting(true)}><Settings2 size={20} aria-hidden="true" />{t('full_settings')}</Button>} />
      <div className="wrap full-page">
        <div ref={top} className="head-room flex min-h-[6.2rem] flex-wrap justify-between gap-x-10 gap-y-4">
          <div data-place={!running && (over || held >= 0) ? 'answer' : undefined} aria-live="polite" className="flex min-w-0 flex-1 basis-[30rem] items-start gap-4">{running ? <AtWork className="size-11 shrink-0" /> : a.sign && <Sign key={a.title} tone={a.sign} className="pop size-11" />}<div key={`${a.title} `} className="rise min-w-0"><h2 className="say mid">{a.title}</h2><p className="mt-1.5 max-w-[80ch] text-lg text-balance text-quiet">{a.body}</p></div></div>
          <div data-next className="flex flex-wrap items-center gap-3 self-end">{actions}{(held >= 0 || over) && <><FullSheet given={given!} states={states} face={face} answer={a} />{!running && <Button data-place="again" variant="quiet" onClick={clear}>{t('startOver')}</Button>}</>}{!running && photo && last < 0 && <Button variant="quiet" onClick={clear}>{t('startOver')}</Button>}</div>
        </div>
        <div ref={board} data-place="board" className="way"><Way answers={states.map(s => (s.at === 'done' ? s.says : s.at === 'failed' ? 'failed' : 'nothing'))} />
          <ol className="steps" aria-label={t('full_steps')}>{steps.map((id, i) => <li key={id} id={`step-${id}`}>{text(id, i)}{spot(id, i)}</li>)}</ol></div>
        {(over || held >= 0) ? <p className="mt-5 text-sm text-quiet">{photo?.example ? t('exampleDone') : <>{t('full_logged')}.</>}</p> : !running && <Purpose id="full-check" wide className="mt-12" />}
      </div>
      {setting && <Settings plan={plan} onSave={p => { setSetting(false); setOwn(p); chain.reset() }} onClose={() => setSetting(false)} />}
      {closer && face && other && <CompareDialog title={t('compareClosely')} a={plan.gets.match === 'face' ? face.url : photo!.url} b={other.url} labelA={t(plan.gets.match === 'face' ? 'faceCrop' : 'photo')} labelB={t('secondPhoto')} onClose={() => setCloser(false)} />}
      {asking && <RequestAccess service={serviceById(serviceOf(asking, plan))!} onClose={() => setAsking(null)} />}
      <DropSign on={over_} />
    </div>
  )
}
