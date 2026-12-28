import { useState } from 'react'
import { FileText } from 'lucide-react'
import type { RunResult, Sample } from '../../api'
import { config } from '../../config'
import { full } from '../../data/services'
import { useI18n } from '../../i18n'
import { Button, Sign, type Tone } from '../../ui'
import { useQuality } from '../service/results'
import { factLine, PaperFrame, SheetDialog, shot, useFacts } from '../service/Sheet'
import { useGets, useWords } from '.'
import { serviceOf, steps, type Given, type State } from './chain'

interface Props { given: Given; states: State[]; face?: Sample; answer: { sign?: Tone; title: string; body: string } }
/** Every step on one page: what it was given, what it found and the numbers behind it. */
export function FullSheet({ given: { photo, other, plan }, states, face, answer }: Props) {
  const { t, tx, num } = useI18n(), words = useWords(), gets = useGets(), who = useFacts(), quality = useQuality(), [open, setOpen] = useState(false)
  const numbers = (r: RunResult): string[] => (r.kind === 'quality' ? [...quality(r.checks, true).filter(c => c.asked).map(c => `${c.name} ${c.detail}`), quality(r.checks, true).filter(c => !c.asked).map(c => `${c.name} ${c.detail}`).join(', '), ...(r.note === 'noModel' ? [t('quality_noModel')] : [])]
    : r.kind === 'verdict' ? [[...(r.score === null ? [] : [`${t('score')} ${num(r.score, 2)}`]), ...r.parts.map(p => `${t(`part_${p.key}`)} ${num(p.value, 2)}`)].join(', ')] : [])
  const at = states.reduce((last, s) => (s.at === 'done' ? s.done.at : last), new Date().toISOString()), used = !!other && states[steps.length - 1].at === 'done'
  const rows = steps.map((id, i) => {
    const s = states[i], w = words(id, s, plan), service = serviceOf(id, plan), engine = config.engines[service]?.find(e => e[0] === plan.engines[service])
    return { name: `${i + 1}. ${t(`full_${id}`)}`, sign: w.sign, title: w.title || t('full_not'), more: s.at === 'done' ? [...numbers(s.done.result), `${gets(id, s.got)}${engine ? `, ${tx(engine[1])}` : ''}`] : [] }
  })
  const make = (ref: string, note: string) => {
    const facts = who(at, ref, note), names: [string, string][] = [[t('photo'), photo.name], ...(used ? [[t('secondPhoto'), other.name] as [string, string]] : [])]
    const text = [...(photo.example ? [t('sheetExample'), ''] : []), `${tx(full.name)}: ${answer.title}`, answer.body, '', ...rows.map(r => [factLine([r.name, r.title]), ...r.more].join('. ')), '', ...names.map(factLine), ...facts.map(factLine), '', t('sheetFoot')].join('\n')
    return { text, paper: (
      <PaperFrame name={tx(full.name)} sign={answer.sign} title={answer.title} body={answer.body} facts={facts} example={photo.example}>
        <div className="body bare"><div className="shots low">{shot('a', <img src={photo.url} alt="" />, t('photo'), photo.name)}{face && shot('face', <img src={face.url} alt="" />, t('faceCrop'))}{used && shot('b', <img src={other.url} alt="" />, t('secondPhoto'), other.name)}</div>
          <div className="found"><dl>{rows.map(r => <div key={r.name}><dt>{r.name}{r.more.map(m => <small key={m}>{m}</small>)}</dt><dd className="signed">{r.sign && <Sign tone={r.sign} />}{r.title}</dd></div>)}</dl></div></div>
      </PaperFrame>
    ) }
  }
  return <><Button data-ask="result-sheet" data-place="sheet" big variant="light" aria-haspopup="dialog" onClick={() => setOpen(true)}><FileText size={20} aria-hidden="true" />{t('sheet')}</Button>{open && <SheetDialog name={tx(full.name)} at={at} make={make} onClose={() => setOpen(false)} />}</>
}
