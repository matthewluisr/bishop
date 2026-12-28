import { useEffect, useRef, useState } from 'react'
import { calm } from '../lib/motion'

/*
 * An engine at work: a printer's screen of dots, with light passing through it.
 * It's printed twice, once in each answer color. The two drift apart while the answer isn't known, and turn white where they line up.
 * Dots mean one thing only: an engine is working right now. Don't use them as decoration.
 */
const TAU = Math.PI * 2, GAP = 8.5, MOST = 2200 // Pixels between dots, and the most dots at once. A larger photo gets larger dots, not more.
const limit = (x: number) => Math.max(0, Math.min(1, x)), ease = (from: number, to: number, x: number) => { const k = limit((x - from) / (to - from)); return k * k * (3 - 2 * k) }
/** Fades toward the sides, so the light has no hard edge. */
const inside = (u: number, v: number) => ease(0, 0.09, u) * ease(0, 0.09, 1 - u) * ease(0, 0.07, v) * ease(0, 0.07, 1 - v)

/** How bright a spot is, from 0 to 1. `u` runs from 0 to 1 across, `v` from 0 to 1 down, and `t` is in seconds. */
type Light = (u: number, v: number, t: number, more: { levels: number[]; at: number; width: number }) => number
const lights = {
  /** Folds of light that travel toward the answer. */
  photo: (u, v, t) => {
    const w = u * 0.8 + v * 0.6 + 0.16 * Math.sin(2.4 * v * Math.PI + t * 0.8) + 0.09 * Math.sin(3.6 * u * Math.PI - t * 0.6)
    return ease(0.32, 1, 0.5 + 0.5 * Math.cos(TAU * (w * 1.05 - t * 0.42))) * (0.62 + 0.38 * Math.cos(TAU * (w * 3.1 - t * 0.7))) * inside(u, v)
  },
  /** One band that reads the page from top to bottom, again and again. */
  page: (u, v, t) => {
    const d = v - ((t * 0.42) % 1.4) + 0.12
    return Math.exp(-((d / (d > 0 ? 0.045 : 0.24)) ** 2)) * (0.66 + 0.34 * Math.sin(TAU * (u * 2.1 + v * 3 - t * 1.1))) * inside(u, 0.5)
  },
  /** The recording itself, with light running along it. */
  voice: (u, v, t, { levels }) => {
    const x = u * (levels.length - 1), i = Math.floor(x), a = levels[i] ?? 0, tall = a + ((levels[i + 1] ?? a) - a) * (x - i)
    return ease(0, 0.2, tall * (0.86 + 0.14 * Math.sin(TAU * (u * 3 - t * 1.2))) + 0.06 - Math.abs(v - 0.5) * 2) * (0.34 + 0.66 * (0.5 + 0.5 * Math.cos(TAU * (u * 1.25 - t * 0.6)))) * ease(0, 0.03, u) * ease(0, 0.03, 1 - u)
  },
  /** A progress bar. What's done is steady and white, and the engine is where the colors part. Nothing shows past it. */
  bar: (u, v, t, { at, width }) => {
    const d = ((u - at) * width) / 70, wave = 0.5 + 0.5 * Math.cos(TAU * ((u * width) / 190 - v * 0.2 - t * 0.9))
    return u > at ? 0 : Math.max(0.5 + 0.3 * wave, Math.exp(-d * d) * (0.35 + 0.65 * wave))
  },
} satisfies Record<string, Light>

