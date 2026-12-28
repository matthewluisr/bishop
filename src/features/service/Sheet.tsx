import { useEffect, useState, type ReactNode } from 'react'
import { Check, Copy, EyeOff, FileText, Printer } from 'lucide-react'
import { createPortal } from 'react-dom'
import type { Answered, RunEvent, RunResult, Sample } from '../../api'
import { config } from '../../config'
import type { Service, ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { copyText } from '../../lib/copy'
import { useMe } from '../../session'
import { Button, Dialog, Logo, Sign, TextArea, TextField } from '../../ui'
import { useSummary } from './results'

type Done = Extract<RunEvent, { type: 'done' }>
interface Props { service: Service; done: Done; files: { a?: Sample; b?: Sample }; /** What the files are called on the page. */ labels: Key[]; engine?: string; /** Other choices that matter for the answer. */ more?: [Key, string][] }
/** What someone may want to keep: an answer. Where a file comes out, they save that instead, and what's hidden on the page doesn't go on paper. */
const keeps = (id: ServiceId, r: RunResult) => ['verdict', 'candidates', 'face', 'score', 'answers', 'quality', 'attributes'].includes(r.kind) || id === 'signature-extraction'
const MOST = 5

/** The answer on one page, to print, save or send. It's made on the person's own computer, and Bishop keeps nothing of it. */
export function Sheet(props: Props) {
  const { t } = useI18n(), [open, setOpen] = useState(false)
  if (!keeps(props.service.id, props.done.result)) return null
  return <><Button big variant="light" data-ask="result-sheet" aria-haspopup="dialog" onClick={() => setOpen(true)}><FileText size={20} aria-hidden="true" />{t('sheet')}</Button>{open && <SheetDialog {...props} onClose={() => setOpen(false)} />}</>
}

function SheetDialog({ onClose, ...props }: Props & { onClose: () => void }) {
  const { t, tx } = useI18n(), { service, done } = props, [ref, setRef] = useState(''), [note, setNote] = useState(''), [copied, setCopied] = useState<boolean | null>(null), says = useSheet(props, ref, note)
  // What a browser suggests as the name of the file.
  useEffect(() => {
    let was = ''
    const day = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: config.timeZone }).format(new Date(done.at)).replace(':', '.'), name = [config.productName, tx(service.name), day, ref.trim()].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, '-')
    const before = () => { was = document.title; document.title = name }, after = () => { if (was) document.title = was; was = '' }
    addEventListener('beforeprint', before); addEventListener('afterprint', after)
    return () => { after(); removeEventListener('beforeprint', before); removeEventListener('afterprint', after) }
  }, [done.at, ref, service, tx])
  useEffect(() => { if (copied !== null) { const id = setTimeout(() => setCopied(null), 2500); return () => clearTimeout(id) } }, [copied])
  const paper = <Paper {...props} says={says} />
  return (
    <Dialog wide title={t('sheet')} onClose={onClose}>
      <div className="grid items-start gap-x-10 gap-y-6 md:grid-cols-[minmax(0,1fr)_17.5rem]">
        <div className="preview lifted rounded-lg">{paper}</div>
        <div className="grid gap-5 max-md:-order-1 md:sticky md:top-0">
          <p>{t('sheetBody')}</p>
          <TextField data-first label={`${t('sheetRef')} (${t('optional')})`} maxLength={60} value={ref} onChange={e => setRef(e.target.value)} />
          <TextArea label={`${t('sheetNote')} (${t('optional')})`} rows={3} maxLength={400} value={note} onChange={e => setNote(e.target.value)} />
          <div className="grid gap-3"><Button big onClick={() => print()}><Printer size={20} aria-hidden="true" />{t('sheetPrint')}</Button>
            <Button big variant="outline" onClick={async () => setCopied(await copyText(says.text))}>{copied ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}{t(copied ? 'copied' : copied === false ? 'copyFailed' : 'sheetCopy')}</Button><span role="status" className="sr-only">{copied !== null && t(copied ? 'copied' : 'copyFailed')}</span></div>
        </div>
      </div>
      {createPortal(<div className="on-print">{paper}</div>, document.body)}
    </Dialog>
  )
}

/** What the model answered, in the page's language. */
export const answerName = (t: (k: Key) => string, q: Answered, n: string) => (q.kind === 'yesNo' && (n === 'yes' || n === 'no') ? t(`a_${n}`) : n)

