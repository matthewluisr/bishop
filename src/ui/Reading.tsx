import { useEffect, useRef, useState } from 'react'
import { inks } from '../art/stage'
import { calm } from '../lib/calm'
import { useMode } from '../lib/mode'

/*
 * An engine at work: a fine double line passes over what's being read, and leaves it as it is. A recording runs past the engine as waves.
 * It means one thing only: an engine is working right now. Don't use it as decoration.
 */
interface Props { on: boolean; kind?: 'photo' | 'voice'; /** Which way the answer is. */ toward?: 1 | -1; levels?: number[] }
export function Reading({ on, kind = 'photo', toward = 1, levels }: Props) {
  const [here, setHere] = useState(on)
  if (on && !here) setHere(true)
  useEffect(() => { if (on || !here) return; const id = setTimeout(() => setHere(false), calm() ? 0 : 320); return () => clearTimeout(id) }, [on, here])
  return here && <i aria-hidden="true" className={`reading ${on ? '' : 'over'} ${toward < 0 ? 'back' : ''}`}>{kind === 'voice' ? <Strands levels={levels ?? []} /> : <i className="line" />}</i>
}

/** How loud it is at every place, from 0 to 1, as fine lines that cross each other. `at` moves them along. */
const strand = (levels: number[], n: number, w: number, h: number, at = 0) => {
  const last = Math.max(1, levels.length - 1), loud = (p: number) => { const i = Math.min(last - 1, p | 0), t = p - i, k = t * t * (3 - 2 * t); return (levels[i] ?? 0) * (1 - k) + (levels[i + 1] ?? levels[i] ?? 0) * k }
  return Array.from({ length: Math.ceil(w / 3) + 1 }, (_, i): [number, number] => { const x = i * 3; return [x, h / 2 + (0.8 + loud((x / w) * last) * (h / 2 - 1.6)) * Math.sin(x * 0.085 + n * 1.256 - at)] })
}
/** A recording, before and after an engine listens to it. What has been played is stronger. */
export function Wave({ levels = [], className, played = 1 }: { levels?: number[]; className?: string; played?: number }) {
  const d = Array.from({ length: 5 }, (_, n) => `M${strand(levels, n, 640, 120).map(([x, y]) => `${x} ${y.toFixed(1)}`).join('L')}`).join('')
  return <svg viewBox="0 0 640 120" preserveAspectRatio="none" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.1}><path d={d} opacity={0.36} vectorEffect="non-scaling-stroke" /><path d={d} vectorEffect="non-scaling-stroke" style={{ clipPath: `inset(0 ${(1 - played) * 100}% 0 0)` }} /></svg>
}
/** The same lines, running past the engine. */
function Strands({ levels }: { levels: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null), mode = useMode()
  useEffect(() => {
    const c = ref.current!, x = c.getContext('2d')!, scale = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, { left, middle, turn, right } = inks(), ink = x.createLinearGradient(0, 0, w, 0)
    c.width = Math.round(w * scale); c.height = Math.round(h * scale)
    for (const [at, of] of [[0, left], [0.38, middle], [0.68, turn], [1, right]] as const) ink.addColorStop(at, `rgb(${of.join()})`)
    let frame = 0
    const paint = (time: number) => {
      x.setTransform(scale, 0, 0, scale, 0, 0); x.clearRect(0, 0, w, h); x.strokeStyle = ink; x.lineWidth = 1.2
      for (let n = 0; n < 5; n++) { x.beginPath(); for (const [px, py] of strand(levels, n, w, h, (time / 1000) * 5)) x.lineTo(px, py); x.stroke() }
      if (!calm()) frame = requestAnimationFrame(paint)
    }
    paint(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [levels, mode])
  return <canvas ref={ref} />
}

/** The small version, for a heading or a row: five lines that swell one after another. It stands where the sign of the result will be. */
export const AtWork = ({ className = 'size-[1.4em]' }: { className?: string }) => (
  <svg viewBox="-3 -3 30 30" fill="none" stroke="url(#inks)" strokeLinecap="round" aria-hidden="true" className={`at-work shrink-0 ${className}`}>{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M1 ${2 + i * 5}c3.7-2.6 7.3-2.6 11 0s7.3 2.6 11 0`} style={{ animationDelay: `${i * 0.16 - 1.4}s` }} />)}</svg>
)
