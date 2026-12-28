import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { spoofing as says } from '../../../data/how'
import { services, type ServiceId } from '../../../data/services'
import { useI18n } from '../../../i18n'
import { Button, buttonClass } from '../../../ui'
import { Still } from '../../../ui/Numbers'
import { useAccess } from '../../catalog/find'
import { Card, Limits, small, Story, useFill } from '../Story'
import { ACROSS, copies, EACH, NX, PHOTOS, SQUARES } from './data'
import { chance, everyKind, isCopy, lean, learn, personOf } from './learn'
import { HER, Stage } from './stage'
import { Unseen } from './Unseen'

const seven = [0, 1, 2, 3, 4, 5, 6], add = learn(everyKind, HER), hers = Array.from({ length: PHOTOS }, (_, i) => i).filter(i => personOf(i) === HER), right = hers.filter(i => lean(add, i) > 0 === isCopy(i)).length
const answers = seven.map(i => chance(lean(add, HER * EACH + (i ? 5 + i : 3))))
const cell = (i: number) => ({ backgroundImage: `url(${copies})`, backgroundSize: `${ACROSS * 100}% auto`, backgroundPosition: `${((i % ACROSS) / (ACROSS - 1)) * 100}% ${i < ACROSS ? 3 : 97}%` })
/** Squares worth a look: which photo, and which square of it. */
const spots = [['glasses', 0, 13 * NX + 11], ['hair', 0, 5 * NX + 12], ['hand', 1, 22 * NX + 2], ['phone', 1, 33 * NX + 15], ['room', 1, 3 * NX + 27]] as const

/** How spoof detection works, in six steps with one picture that changes along with them, and then something to try. */
export function HowSpoof() {
  const { t, tx, num, lang } = useI18n(), fill = useFill(), access = useAccess(), of = (id: ServiceId) => services.find(s => s.id === id)!, service = of('spoof-detection'), stage = useRef<Stage>(null)
  const [photo, setPhoto] = useState(1), [done, setDone] = useState(false), [alike, setAlike] = useState(0), [at, setAt] = useState(0)
  const words = () => ({ live: tx(says.names[0]), copy: tx(says.names[1]), score: (n: number) => fill(says.toId, { n: num(n, 2) }), num, isLive: tx(says.isLive), isCopy: tx(says.isCopy), newOne: tx(says.newOne), cutoff: tx(says.cutoff) })
  useEffect(() => { stage.current!.say(words()) }, [lang]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current!.choose(photo) }, [photo])
  const steps = [
    { title: says.ask, body: <><p>{tx(says.ask1)}</p><p>{tx(says.ask2)}</p>{small(tx(says.real))}</> },
    { title: says.squares, body: <><p>{fill(says.squares1, { n: num(SQUARES) })}</p><p>{tx(says.squares2)}</p></> },
    { title: says.colors, body: <><p>{tx(says.colors1)}</p><p>{tx(says.colors2)}</p></> },
    { title: says.pick, body: <><p>{tx(says.pick1)}</p><div className="mt-3 grid gap-3"><p aria-hidden="true" className="text-base font-semibold">{tx(says.spots)}</p><div role="group" aria-label={tx(says.spots)} className="flex flex-wrap gap-2">{spots.map(([name, p, s]) => <Button key={name} variant="outline" onClick={() => stage.current!.compare(p, s)}>{tx(says[name])}</Button>)}</div></div><p role="status" className="text-lg font-semibold">{at === 3 && fill(says.similar, { n: num(alike), all: num(SQUARES * 2) })}</p></> },
    { title: says.learn, body: <><p>{tx(says.learn1)}</p><p>{tx(says.learn2)}</p><div className="mt-3"><Button variant="outline" onClick={() => { setDone(false); stage.current!.train() }}><RotateCcw size={17} strokeWidth={2.2} aria-hidden="true" />{tx(says.again)}</Button></div>
      <p role="status" className="text-lg font-semibold">{at === 4 && (done ? fill(right === hers.length ? says.learnedAll : says.learned, { n: num(right), all: num(hers.length) }) : tx(says.learning))}</p>{small(tx(says.learn3))}</> },
    { title: says.vote, body: <><p>{tx(says.vote1)}</p><div role="group" aria-label={tx(says.which)} className="mt-3 flex flex-wrap gap-2">{seven.map(i => <button key={i} type="button" aria-pressed={i === photo} aria-label={tx(says.names[i])} title={tx(says.names[i])} onClick={() => setPhoto(i)} className={`aspect-5/6 w-[clamp(2.9rem,3.2vw,4.4rem)] rounded-xl ${i === photo ? 'ring-[3px] ring-strong' : 'opacity-60 hover:opacity-100 focus-visible:opacity-100'}`} style={cell(i)} />)}</div>
      <p role="status" className="text-lg font-semibold">{tx(says.names[photo])}. {fill(says.result, { n: num(answers[photo], 2) })}</p>{small(tx(says.vote2))}</> },
  ]
  const more = (id: ServiceId) => <Link to={`/docs/${id}`} className="textlink">{tx(of(id).name)}</Link>
  const show = (i: number, extra = '') => <div key={i} aria-hidden="true" className={`h-full flex-1 rounded-2xl ${extra}`} style={{ ...cell(i), backgroundSize: `${ACROSS * 100}% auto`, backgroundPositionY: i < ACROSS ? '14%' : '84%' }} />
  return (
    <>
      <Story service="spoof-detection" title={says.title} lead={says.lead} steps={steps} stage={stage} create={el => new Stage(el, words(), () => setDone(true), setAlike)} onStep={n => { setAt(n); if (n !== 4) setDone(false) }} />
      <div className="wrap pb-32">
        <section aria-labelledby="how-unseen" className="anchor flex min-h-[calc(100dvh-var(--barh))] flex-col justify-center border-t border-line py-8"><Unseen><h2 id="how-unseen" className="say mid">{tx(says.unseen)}</h2><div className="mt-[clamp(.8rem,2.4vh,1.25rem)] grid max-w-[44rem] gap-3 text-xl leading-relaxed"><p>{tx(says.unseen1)}</p><p>{tx(says.unseen2)}</p></div></Unseen></section>
        <Limits title={tx(says.limits)} after={access(service).open && <Link to="/s/spoof-detection" className={buttonClass('primary', true)}>{t('openService', { service: tx(service.name) })}</Link>}>
          <Card title={tx(says.who)} body={tx(says.who1)} picture={[5, 7].map(i => show(i))} link={more('face-matching')} />
          <Card title={tx(says.inject)} body={tx(says.inject1)} picture={<div aria-hidden="true" className="num grid flex-1 place-items-center rounded-2xl bg-tint text-[clamp(.8rem,1.05vw,1.3rem)] leading-[1.3] tracking-[.12em] text-no">{'01101001 11010010\n10010110 00101101\n11100010 01011011\n00110101 10100110'.split('\n').map(l => <span key={l} className="block">{l}</span>)}</div>} link={more('deepfake-detection')} />
          <Card title={tx(says.poor)} body={tx(says.poor1)} picture={<div aria-hidden="true" className="flex-1 overflow-hidden rounded-2xl">{show(0, 'scale-110 blur-[5px] brightness-50')}</div>} link={more('image-quality-check')} />
        </Limits>
      </div>
      <Still />
    </>
  )
}
