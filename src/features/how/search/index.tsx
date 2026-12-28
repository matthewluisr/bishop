import { useEffect, useRef, useState } from 'react'
import { Shuffle } from 'lucide-react'
import { Link } from 'react-router'
import { searching as says } from '../../../data/how'
import { services } from '../../../data/services'
import { useI18n } from '../../../i18n'
import { Button, buttonClass, Segmented } from '../../../ui'
import { Still } from '../../../ui/Numbers'
import { useAccess } from '../../catalog/find'
import alike from '../people/alike.webp'
import { Card, Limits, small, Story, useFill } from '../Story'
import { asked, ASKED, averaged, COLS, CUTOFF, digitsAsked, digitsOf, file, ON_FILE, own, ranked, scores } from './data'
import { Size } from './Size'
import { Stage } from './stage'
import { DOTS } from './walk'

const six = Array.from({ length: ASKED }, (_, i) => i)
/** The open model's score for the two people on the card about look-alikes. */
const twoAlike = 0.83

/** A few lines of someone's numbers. */
const Numbers = ({ of, tone }: { of: Uint8Array; tone: string }) => <p className={`num flex-1 self-center text-center text-[clamp(.8rem,1.05vw,1.3rem)] leading-[1.3] tracking-[.12em] ${tone}`}>{Array.from({ length: 7 }, (_, r) => <span key={r} className="block">{[...of.subarray(r * 11, r * 11 + 11)].join('')}</span>)}</p>

/** How face search works, in six steps with one picture that changes along with them, and then something to try. */
export function HowSearch() {
  const { t, tx, num, lang } = useI18n(), fill = useFill(), access = useAccess(), service = services.find(s => s.id === 'face-search-inhouse')!, stage = useRef<Stage>(null)
  const [who, setWho] = useState(5), [known, setKnown] = useState(true), [looked, setLooked] = useState(0)
  const words = () => ({ photo: tx(says.photo), file: tx(says.onFile), numbers: tx(says.numbers), cutoff: tx(says.cutoff), looked: (n: number, all: number) => fill(says.seen, { n: num(n), all: num(all) }), num })
  useEffect(() => { stage.current!.say(words()) }, [lang]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current!.ask(who) }, [who])
  useEffect(() => { stage.current!.enrolled(known) }, [known])
  const list = ranked[who].filter(i => known || i !== own[who]), s = scores[who], above = list.filter(i => s[i] >= CUTOFF).length, next = num(s[ranked[who].find(i => i !== own[who])!], 2)
  const people = <div role="group" aria-label={tx(says.who)} className="flex flex-wrap gap-2">{six.map(i => <button key={i} type="button" aria-pressed={i === who} aria-label={fill(says.person, { n: i + 1 })} title={fill(says.person, { n: i + 1 })} onClick={() => setWho(i)}
    className={`size-[clamp(3.2rem,3.6vw,5rem)] rounded-2xl bg-no-repeat ${i === who ? 'ring-[3px] ring-no' : 'opacity-60 hover:opacity-100 focus-visible:opacity-100'}`} style={{ backgroundImage: `url(${asked})`, backgroundSize: '330%', backgroundPosition: `${(((i % 3) + 0.5) * 1.1 - 0.5) / 2.3 * 100}% ${i < 3 ? 10 : 78}%` }} />)}</div>
  const steps = [
    { title: says.ask, body: <><p>{tx(says.ask1)}</p><p>{tx(says.ask2)}</p>{small(tx(says.real))}</> },
    { title: says.file, body: <><p>{tx(says.file1)}</p><p>{fill(says.file2, { one: num(averaged.one, 2), five: num(averaged.five, 2) })}</p></> },
    { title: says.asked, body: <><p>{tx(says.asked1)}</p><p>{tx(says.asked2)}</p></> },
    { title: says.compare, body: <><p>{tx(says.compare1)}</p><p>{tx(says.compare2)}</p><div className="mt-3 grid gap-4"><p aria-hidden="true" className="text-base font-semibold">{tx(says.who)}</p>{people}</div><p role="status" className="min-h-[2lh] text-lg font-semibold">{fill(says.first, { a: num(s[own[who]], 2), b: next })}</p></> },
    { title: says.many, body: <><p>{tx(says.many1)}</p><p>{tx(says.many2)}</p><div className="mt-3"><Button variant="outline" onClick={() => stage.current!.look()}><Shuffle size={17} strokeWidth={2.2} aria-hidden="true" />{tx(says.elsewhere)}</Button></div>
      <p role="status" className="sr-only">{looked ? fill(says.looked, { n: num(looked), all: num(DOTS) }) : ''}</p>{small(tx(says.many3))}</> },
    { title: says.few, body: <><p>{fill(says.few1, { cutoff: num(CUTOFF, 2) })}</p><div className="mt-3 grid gap-4">{people}<Segmented label={tx(says.known)} value={known ? 'on' : 'off'} onChange={k => setKnown(k === 'on')} options={[['on', tx(says.isOn)], ['off', tx(says.isOff)]]} /></div>
      <p role="status" className="min-h-[2lh] text-lg font-semibold">{known ? tx(above > 1 ? says.both : says.right) : fill(above ? says.wrong : says.nobody, { b: next })}</p>{small(tx(says.few2))}</> },
  ]
  return (
    <>
      <Story service="face-search-inhouse" title={says.title} lead={says.lead} steps={steps} stage={stage} create={el => new Stage(el, words(), setLooked)} />
      <div className="wrap pb-32">
        <section aria-labelledby="how-size" className="anchor flex min-h-[calc(100dvh-var(--barh))] flex-col justify-center border-t border-line py-8"><Size><h2 id="how-size" className="say mid">{tx(says.size)}</h2><div className="mt-[clamp(.8rem,2.4vh,1.25rem)] grid max-w-[44rem] gap-3 text-xl leading-relaxed"><p>{tx(says.size1)}</p><p>{tx(says.size2)}</p></div></Size></section>
        <Limits title={tx(says.limits)} after={access(service).open && <Link to="/s/face-search-inhouse" className={buttonClass('primary', true)}>{t('openService', { service: tx(service.name) })}</Link>}>
          <Card title={tx(says.absent)} body={tx(says.absent1)} picture={<div aria-hidden="true" className="h-full flex-1 rounded-2xl opacity-35" style={{ backgroundImage: `url(${file})`, backgroundSize: `${(COLS / 6) * 100}% auto`, backgroundPosition: `0 ${(ON_FILE / COLS) * 2}%` }} />} />
          <Card title={tx(says.alike)} body={fill(says.alike1, { n: num(twoAlike, 2) })} picture={[0, 100].map(x => <div key={x} aria-hidden="true" className="h-full flex-1 rounded-2xl" style={{ backgroundImage: `url(${alike})`, backgroundSize: '200% auto', backgroundPosition: `${x}% 22%` }} />)} />
          <Card title={tx(says.model)} body={tx(says.model1)} picture={<div aria-hidden="true" className="flex flex-1 items-center rounded-2xl bg-tint px-4"><Numbers of={digitsOf(own[5])} tone="text-yes" /><span className="say text-4xl text-quiet">≠</span><Numbers of={digitsAsked(2)} tone="text-no" /></div>} />
        </Limits>
      </div>
      <Still />
    </>
  )
}
