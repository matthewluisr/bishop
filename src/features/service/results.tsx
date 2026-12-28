import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { api, type Answered, type Candidate, type QualityCheck, type RunEvent, type RunResult, type Sample } from '../../api'
import type { ServiceId } from '../../data/services'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { copyText } from '../../lib/copy'
import { smallest, standardOne } from '../../lib/quality'
import { Button, saveCsv, saveFile, ScoreBar, Scored, Sign, useToast, type Tone } from '../../ui'
import { CompareDialog } from './inputs'
import { SendOn } from './SendOn'

const subject: Partial<Record<ServiceId, string>> = { 'face-matching': 'person', 'voice-biometrics': 'speaker', 'signature-biometrics': 'signer' }
/** What the model answered, in the page's language. */
export const answerName = (t: (k: Key) => string, q: Answered, n: string) => (q.kind === 'yesNo' && (n === 'yes' || n === 'no') ? t(`a_${n}`) : n)
/** The lines of a quality check: what was looked at, what was found and, if it isn't good enough, what to do about it. A photo of a face gets other advice than a scan. */
export function useQuality() {
  const { t, tx, num } = useI18n()
  return (checks: QualityCheck[], face: boolean) => checks.map(({ key, pass, detail, asked: q }) => {
    if (!q) return { name: t(`q_${key as 'resolution'}`), short: t(`q_${key as 'resolution'}`), detail, pass, asked: false, fix: pass ? '' : face ? t(`full_fix_${key as 'resolution'}`, { n: smallest('face') }) : t(`q_${key as 'resolution'}_fix`) }
    const top = q.chances.reduce((a, b) => (b.value > a.value ? b : a), q.chances[0]), known = standardOne(q.question)
    return { name: known ? tx(known) : q.question, short: known ? tx(known.name) : q.question, detail: top ? `${answerName(t, q, top.name)} (${num(top.value, 2)})` : t('cannotAnswer'), pass, asked: true, fix: !pass && top && known ? tx(known.fix) : '' }
  })
}
export function useSummary() {
  const { t, num } = useI18n()
  return (id: ServiceId, e: RunEvent): { title: string; body: string; sign?: Tone } => {
    if (e.type === 'progress') return { title: t(e.step), body: t(e.step === 'slow' ? 'slow_body' : 'working') }
    if (e.type === 'failed') return { title: t(`e_${e.code}` as Key), body: t(`e_${e.code}_body` as Key), sign: 'bad' }
    const r = e.result
    switch (r.kind) {
      case 'verdict': {
        const v = r.verdict, named = v === 'match' || v === 'noMatch'
        return { title: t((named ? `v_${v}_${subject[id]}` : `v_${v}`) as Key), body: t(`v_${v}_${r.parts.some(p => p.key === 'mask') ? 'mask_' : ''}body` as Key), sign: v === 'inconclusive' ? 'warn' : ['match', 'real', 'notExplicit', 'authentic'].includes(v) ? 'good' : 'alert' }
      }
      case 'face': return { title: t('faceFound'), body: t('faceFound_body'), sign: 'good' }
      case 'score': return { title: t('voiceScore'), body: t(`voiceScore_${config.voiceLiveEnd ?? 'unproven'}`), sign: 'warn' }
      case 'attributes': return { title: t('attributes_title'), body: t('attributes_body') }
      case 'candidates': return r.items.length ? { title: r.items.length === 1 ? t('candidates_one') : t('candidates_many', { n: r.items.length }), body: t(id === 'voice-identification' ? 'speakers_body' : 'candidates_body'), sign: 'good' } : { title: t('zero'), body: t('zero_body') }
      case 'quality': {
        const ok = r.checks.every(c => c.pass), note = r.note ? ` ${t(`quality_${r.note}`)}` : ''
        // A sharp, bright photo without a face is fine for some things, but not for a face check.
        if (ok && r.note === 'noFace') return { title: t('quality_faceless'), body: t('quality_faceless_body'), sign: 'warn' }
        return { title: t(ok ? 'quality_pass' : 'quality_fail'), body: t(ok ? 'quality_pass_body' : r.face ? 'quality_fail_face' : 'quality_fail_body') + note, sign: ok ? 'good' : 'warn' }
      }
      case 'image': {
        const size = t('cropped_body', { w: num(r.width), h: num(r.height) })
        if (id === 'image-enhancer') return { title: t('enhanced'), body: t('enhanced_body'), sign: 'good' }
        if (id === 'signature-extraction') return { title: t('extracted'), body: `${t('extracted_body')} ${size}`, sign: 'good' }
        if (id === 'sensitive-crop') return { title: t('areaFound'), body: t('areaFound_body'), sign: 'alert' }
        return { title: t('cropped'), body: size, sign: 'good' }
      }
      case 'media': return { title: t('decoded'), body: t(`decoded_${r.media}`), sign: 'good' }
      case 'liveness': return { title: '', body: '', sign: 'good' }
      case 'answers': { const n = r.items.filter(x => x.chances.length || x.rating !== null).length; return { title: n === r.items.length ? t('answered') : n ? t('answeredSome', { n, total: r.items.length }) : t('answeredNone'), body: t(n ? 'answered_body' : 'answeredNone_body') } }
      case 'signed': return { title: t('signed'), body: t('signed_body'), sign: 'good' }
      case 'text': return { title: t('encoded_ready'), body: t('encoded_body', { n: num(r.text.length) }), sign: 'good' }
    }
  }
}

