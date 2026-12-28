import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { matching as says } from '../../data/how'
import { useI18n } from '../../i18n'
import { calm } from '../../lib/motion'
import { Sign } from '../../ui'
import { ALL, EACH, everyone, PEOPLE, personOf, score } from './data'

/** One photo from the sheet, as the background of whatever stands there. */
const cut = (i: number) => ({ backgroundImage: `url(${everyone})`, backgroundSize: `${PEOPLE * 100}%`, backgroundPosition: `${((i % EACH) / (EACH - 1)) * 100}% ${(personOf(i) / (PEOPLE - 1)) * 100}%` })
const numbers = Array.from({ length: ALL }, (_, i) => i)
/** The best score of two different people and the worst of the same one, over all 36 photos. Any line in between makes no mistakes. */
const range = (() => { let from = 0, to = 1; for (const a of numbers) for (const b of numbers) if (a !== b) { const s = score(a, b); if (personOf(a) === personOf(b)) to = Math.min(to, s); else from = Math.max(from, s) } return { from: Math.floor(from * 100 + 1) / 100, to: Math.floor(to * 100) / 100 } })()

interface Place { x: number; y: number }
const against = (who: number) => numbers.filter(i => i !== who).map(i => ({ i, s: score(who, i), same: personOf(i) === personOf(who) }))
/** Each photo stands at its score, as low as there's room for it. */
function stack(list: ReturnType<typeof against>, w: number, size: number) {
  const at = new Map<number, Place>(), step = size + 4; let high = size
  if (w) for (const { i, s } of [...list].sort((a, b) => b.s - a.s)) {
    const x = Math.max(0, s) * w, near = [...at.values()].filter(p => Math.abs(p.x - x) < step), y = [0, ...near.map(p => p.y + step)].sort((a, b) => a - b).find(y => near.every(p => Math.abs(p.y - y) >= step))!
    at.set(i, { x, y }); high = Math.max(high, y + size)
  }
  return { at, high }
}

/** The largest photos with which even the highest pile isn't higher than `most`. The box is always as high as that pile, so nothing below it moves when someone picks another photo. */
function roomFor(w: number, rem: number, most: number) {
  for (let size = Math.round(rem * 3.4); ; size -= 2) { const high = Math.max(...numbers.map(i => stack(against(i), w, size).high)); if (high <= most || size <= rem * 1.65) return { w, size, high } }
}

/** Every photo at its score against one of them, and a line to draw between “the same person” and “someone else”. */
export function Line({ children }: { children: ReactNode }) {
  const { tx, num } = useI18n(), [who, setWho] = useState(0), [line, setLine] = useState(0.6), box = useRef<HTMLDivElement>(null), [room, setRoom] = useState({ w: 0, size: 36, high: 0 })
  const fill = (text: { en: string; id: string }, v: Record<string, string | number>) => tx(text).replace(/\{(\w+)\}/g, (_, k) => String(v[k]))
  useLayoutEffect(() => {
    const el = box.current!, fit = () => setRoom(roomFor(el.clientWidth, parseFloat(getComputedStyle(document.documentElement).fontSize), innerHeight * 0.36)), watch = new ResizeObserver(fit)
    fit(); watch.observe(el); addEventListener('resize', fit)
    return () => { watch.disconnect(); removeEventListener('resize', fit) }
  }, [])
  const list = useMemo(() => against(who), [who]), spots = useMemo(() => stack(list, room.w, room.size), [list, room])
  const mine = list.filter(p => p.same), rest = list.filter(p => !p.same), known = mine.filter(p => p.s >= line).length, wrong = rest.filter(p => p.s >= line).length, missed = mine.length - known
  const verdict = missed ? tx(says.tooHigh) : wrong ? tx(says.tooLow) : line >= range.from && line <= range.to ? fill(says.fine, { from: num(range.from, 2), to: num(range.to, 2) }) : tx(says.fineHere)
  const name = (i: number) => fill(says.photoIs, { who: personOf(i) + 1, n: (i % EACH) + 1 })
  return (
    <div>
      <div className="mb-[clamp(1.6rem,4vh,3.5rem)] grid gap-x-[var(--col)] gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>{children}</div>
        <div className="flex items-end gap-x-[clamp(1.5rem,2.5vw,3.5rem)]">
          <div className="shrink-0"><p className="mb-3 font-semibold">{tx(says.compared)}</p><div role="img" aria-label={name(who)} className="aspect-square w-[clamp(9rem,11vw,16rem)] rounded-3xl" style={cut(who)} /></div>
          <div role="status" className="grid min-w-0 flex-1 gap-2.5 text-lg leading-snug">
            <p className="flex gap-3"><Sign tone={missed ? 'alert' : 'good'} />{fill(says.inSame, { n: num(known), all: num(mine.length) })}</p>
            <p className="flex gap-3"><Sign tone={wrong ? 'alert' : 'good'} />{fill(says.inOther, { n: num(wrong), all: num(rest.length) })}</p>
            <p className="mt-1 min-h-[3lh] font-semibold">{verdict}</p>
          </div>
        </div>
      </div>
      <div className="px-6"><div ref={box} className="relative" style={{ height: room.high }}>
          <i aria-hidden="true" className="pointer-events-none absolute inset-y-0 -right-6 rounded-l-none rounded-2xl bg-yes/9" style={{ left: `${line * 100}%` }} />
          {room.w > 0 && numbers.map(i => { const p = list.find(l => l.i === i), at = spots.at.get(i); if (!p || !at) return null
            const inside = p.s >= line, right = inside === p.same
            return <button key={i} type="button" title={`${name(i)}: ${num(p.s, 2)}`} aria-label={fill(says.photoScore, { who: personOf(i) + 1, n: (i % EACH) + 1, score: num(p.s, 2) })} onClick={() => setWho(i)}
              className={`absolute bottom-0 left-0 rounded-[.55rem] hover:z-10 focus-visible:z-10 ${calm() ? '' : 'transition-[translate,opacity,box-shadow] duration-500'} ${right ? (inside ? 'opacity-100 ring-[3px] ring-yes' : 'opacity-45 hover:opacity-100 focus-visible:opacity-100') : 'opacity-100 ring-[3px] ring-no'}`}
              style={{ width: room.size, height: room.size, translate: `${at.x - room.size / 2}px ${-at.y}px`, ...cut(i) }} /> })}
          <i aria-hidden="true" className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-strong" style={{ left: `${line * 100}%` }} />
        </div>
        <div aria-hidden="true" className="relative mt-2 h-6 text-sm text-quiet tabular-nums">{[0, 0.2, 0.4, 0.6, 0.8, 1].map(v => <span key={v} className="absolute top-1 -translate-x-1/2" style={{ left: `${v * 100}%` }}>{num(v, 1)}</span>)}</div>
        <div className="relative"><input type="range" min={0} max={1} step={0.01} value={line} onChange={e => setLine(+e.target.value)} aria-label={tx(says.threshold)} aria-valuetext={num(line, 2)} className="on-axis block" />
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-strong px-3 py-1 font-semibold whitespace-nowrap text-ground tabular-nums" style={line > 0.6 ? { right: `calc(${(1 - line) * 100}% + 26px)` } : { left: `calc(${line * 100}% + 26px)` }}>{tx(says.threshold)} {num(line, 2)}</span></div>
        <p aria-hidden="true" className="mt-1.5 text-right text-sm text-quiet">{tx(says.score)}</p></div>
    </div>
  )
}