/** Everything on the sheet that's words, and the same as plain text. */
function useSheet({ service, done, files, labels, engine, more = [] }: Props, ref: string, note: string) {
  const { t, tx, num, time } = useI18n(), me = useMe(), summary = useSummary()(service.id, done), r = done.result
  const names: [string, string][] = [files.a, files.b].flatMap((f, i) => (f ? [[t(labels[i]), f.name]] : []))
  const facts: [string, string][] = [...(engine ? [[t('engine'), engine]] : []), ...more.map(([k, v]) => [t(k), v]), [t('sheetAt'), time(done.at)], [t('sheetBy'), `${me.displayName} (${me.username})${me.department ? `, ${me.department}` : ''}`], ...(ref.trim() ? [[t('sheetRef'), ref.trim()]] : []), ...(note.trim() ? [[t('sheetNote'), note.trim()]] : [])] as [string, string][]
  const found: [string, string][] = r.kind === 'verdict' ? [...(r.score === null ? [] : [[t('score'), num(r.score, 2)]]), ...r.parts.map(p => [t(`part_${p.key}`), num(p.value, 2)])] as [string, string][]
    : r.kind === 'score' ? [[t('livenessScore'), num(r.score, 4)], ...(r.probability === null ? [] : [[t('probability'), num(r.probability, 4)] as [string, string]])]
    : r.kind === 'candidates' ? r.items.slice(0, MOST).map(c => [[c.name || c.description || c.ref, ...(c.name || c.description ? [c.ref] : [])].join(', '), num(c.score, 2)])
    : r.kind === 'attributes' ? r.items.map(x => [t(`a_${x.key}` as Key), `${t(`a_${x.value}` as Key)} (${num(x.confidence, 2)})`])
    : r.kind === 'quality' ? r.checks.map(c => [t(`q_${c.key}`), `${t(c.pass ? 'pass' : 'fix')}${c.detail ? `, ${c.detail}` : ''}`])
    : r.kind === 'answers' ? r.items.map(x => { const best = [...x.chances].sort((a, b) => b.value - a.value)[0]; return [x.question, x.rating !== null ? num(x.rating, 2) : best ? `${answerName(t, x, best.name)} (${num(best.value, 2)})` : t('cannotAnswer')] }) : []
  const rest = r.kind === 'candidates' ? r.items.length - MOST : 0, bands = r.kind === 'verdict' && r.thresholds ? t('bands', { match: num(r.thresholds.match, 2), unclear: num(r.thresholds.unclear, 2) }) : ''
  /** Some sentences on the page only make sense on a screen. */
  const own: Key | '' = r.kind === 'candidates' && r.items.length && service.id !== 'voice-identification' ? 'sheet_candidates' : r.kind === 'face' ? 'sheet_face' : r.kind === 'quality' && !r.checks.every(c => c.pass) ? 'sheet_quality' : r.kind === 'verdict' && r.verdict === 'explicit' ? 'sheet_explicit' : ''
  const body = own ? t(own) : summary.body, tips = r.kind === 'quality' ? r.checks.map(c => (c.pass ? '' : t(`q_${c.key}_fix`))) : []
  const line = ([k, v]: [string, string]) => `${k}${/[?:]$/.test(k) ? '' : ':'} ${v}`
  const text = [`${tx(service.name)}: ${summary.title}`, body, '', ...found.map((x, i) => [line(x), tips[i]].filter(Boolean).join('. ')), ...(rest > 0 ? [t('sheetMore', { n: rest })] : []), ...(bands ? [bands] : []), ...(found.length ? [''] : []), ...names.map(line), ...facts.map(line), '', t('sheetFoot')].join('\n')
  return { title: summary.title, sign: summary.sign, body, names, facts, found, tips, rest, bands, text }
}

function Paper({ service, done, files, says: { title, sign, body, names, facts, found, tips, rest, bands } }: Props & { says: ReturnType<typeof useSheet> }) {
  const { t, tx } = useI18n(), r = done.result, hidden = service.id === 'nudity-detection', made = r.kind === 'face' || r.kind === 'image' ? r.url : ''
  const shot = (key: string, inside: ReactNode, label: string, name?: string) => <figure key={key}><div>{inside}</div><figcaption><b>{label}</b>{name && <span>{name}</span>}</figcaption></figure>
  const shots = [...[files.a, files.b].flatMap((f, i) => (f && f.kind !== 'audio' ? [shot(`${i}`, hidden ? <p><EyeOff aria-hidden="true" />{t('sheetHidden')}</p> : <img src={f.url} alt={names[i][0]} />, ...names[i])] : [])), ...(made ? [shot('made', <img src={made} alt="" />, t(r.kind === 'face' ? 'faceCrop' : 'signature'))] : [])]
  return (
    <article className="paper on-light">
      <header><Logo /><p>{t('sheet')}</p></header>
      <section><p>{tx(service.name)}</p><h1>{sign && <Sign tone={sign} />}<span>{title}</span></h1><p>{body}</p></section>
      <div className={`body ${shots.length ? '' : 'bare'}`}>
        {shots.length > 0 && <div className="shots">{shots}</div>}
        {(found.length > 0 || names.length > shots.length) && <div className="found">
          {shots.length === 0 && names.map(([k, v]) => <p key={k}><b>{k}</b><br />{v}</p>)}
          {r.kind === 'verdict' && r.score !== null && <Scale score={r.score} marks={r.thresholds} label={found[0][0]} value={found[0][1]} />}
          <dl className={r.kind === 'answers' ? 'long' : ''}>{found.slice(r.kind === 'verdict' && r.score !== null ? 1 : 0).map(([k, v], i) => { const c = r.kind === 'candidates' ? r.items[i] : undefined; return <div key={i}>{c?.photo && <img src={c.photo} alt="" />}<dt>{k}{c?.nationalId && <small>{t('nationalId')} •••• {c.nationalId.ending}</small>}{tips[i] && <small>{tips[i]}</small>}</dt><dd className={r.kind === 'verdict' || r.kind === 'score' || r.kind === 'candidates' ? 'num' : ''}>{v}</dd></div> })}</dl>
          {rest > 0 && <p>{t('sheetMore', { n: rest })}</p>}{bands && <p>{bands}</p>}
        </div>}
      </div>
      <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <footer><p>{t('sheetFoot')}</p><p>{t('sheetPrivate')}</p></footer>
    </article>
  )
}

/** Where the score stands, from 0 to 1, and where the answer changes. */
const Scale = ({ score, marks, label, value }: { score: number; marks?: { match: number; unclear: number }; label: string; value: string }) => (
  <div className="scale"><p><b>{label}</b><output className="num">{value}</output></p><div aria-hidden="true"><i style={{ width: `${score * 100}%` }} />{marks && [marks.unclear, marks.match].map(m => <u key={m} style={{ left: `${m * 100}%` }} />)}</div></div>
)
