import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { onPhone, portraits } from '../../art/samples'
import { matching as says } from '../../data/how'
import { services } from '../../data/services'
import { useI18n } from '../../i18n'
import { useAccess } from '../catalog/find'
import { Button, buttonClass, Segmented } from '../../ui'
import { Still } from '../../ui/Numbers'
import { degrees, learnedFrom, lookAlikes, onScreen, score, which } from './data'
import { Line } from './Line'
import { Stage, type Second } from './stage'
import { Card, Limits, picture, small, Story, useFill } from './Story'
import { least } from './training'

const measured = { again: score(which.first, which.again), other: score(which.first, which.other) }

/** The scale Bishop goes by, in the colors of its answers. */
function Scale() {
  const { num } = useI18n()
  return <div aria-hidden="true" className="num grid w-full content-center rounded-2xl bg-tint px-[8%] text-lg"><div className="flex h-12 gap-1 *:rounded-lg"><i className="grow-[40] bg-no" /><i className="grow-[30] bg-marker" /><i className="grow-[30] bg-yes" /></div><div className="relative mt-2 h-7">{[0, 0.4, 0.7, 1].map(v => <span key={v} className="absolute" style={{ left: `${v * 100}%`, translate: `-${v * 100}%` }}>{num(v, v % 1 ? 2 : 0)}</span>)}</div></div>
}

/** How face matching works, in six steps with one picture that changes along with them, and then something to try. */
export function HowMatching() {
  const { t, tx, num, lang } = useI18n(), fill = useFill(), access = useAccess(), matching = services.find(s => s.id === 'face-matching')!, stage = useRef<Stage>(null)
  const [second, setSecond] = useState<Second>('again'), [angle, setAngle] = useState(degrees(measured.again)), [margin, setMargin] = useState(true)
  const signed = (n: number, digits?: number) => num(n, digits).replace('-', '−')
  const words = () => ({ idPhoto: { en: 'ID photo', id: 'Pasfoto' }[lang], otherDay: { en: 'Another day', id: 'Hari lain' }[lang], score: tx(says.score), size: { en: '112 × 112 dots', id: '112 × 112 titik' }[lang], numbers: { en: '512 numbers', id: '512 angka' }[lang], num: signed })
  const free = (a: number) => { setSecond('free'); setAngle(a) }
  useEffect(() => { stage.current!.say(words()) }, [lang]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current!.turn(second, angle) }, [second, angle])
  const show = (who: 'again' | 'other') => { setSecond(who); setAngle(degrees(measured[who])) }, train = (m: boolean) => { setMargin(m); stage.current!.train(m) }
  const v = { angle: num(Math.round(angle)), score: signed(Math.cos((angle * Math.PI) / 180), 2) }
  const steps = [
    { title: says.ask, body: <><p>{tx(says.ask1)}</p><p>{tx(says.ask2)}</p>{small(tx(says.real))}</> },
    { title: says.straight, body: <><p>{tx(says.straight1)}</p><p>{tx(says.straight2)}</p></> },
    { title: says.numbers, body: <><p>{tx(says.numbers1)}</p><p>{tx(says.numbers2)}</p><p>{tx(says.numbers3)}</p></> },
    { title: says.arrows, body: <><p>{tx(says.arrows1)}</p><p>{tx(says.arrows2)}</p>
      <div className="mt-3 grid gap-5"><Segmented label={tx(says.whose)} value={second} onChange={who => show(who as 'again' | 'other')} options={[['again', tx(says.same)], ['other', tx(says.someone)]]} />
        <label className="grid gap-2 text-base font-semibold">{tx(says.angle)}<input type="range" min={0} max={180} step={1} value={Math.round(angle)} onChange={e => free(+e.target.value)} aria-valuetext={fill(says.angleFree, v)} className="w-full max-w-96 accent-strong" /></label>
        <p role="status" className="min-h-[2lh] text-lg font-semibold">{fill(second === 'again' ? says.angleSame : second === 'other' ? says.angleOther : says.angleFree, v)}</p></div>{small(tx(says.angleHint))}</> },
    { title: says.ball, body: <><p>{tx(says.ball1)}</p><p>{tx(says.ball2)}</p>{small(tx(says.ballHint))}</> },
    { title: says.training, body: <><p>{fill(says.training1, { photos: num(learnedFrom.photos, 1), people: num(learnedFrom.people) })}</p><p>{tx(says.training2)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3"><Segmented label={tx(says.margin)} value={margin ? 'with' : 'without'} onChange={m => train(m === 'with')} options={[['with', tx(says.withIt)], ['without', tx(says.without)]]} /><Button variant="outline" onClick={() => train(margin)}><RotateCcw size={17} strokeWidth={2.2} aria-hidden="true" />{tx(says.again)}</Button></div>
      <p role="status" className="text-lg font-semibold">{fill(says.after, { n: num(least(margin)) })}</p>{small(tx(says.simple))}</> },
  ]
  return (
    <>
      <Story service="face-matching" title={says.title} lead={says.lead} steps={steps} stage={stage} create={el => new Stage(el, words(), free)} />
      <div className="wrap pb-32">
        <section aria-labelledby="how-line" className="anchor flex min-h-[calc(100dvh-var(--barh))] flex-col justify-center border-t border-line py-8"><Line><h2 id="how-line" className="say mid">{tx(says.line)}</h2><p className="mt-5 max-w-[40rem] text-xl leading-relaxed">{tx(says.line1)}</p></Line></section>
        <Limits title={tx(says.limits)} after={access(matching).open && <Link to="/s/face-matching" className={buttonClass('primary', true)}>{t('openService', { service: tx(matching.name) })}</Link>}>
          <Card title={tx(says.alike)} body={fill(says.alike1, { n: num(lookAlikes, 2) })} picture={<>{picture(portraits.sariId)}{picture(portraits.bobTwo)}</>} />
          <Card title={tx(says.screen)} body={fill(says.screen1, { n: num(onScreen, 2) })} picture={<>{picture(portraits.sariId)}{picture(onPhone.url, '28% 50%')}</>} link={<Link to="/docs/spoof-detection" className="textlink">{tx(services.find(s => s.id === 'spoof-detection')!.name)}</Link>} />
          <Card title={tx(says.scale)} body={tx(says.scale1)} picture={<Scale />} link={<Link to="/docs/face-matching" className="textlink">{tx(says.howToRead)}</Link>} />
        </Limits>
      </div>
      <Still />
    </>
  )
}
