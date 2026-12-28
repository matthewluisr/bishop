import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ball, cut, radius, tip } from '../../art/relief'
import type { StepId } from './chain'

export type Answer = 'nothing' | 'yes' | 'look' | 'no' | 'failed'
const inks: Record<Answer, string> = { nothing: '--ink-dull', failed: '--ink-dull', yes: '--ink-yes', look: '--look', no: '--ink-no' }

/** Part of a line, point by point. */
const run = (n: number, at: (t: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => `L${at(i / n).map(v => +v.toFixed(1)).join(' ')}`).join('')
/** Half a turn around the middle of the dial, from left to right. */
const over = (r: (t: number) => number) => (t: number): [number, number] => [50 - r(t) * Math.cos(Math.PI * t), -r(t) * Math.sin(Math.PI * t)]
/** A heartbeat, a hundred high at its peak. */
const beat = (x: number) => [[11, 20, 6], [98, 47, 3.8], [-24, 57, 3.6], [19, 84, 8]].reduce((sum, [high, at, wide]) => sum + high * Math.exp(-(((x - at) / wide) ** 2)), 0)
/** From the logo's units to those of the figures. */
const K = 100 / (120 - ball.at + ball.r)
/** The bishop as one line, with the outline from the logo: up one side, down the other, into the cut on the way and out again, and then once around the ball. */
const bishop = () => {
  const at = (u: number, v: number): [number, number] => [50 + K * u, K * (v - 120)], side = (n: number, from: number, to: number, way: number) => run(n, t => { const v = from + (to - from) * t; return at(way * radius(v), v) })
  let v = tip; while (v + radius(v) < cut.u + cut.v) v += 0.1
  return `${side(150, 120, tip, -1)}${side(30, tip, v, 1)}L${at(cut.u, cut.v).join(' ')}${side(130, v, 120, 1)}M${at(0, ball.at + ball.r).join(' ')}${run(40, t => at(ball.r * Math.sin(2 * Math.PI * t), ball.at + ball.r * Math.cos(2 * Math.PI * t)))}M${at(radius(120), 120).join(' ')}`
}
/** What each step does, as the line draws it: a photo in its frame, a dial, a heartbeat and the bishop. They stand on the line, which is at 0, and are 100 high. Each one says where the line comes to it, and where it goes on. */
const figures: Record<StepId, { from: number; to: number; d: string }> = {
  find: { from: 7, to: 93, d: 'L7 -90C7 -96 11 -100 17 -100L83 -100C89 -100 93 -96 93 -90L93 0L82 0C81 -17 72 -25 58 -27L58 -37C67 -42 71 -51 71 -61C71 -75 62 -84 50 -84C38 -84 29 -75 29 -61C29 -51 33 -42 42 -37L42 -27C28 -25 19 -17 18 0L93 0' },
  quality: { from: -14, to: 114, d: `${run(60, over(() => 64))}${run(140, t => over(u => 50 + 3.4 * Math.cos(30 * Math.PI * u))(1 - t))}L50 0L77 -38L50 0L114 0` },
  live: { from: -6, to: 106, d: run(150, t => { const x = 112 * t - 6; return [x, -beat(x)] }) },
  match: { from: 50 - K * radius(120), to: 50 + K * radius(120), d: bishop() },
}

/**
 * The way through the four steps: one line that comes in at the left edge of the window and leaves it at the right. It goes behind the photos. Where a step still waits for one, there's an empty box with `data-figure`, and the line draws there what that step does before it goes on.
 * It's gray until a step has its answer. Then that part takes the ink of the answer, from left to right, because that's how the check goes.
 */
export function Way({ answers }: { answers: Answer[] }) {
  const ref = useRef<SVGSVGElement>(null), id = useId(), [way, setWay] = useState({ d: '', stops: [] as number[] })
  const draw = () => {
    const el = ref.current!, room = el.getBoundingClientRect(), board = el.parentElement!, view = board.querySelector('.view')?.getBoundingClientRect()
    if (!view || !room.width) return
    const level = view.top - room.top + view.height * 0.76, steps = [...board.querySelectorAll('.steps > li')].map(li => li.getBoundingClientRect())
    let d = `M-4 ${level}`, x = -4
    /** On to the next thing on the way, in calm waves that end where the line is level again. */
    const on = (to: number) => { const wide = to - x, from = x; d += wide < 40 ? `L${to} ${level}` : run(Math.ceil(wide / 5), t => [from + wide * t, level + 4.5 * Math.sin((from + wide * t) / 17) * Math.min(1, 6 * t, 6 * (1 - t))]); x = to }
    for (const e of board.querySelectorAll<HTMLElement>('[data-figure]')) {
      const b = e.getBoundingClientRect(), { from, to, d: figure } = figures[e.dataset.figure as StepId], k = Math.min(view.height * 0.52, 124, (b.width - 8) / 1.28) / 100, left = b.left - room.left + b.width / 2 - 50 * k
      on(left + from * k); d += figure.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${(left + a * k).toFixed(1)} ${(level + b * k).toFixed(1)}`); x = left + to * k
    }
    on(room.width + 4)
    const stops = steps.flatMap(s => [s.left + s.width * 0.12, s.right - s.width * 0.12].map(v => (v - room.left) / room.width))
    setWay(w => (w.d === d ? w : { d, stops }))
  }, now = useRef(draw)
  now.current = draw
  useLayoutEffect(() => now.current())
  useEffect(() => { const size = new ResizeObserver(() => now.current()); size.observe(ref.current!); size.observe(ref.current!.parentElement!); return () => size.disconnect() }, [])
  return <svg ref={ref} aria-hidden="true" className="way-line">
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100%" y2="0">{way.stops.map((at, i) => <stop key={i} offset={at} style={{ stopColor: `var(${inks[answers[i >> 1]]})`, '--late': i % 2 } as CSSProperties} />)}</linearGradient>
    {way.d && <><path d={way.d} pathLength={1} stroke={`url(#${id})`} /><path d={way.d} pathLength={1} /></>}
  </svg>
}
