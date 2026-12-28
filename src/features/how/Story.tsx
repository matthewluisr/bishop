import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { common } from '../../data/how'
import type { ServiceId, Text } from '../../data/services'
import { useI18n } from '../../i18n'
import { useMode } from '../../lib/mode'
import { glideTo } from '../../lib/motion'
import { useStill } from '../../lib/still'
import { useTitle } from '../../lib/title'
import { Follow } from '../../ui'
import type { Scene } from './scene'

export const small = (text: string) => <p className="text-base text-quiet">{text}</p>
/** Puts numbers and names where a text has {n} and the like. */
export function useFill() { const { tx } = useI18n(); return (text: Text, v: Record<string, string | number>) => tx(text).replace(/\{(\w+)\}/g, (_, k) => String(v[k])) }

interface Props<S extends Scene> { service: ServiceId; title: Text; lead: Text; steps: { title: Text; body: ReactNode }[]; /** Makes the picture. It's kept in `stage`. */ create: (canvas: HTMLCanvasElement) => S; stage: RefObject<S | null>; /** Hears which step is shown. */ onStep?: (n: number) => void }
/** An explanation in steps, with one picture beside them that changes along. */
export function Story<S extends Scene>({ service, title, lead, steps, create, stage, onStep }: Props<S>) {
  const { t, tx } = useI18n(), fill = useFill(), night = useMode() === 'dark', still = useStill()
  const canvas = useRef<HTMLCanvasElement>(null), rooms = useRef<(HTMLElement | null)[]>([]), [at, setAt] = useState(0), jumping = useRef(false), held = useRef(false), [grab, setGrab] = useState(false)
  useTitle(tx(title))
  useLayoutEffect(() => {
    const el = canvas.current!, s = (stage.current = create(el)), size = new ResizeObserver(() => s.fit()), seen = new IntersectionObserver(l => s.move({ seen: l.at(-1)!.isIntersecting }))
    s.mode(night); s.fit(); size.observe(el); seen.observe(el)
    return () => { s.stop(); size.disconnect(); seen.disconnect() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current!.mode(night) }, [night]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current!.move({ still }) }, [still]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current!.to(at); setGrab(stage.current!.draggable); onStep?.(at) }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  // The step in the middle of the window is the one that's shown.
  useEffect(() => {
    const watch = new IntersectionObserver(l => { for (const e of l) if (e.isIntersecting && !jumping.current) setAt(rooms.current.indexOf(e.target as HTMLElement)) }, { rootMargin: '-50% 0px -50% 0px' })
    rooms.current.forEach(s => s && watch.observe(s))
    return () => watch.disconnect()
  }, [])
  const jump = (n: number) => { jumping.current = true; setAt(n); glideTo(rooms.current[n]!, () => { jumping.current = false; rooms.current[n]!.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true }) }) }
  const drag = (e: PointerEvent<HTMLCanvasElement>) => { if (held.current || stage.current!.follows) stage.current!.drag(e.nativeEvent) }
  return (
    <div className="how">
      <div className="min-w-0">{steps.map(({ title: name, body }, n) => n
        ? <section key={n} ref={el => { rooms.current[n] = el }} aria-labelledby={`how-${n}`} className="room anchor"><p aria-hidden="true" className="num mb-3 text-2xl text-quiet">{n + 1}</p><h2 id={`how-${n}`} tabIndex={-1} className="say mid outline-none">{tx(name)}</h2><div className="mt-5 grid max-w-[34rem] gap-4 text-xl leading-relaxed">{body}</div></section>
        : <section key={n} ref={el => { rooms.current[0] = el }} aria-labelledby="how-0" className="room anchor first">
            <Link to={`/docs/${service}`} className="mb-7 inline-flex min-h-11 w-fit items-center gap-2 font-semibold hover:underline"><ArrowLeft size={18} strokeWidth={2.2} aria-hidden="true" />{t('docs')}</Link>
            <h1 tabIndex={-1} className="say title outline-none">{tx(title)}</h1><p className="mt-4 max-w-[34rem] text-2xl leading-snug">{tx(lead)}</p>
            <div className="mt-[clamp(2rem,6vh,4rem)] grid max-w-[34rem] gap-4 text-xl leading-relaxed"><h2 id="how-0" className="say text-2xl">{tx(name)}</h2>{body}</div>
          </section>)}
      </div>
      <div className="show"><div>
        <canvas ref={canvas} aria-hidden="true" className={grab ? 'cursor-grab touch-pan-y active:cursor-grabbing' : ''} onPointerDown={e => { if (!stage.current!.draggable) return; held.current = true; e.currentTarget.setPointerCapture(e.pointerId); drag(e) }} onPointerMove={drag} onPointerUp={() => { held.current = false }} onPointerCancel={() => { held.current = false }} />
        <Follow as="nav" hover rest plate="rounded-full bg-tint" aria-label={tx(common.steps)} className="flex">{steps.map(({ title: name }, n) => <button key={n} type="button" data-stop aria-current={n === at ? 'step' : undefined} aria-label={fill(common.go, { n: n + 1, title: tx(name) })} title={tx(name)} onClick={() => jump(n)} className={`num grid size-10 place-items-center rounded-full text-lg ${n === at ? 'font-semibold text-strong' : 'text-quiet hover:text-strong'}`}>{n + 1}</button>)}</Follow>
      </div></div>
    </div>
  )
}

/** What an answer doesn't say: a few cards below the story, each with a picture. */
export function Limits({ title, children, after }: { title: string; children: ReactNode; after?: ReactNode }) {
  return <section aria-labelledby="how-limits" className="limits mt-[clamp(5rem,12vh,9rem)]"><h2 id="how-limits" className="say mid">{title}</h2><ul className="mt-[clamp(2rem,5vh,3.5rem)] grid gap-x-[clamp(2rem,3.5vw,5rem)] gap-y-12 md:grid-cols-3">{children}</ul>{after && <div className="mt-14">{after}</div>}</section>
}
export function Card({ title, body, picture, link }: { title: string; body: string; picture: ReactNode; link?: ReactNode }) {
  return <li className="flex flex-col"><div className="mb-5 flex h-[clamp(9rem,13vw,16rem)] gap-1.5">{picture}</div><h3 className="say text-2xl">{title}</h3><p className="mt-2 text-lg leading-relaxed">{body}</p>{link && <p className="mt-3">{link}</p>}</li>
}
export const picture = (src: string, at = '50% 20%') => <img src={src} alt="" className="h-full min-w-0 flex-1 rounded-2xl object-cover" style={{ objectPosition: at }} />
