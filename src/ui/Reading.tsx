import { useEffect, useRef, useState } from 'react'
import { calm } from '../lib/motion'

/*
 * An engine at work. Over a photo or a page passes one thin line, and the picture itself stays as it is. A recording swells, and a bar fills like a channel.
 * It means one thing only: an engine is working right now. Don't use it as decoration.
 */
interface Now { levels: number[]; progress: number }
export function Reading({ on, kind = 'picture', levels = [], progress = 0 }: Partial<Now> & { on: boolean; kind?: 'picture' | 'voice' | 'bar' }) {
  const ref = useRef<HTMLCanvasElement>(null), [here, setHere] = useState(on), now = useRef<Now>({ levels, progress })
  now.current = { levels, progress }
  if (on && !here) setHere(true)
  useEffect(() => { if (on || !here) return; const id = setTimeout(() => setHere(false), calm() ? 0 : 380); return () => clearTimeout(id) }, [on, here])
  useEffect(() => {
    if (!here || kind === 'picture') return
    const canvas = ref.current!, x = canvas.getContext('2d')!, still = calm()
    let at = now.current.progress, frame = 0, last = 0, began = 0
    const place = () => { const scale = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(canvas.clientWidth * scale); canvas.height = Math.round(canvas.clientHeight * scale) }
    const style = getComputedStyle(canvas), [one, two, line] = ['--one', '--two', '--edge'].map(n => style.getPropertyValue(n).trim())
    /** The recording itself. A swell runs through it, and where that has been, one ink turns into the other. */
    const voice = (t: number) => {
      const { levels } = now.current, n = levels.length || 1, { width: w, height: h } = canvas, f = still ? 0.5 : ((t * 0.42) % 1.5) - 0.25, wide = (w / n) * 0.56
      const g = x.createLinearGradient((f - 0.22) * w, 0, (f + 0.22) * w, 0); g.addColorStop(0, two); g.addColorStop(0.5, one); g.addColorStop(1, line)
      x.clearRect(0, 0, w, h); x.fillStyle = g; x.beginPath()
      levels.forEach((v, i) => { const u = (i + 0.5) / n, tall = Math.max(wide, v * h * (0.8 + 0.2 * Math.exp(-(((u - f) / 0.14) ** 2)))); x.roundRect(u * w - wide / 2, (h - tall) / 2, wide, tall, wide / 2) })
      x.fill()
    }
    /** A channel that fills. The ink is brightest where it's just arriving, and its edge is round, like water in a groove. */
    const bar = (t: number) => {
      at += (now.current.progress - at) * (still ? 1 : 0.16)
      const { width: w, height: h } = canvas, end = at * w, long = Math.min(w * 0.5, h * 26), g = x.createLinearGradient(end - long, 0, end, 0), glow = still ? 0.7 : 0.62 + 0.2 * Math.sin(t * 3)
      g.addColorStop(0, 'transparent'); g.addColorStop(0.55, one); g.addColorStop(1, two)
      x.clearRect(0, 0, w, h); x.globalAlpha = glow + 0.18; x.fillStyle = g; x.beginPath(); x.roundRect(Math.max(0, end - long), 0, Math.min(end, long), h, h / 2); x.fill()
    }
    const paint = (time: number) => { const t = (time - began) / 1000; if (kind === 'voice') voice(t); else bar(t) }
    const tick = (time: number) => { frame = requestAnimationFrame(tick); if (time - last < 30) return; last = time; began ||= time; paint(time) }
    const size = new ResizeObserver(() => { place(); paint(performance.now()) })
    size.observe(canvas); if (!still) frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); size.disconnect() }
  }, [here, kind])
  return here && <i aria-hidden="true" className={`reading ${on ? '' : 'over'}`}>{kind === 'picture' ? <span /> : <canvas ref={ref} />}</i>
}

/** The small version, for a heading or a row: two drops that go around each other. It stands where the sign of the result will be. */
export const AtWork = ({ className = 'size-[1.4em]' }: { className?: string }) => (
  <svg viewBox="0 0 30 30" aria-hidden="true" className={`at-work shrink-0 ${className}`}>{[0, 180].map(a => <path key={a} transform={`rotate(${a} 15 15)`} className={a ? 'fill-two' : 'fill-one'} d="M15.6 2.4c3.9 0 6.6 2.7 6.6 6.1 0 3.6-2.9 5.3-5.6 6.1-3.3 1-6.4 1.6-8.7 6.2-.9 1.7-3.1 1.4-3.9-.6C1 12.6 5.8 2.4 15.6 2.4Z" />)}</svg>
)