/** A national ID number. The server hands it over only when someone asks, and writes that down. */
function NationalId({ id, c }: { id: ServiceId; c: Candidate }) {
  const { t } = useI18n(), toast = useToast(), [number, setNumber] = useState(''), [busy, setBusy] = useState(false)
  const show = async () => { setBusy(true); try { setNumber(await api.revealId(id, c.ref, c.nationalId!.sealed)) } catch { toast(t('revealFailed')) } setBusy(false) }
  return <span className="flex flex-wrap items-center gap-x-3"><span className="text-sm text-quiet">{t('nationalId')}</span><b className="tracking-wide tabular-nums">{number || `•••• ${c.nationalId!.ending}`}</b>
    <button type="button" disabled={busy} onClick={number ? () => setNumber('') : show} aria-label={`${t(number ? 'hideId' : 'showId')}: ${c.ref}`} className="h-9 textlink">{t(number ? 'hideId' : 'showId')}</button></span>
}

function Candidates({ id, items, sample }: { id: ServiceId; items: Candidate[]; sample?: Sample }) {
  const { t, num } = useI18n(), [open, setOpen] = useState<Candidate | null>(null), title = (c: Candidate) => c.name || c.description || c.ref
  if (!items.length) return null
  return (
    <div>
      <ol className="cascade grid gap-2">{items.map((c, i) => (
        <li key={c.ref} className="flex items-center gap-4 card p-3.5 pr-6">
          {c.photo && sample ? <button type="button" onClick={() => setOpen(c)} aria-label={t('compareWith', { name: title(c) })} className="shrink-0"><img src={c.photo} alt="" className={`h-22 w-18 object-cover hover:brightness-90 photo`} /></button> : <span className="flex size-11 shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-edge ring-inset">{i + 1}</span>}
          <div className="min-w-0 flex-1"><p className="text-lg leading-tight font-semibold break-words">{title(c)}</p>{title(c) !== c.ref && <p className="text-sm text-quiet">{c.ref}</p>}
            {c.nationalId && <NationalId id={id} c={c} />}{!!c.tags?.length && <p className="text-sm">{c.tags.join(', ')}</p>}<ScoreBar score={c.score} className="mt-1.5 h-2.5" /></div>
          <span className="num text-xl font-semibold">{num(c.score, 2)}</span>
        </li>
      ))}</ol>
      <Button variant="outline" className="mt-4" onClick={() => saveCsv('bishop-results.csv', [[t('rank'), t('personRef'), t('description'), t('tags'), t('score')], ...items.map((c, i) => [i + 1, c.ref, c.name ?? c.description ?? '', c.tags?.join('; ') ?? '', c.score])])}><Download size={18} aria-hidden="true" />{t('exportCsv')}</Button>
      {items.some(c => c.nationalId) && <p className="mt-2 text-sm">{t('csvNoIds')}</p>}
      {open?.photo && sample && <CompareDialog title={title(open)} a={sample.url} b={open.photo} labelA={t('photo')} labelB={open.ref} onClose={() => setOpen(null)}><p className="text-lg">{t('score')} <b className="num text-2xl">{num(open.score, 2)}</b></p></CompareDialog>}
    </div>
  )
}