interface Props { on: boolean; kind?: keyof typeof lights; /** Which way the answer is: 1 is to the right. */ toward?: 1 | -1; levels?: number[]; /** From 0 to 1, for `bar`. */ progress?: number; className?: string }
export function Dots({ on, kind = 'photo', toward = 1, levels = [], progress = 0, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null), [here, setHere] = useState(on), now = useRef({ on, toward, levels, progress })
  now.current = { on, toward, levels, progress }
  if (on && !here) setHere(true)
  useEffect(() => { if (!on && calm()) setHere(false) }, [on])
  useEffect(() => {
    if (!here) return
    const canvas = ref.current!, ctx = canvas.getContext('2d')!, css = getComputedStyle(canvas), inks = ['--yes-lit', '--no-lit'].map(k => css.getPropertyValue(k)), still = calm(), light: Light = lights[kind], turn = kind === 'bar' ? 0 : -0.3
    let spots = new Float32Array(), width = 0, height = 0, scale = 1, coarse = 1, every = 30, gap = GAP, at = now.current.progress, frame = 0, seen = 0, last = 0, began = 0, ended = 0, pace = 17
    const place = () => {
      width = canvas.clientWidth; height = canvas.clientHeight; scale = Math.min(devicePixelRatio, 2); canvas.width = width * scale; canvas.height = height * scale
      gap = coarse * Math.max(GAP, Math.sqrt((width * height) / 0.866 / MOST))
      const list: number[] = [], n = Math.ceil(Math.hypot(width, height) / 2 / gap) + 1, cos = Math.cos(turn), sin = Math.sin(turn)
      for (let j = -Math.ceil(n / 0.866); j * 0.866 <= n; j++) for (let i = -n; i <= n; i++) {
        const a = (i + (j & 1) / 2) * gap, b = j * gap * 0.866, x = width / 2 + a * cos - b * sin, y = height / 2 + a * sin + b * cos
        if (x > 0 && x < width && y > 0 && y < height) list.push(x, y)
      }
      spots = new Float32Array(list)
    }
    const draw = (time: number, grown: number, loose: number) => {
      const { toward, levels, progress } = now.current, t = time / 1000
      at += (progress - at) * (still ? 1 : 0.16)
      ctx.setTransform(scale, 0, 0, scale, 0, 0); ctx.clearRect(0, 0, width, height); ctx.globalCompositeOperation = 'lighter'
      inks.forEach((ink, k) => {
        const side = k ? -1 : 1
        ctx.fillStyle = ink; ctx.beginPath()
        for (let i = 0; i < spots.length; i += 2) {
          const x = spots[i], y = spots[i + 1], u = toward > 0 ? x / width : 1 - x / width, v = y / height, r = gap * 0.47 * Math.sqrt(light(u, v, t + side * 0.09, { levels, at, width }) * grown)
          if (r < 0.45) continue
          const apart = side * loose * (kind === 'bar' ? 2.2 * Math.exp(-((((u - at) * width) / 70) ** 2)) : 0.6 + 1.3 * Math.sin(5 * u + 3 * v + t * 1.1))
          ctx.moveTo(x + apart + r, y - apart / 2); ctx.arc(x + apart, y - apart / 2, r, 0, TAU)
        }
        ctx.fill()
      })
    }
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      // A computer that can't keep up gets fewer, larger dots, so its buttons still answer quickly.
      if (seen) pace += (Math.min(time - seen, 100) - pace) * 0.05
      seen = time
      if (pace > 26 && coarse < 1.9) { coarse *= 1.4; every = 45; pace = 17; place() }
      if (time - last < every) return
      last = time
      began ||= time
      if (now.current.on) ended = 0; else ended ||= time
      const leaving = ended && (time - ended) / 340
      if (leaving > 1) { cancelAnimationFrame(frame); setHere(false); return }
      draw(time, ease(0, 420, time - began) * (1 - leaving), 1 - limit(leaving * 1.5))
    }
    const size = new ResizeObserver(() => { place(); if (still) draw(1400, 1, 1) })
    size.observe(canvas)
    if (!still) frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); size.disconnect() }
  }, [here, kind])
  return here && <i aria-hidden="true" className={`dots ${kind} ${on ? '' : 'over'} ${className}`}><canvas ref={ref} /></i>
}

const ring = [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos((i * TAU) / 6) * 13, Math.sin((i * TAU) / 6) * 13])]
/** The small version, for a heading or a row. It stands where the sign of the result will be. */
export const AtWork = ({ className = 'size-[1.4em]' }: { className?: string }) => (
  <svg viewBox="-20 -20 40 40" aria-hidden="true" className={`at-work shrink-0 ${className}`}>
    {['fill-yes', 'fill-no'].map((ink, k) => <g key={ink} className={ink} transform={`translate(${k ? 1.3 : -1.3} 0)`}>{ring.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5.2" style={{ animationDelay: `${i * -0.2}s` }} />)}</g>)}
  </svg>
)