/** Reads Unix seconds, Unix milliseconds or a written date, so people can see when it is. */
const moment = (v: string) => { const n = /^\d{10}$/.test(v) ? +v * 1000 : /^\d{13}$/.test(v) ? +v : /^\d{4}-\d\d-\d\dT/.test(v) ? Date.parse(v) : NaN; return isNaN(n) ? '' : new Date(n).toISOString() }
function Signed({ r }: { r: Extract<RunResult, { kind: 'signed' }> }) {
  const { t, time } = useI18n(), toast = useToast(), [shown, setShown] = useState(false)
  const copy = async (v: string) => toast(t((await copyText(v)) ? 'copied' : 'copyFailed'))
  const rows: [Key, string | null][] = [['signedValue', r.signature], ['signKey', r.signKey], ['secret', r.secret], ['timestamp', r.timestamp], ['expires', r.expires]]
  return <div className="card px-6 py-1">{rows.map(([k, v], i) => {
    const when = k === 'timestamp' || k === 'expires' ? moment(v!) : '', hidden = k === 'secret' && v !== null && !shown
    return <div key={k} className={`flex items-center gap-4 py-3 ${i ? 'border-t border-line' : ''}`}><dl className="min-w-0 flex-1"><dt className="text-sm text-quiet">{t(k)}</dt><dd className={v === null ? 'font-semibold' : 'font-num text-base break-all'}>{v === null ? t('secretKept') : hidden ? '••••••••••••' : v}{when && <span className="block font-sans text-sm">{time(when)}</span>}</dd></dl>
      {k === 'secret' && v !== null && <button type="button" onClick={() => setShown(!shown)} aria-label={`${t(shown ? 'hideId' : 'showId')}: ${t('secret')}`} className="h-11 textlink">{t(shown ? 'hideId' : 'showId')}</button>}
      {v !== null && <button type="button" onClick={() => copy(v)} aria-label={t('copyNamed', { name: t(k) })} title={t('copyValue')} className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-paper"><Copy size={18} /></button>}</div>
  })}</div>
}

/** `pair` leaves out the number, which already stands between the two faces. */
export function ResultBody({ id, result, input, pair }: { id: ServiceId; result: RunResult; input: { a?: Sample }; pair?: boolean }) {
  const { t, num } = useI18n(), quality = useQuality()
  switch (result.kind) {
    case 'verdict': {
      const { score, thresholds: k, parts } = result
      if (score === null && !parts.length) return null
      return (
        <div className="card p-6">
          {score !== null && <><div className="mb-3 flex items-baseline justify-between gap-4"><span className="font-semibold">{t('score')}</span>{!pair && <span className="num text-2xl font-semibold">{num(score, 2)}</span>}</div><ScoreBar score={score} marks={k && [k.unclear, k.match]} />
            {k && <p className="mt-3 font-semibold">{t('bands', { match: num(k.match, 2), unclear: num(k.unclear, 2) })}</p>}</>}
          {parts.length > 0 && <dl className={`grid gap-3 ${score !== null ? 'mt-5' : ''}`}>{parts.map(p => <Scored key={p.key} name={t(`part_${p.key}`)} score={p.value} />)}</dl>}
        </div>
      )
    }
    case 'score': return <div className="card p-6"><div className="mb-3 flex items-baseline justify-between gap-4"><span className="font-semibold">{t('livenessScore')}</span><span className="num text-2xl font-semibold">{num(result.score, 4)}</span></div><ScoreBar score={result.score} />{result.probability !== null && <p className="mt-3 flex justify-between gap-4"><span>{t('probability')}</span><b className="num">{num(result.probability, 4)}</b></p>}</div>
    case 'face': return <div className="flex flex-wrap items-center gap-x-5 gap-y-4 card p-5"><img src={result.url} alt={t('faceCrop')} className="photo h-44 w-34 object-cover" /><div className="grid justify-items-start gap-3"><Button className="whitespace-nowrap" onClick={() => saveFile('face.png', result.url)}><Download size={18} aria-hidden="true" />{t('downloadFace')}</Button><SendOn from={id} input={input.a} url={result.url} change="face" big={false} /></div></div>
    case 'attributes': return <dl className="card px-6 py-2">{result.items.map((x, i) => <div key={x.key} className={`flex flex-wrap items-baseline gap-x-4 py-3 ${i ? 'border-t border-line' : ''}`}><dt className="flex-1">{t(`a_${x.key}` as Key)}</dt><dd className="text-lg font-semibold">{t(`a_${x.value}` as Key)}</dd><dd className="num w-14 text-right text-quiet" aria-label={`${t('confidence')} ${num(x.confidence, 2)}`}>{num(x.confidence, 2)}</dd></div>)}</dl>
    case 'answers': return null // Shown by the page that asked.
    case 'signed': return <Signed r={result} />
    case 'candidates': return <Candidates id={id} items={result.items} sample={input.a?.kind === 'photo' ? input.a : undefined} />
    case 'quality': return <ul className={`cascade grid gap-2 ${result.checks.some(c => c.asked) ? 'xl:grid-cols-2' : ''}`}>
      {result.face && <li className="col-span-full flex items-center gap-4 card p-3 pr-5"><img src={result.face} alt={t('faceCrop')} className="photo h-20 w-auto max-w-40 shrink-0" /><p className="text-pretty">{t('quality_onlyFace')}</p></li>}
      {quality(result.checks, !!result.face).map(c => <li key={c.name} className="flex gap-4 card p-5"><Sign tone={c.pass ? 'good' : 'warn'} className="size-10" /><div className="min-w-0"><p className="text-lg leading-snug font-semibold break-words">{c.asked ? c.name : `${c.name}: ${t(c.pass ? 'pass' : 'fix')}`}</p><p className="text-quiet">{c.detail}{c.fix && <>. <span className="text-ink">{c.fix}</span></>}</p></div></li>)}</ul>
    default: return null
  }
}
