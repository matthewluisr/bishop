import { useEffect, useRef, useState } from 'react'
import { blank, blue, clamp, draw, gray, here as fontHere, luck, orange, photo, ready, step, TALL, type Cells, type Grid } from '../art/numbers'
import { useMode } from '../lib/mode'
import { calm } from '../lib/motion'

/*
 * An engine at work: a band passes over what's being read, and inside it you see the digits the engine sees.
 * It means one thing only: an engine is working right now. Don't use it as decoration.
 */
const MOST = 2600 // Cells at once. A larger photo gets larger ones, not more.
const spare = document.createElement('canvas')
/** A color from the stylesheet as three numbers. The canvas writes it out in full, because a build shortens it (`#fff`). */
const parts = (color: string) => { const x = spare.getContext('2d')!; x.fillStyle = color.trim(); return x.fillStyle.match(/[\da-f]{2}/g)!.map(v => parseInt(v, 16)) }
/** Covers what's underneath with the page's color, wherever `on` says so. */
function cover(x: CanvasRenderingContext2D, g: Grid, on: Uint8Array, paper: number[]) {
  spare.width = g.cols; spare.height = g.rows
  const s = spare.getContext('2d')!, d = new ImageData(g.cols, g.rows)
  for (let q = 0; q < on.length; q++) if (on[q]) d.data.set([paper[0], paper[1], paper[2], 255], q * 4)
  s.putImageData(d, 0, 0); x.save(); x.imageSmoothingEnabled = false; x.globalCompositeOperation = 'destination-over'; x.drawImage(spare, 0, 0, g.cols * g.cw, g.rows * g.ch); x.restore()
}

interface Now { on: boolean; toward: 1 | -1; levels: number[]; progress: number }
interface Props extends Partial<Omit<Now, 'on'>> {
  on: boolean; kind?: 'photo' | 'page' | 'voice' | 'bar'
  /** The picture underneath. Left out for one that's hidden, so nothing of it shows: the digits are made up then. */
  src?: string; /** Where in the picture its middle is, and whether it's shown as in a mirror. */ middle?: number; flip?: boolean
}
export function Reading({ on, kind = 'photo', src, middle = 0.5, flip, toward = 1, levels = [], progress = 0 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null), [here, setHere] = useState(on), night = useMode() === 'dark' && kind !== 'page' /* Paper is white in both modes. */, now = useRef<Now>({ on, toward, levels, progress })
  now.current = { on, toward, levels, progress }
  if (on && !here) setHere(true)
  useEffect(() => { if (on || !here) return; const id = setTimeout(() => setHere(false), calm() ? 0 : 320); return () => clearTimeout(id) }, [on, here])
  useEffect(() => {
    if (!here) return
    const canvas = ref.current!, x = canvas.getContext('2d')!, still = calm(), side = night ? 'dark' : 'light', paper = kind === 'page' ? [255, 255, 255] : parts(getComputedStyle(canvas).getPropertyValue('--paper')), rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    let img: HTMLImageElement | null = null, g: Grid | null = null, all = blank(0), out = blank(0), shown = new Uint8Array(), at = now.current.progress, frame = 0, seen = 0, last = 0, began = 0, pace = 17, coarse = 1, every = 32, live = true
    const place = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(devicePixelRatio || 1, 2)
      if (w < 8 || h < 8) return
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale)
      const cw = Math.max(5, Math.round(scale * coarse * Math.max(rem * 0.375, kind === 'bar' ? 0 : Math.sqrt((w * h) / TALL / MOST)))), ch = Math.round(cw * TALL), cols = Math.ceil(canvas.width / cw), rows = Math.ceil(canvas.height / ch)
      g = { cols, rows, cw, ch, scale }; out = blank(cols * rows); shown = new Uint8Array(cols * rows); all = numbers(g, w, h)
    }
    const numbers = (g: Grid, w: number, h: number): Cells => {
      if (kind === 'voice' || kind === 'bar') return blank(g.cols * g.rows)
      const i = img
      if (i) try {
        const k = Math.max(w / i.naturalWidth, h / i.naturalHeight), dw = i.naturalWidth * k, dh = i.naturalHeight * k, gw = (g.cols * g.cw) / g.scale, gh = (g.rows * g.ch) / g.scale
        return photo(g, x => { if (flip) { x.translate(w / gw, 0); x.scale(-1, 1) } x.drawImage(i, (w - dw) / 2 / gw, ((h - dh) * middle) / gh, dw / gw, dh / gh) }, night)
      } catch { /* A picture that can't be read gets the same as a hidden one. */ }
      const c = blank(g.cols * g.rows), ink = gray[side]
      for (let q = 0; q < c.ink.length; q++) { const u = (q % g.cols) / g.cols, v = ((q / g.cols) | 0) / g.rows, a = 0.34 + 0.3 * Math.sin(u * 7 + 1) * Math.cos(v * 9 - u * 4) + 0.16 * luck(q); c.ink[q] = clamp(a, 0.1, 0.9); c.rgb.set(ink(0.35 + a * 0.5), q * 3) }
      return c
    }
    /** Which cells the band covers, `t` seconds in. Its edges break up into cells. */
    const band = (g: Grid, t: number) => {
      const { toward } = now.current, page = kind === 'page', size = page ? 0.34 : 0.46, f = still ? 0.72 : ((t * (page ? 0.36 : 0.44)) % (1 + size + 0.16)) - 0.08
      for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) {
        const q = j * g.cols + i, d = page ? (j + 0.5) / g.rows : ((toward > 0 ? i : g.cols - 1 - i) + 0.5) / g.cols, far = f - d
        const k = step(-0.02, 0.05, far) * (1 - step(size - 0.12, size, far))
        shown[q] = k > 0.02 && k > luck(q * 7) * 0.96 ? 1 : 0
        out.ink[q] = shown[q] ? all.ink[q] : 0
      }
      out.rgb = all.rgb; const lead = Math.floor(t * 22)
      draw(x, g, out, { stir: still ? undefined : q => { const i = q % g.cols, j = (q / g.cols) | 0, d = page ? j / g.rows : (toward > 0 ? i : g.cols - 1 - i) / g.cols, near = 1 - clamp((f - d) / 0.12); return near > 0 ? (luck(q * 5 + lead * 131) - 0.5) * 9 * near : 0 } })
      cover(x, g, shown, paper)
    }
    /** The recording itself, in columns of digits, with a light running along it. Both answers are still open, so it has both colors. */
    const voice = (g: Grid, t: number) => {
      const { levels } = now.current, n = levels.length || 1, f = still ? 0.5 : (t * 0.42) % 1.5 - 0.25
      out.ink.fill(0)
      for (let i = 0; i < g.cols; i += 2) {
        const u = (i + 0.5) / g.cols, p = u * (n - 1), k0 = Math.floor(p), a = levels[k0] ?? 0, tall = a + ((levels[k0 + 1] ?? a) - a) * (p - k0), near = Math.exp(-(((u - f) / 0.17) ** 2))
        for (let j = 0; j < g.rows; j++) {
          const v = Math.abs((j + 0.5) / g.rows - 0.5) * 2, k = clamp((Math.max(tall, 1.4 / g.rows) - v) * g.rows * 0.5 + 0.5), q = j * g.cols + i
          if (k < 0.05) continue
          const deep = 1 - v / Math.max(tall, 0.02), ink = k * (0.3 + 0.45 * step(-0.1, 0.8, deep) + 0.25 * near)
          out.ink[q] = ink; out.rgb.set((near < 0.25 ? gray : u < f ? blue : orange)[side](night ? 0.55 - deep * 0.3 : 0.3 + deep * 0.4), q * 3)
        }
      }
      const beat = Math.floor(t * 22); draw(x, g, out, { stir: still ? undefined : q => { const near = Math.exp(-((((q % g.cols) / g.cols - f) / 0.12) ** 2)); return near > 0.2 ? (luck(q * 5 + beat * 131) - 0.5) * 6 * near : 0 } })
    }
    /** A progress bar. The digits run where the engine is, and are gone again behind it. */
    const bar = (g: Grid, t: number) => {
      at += (now.current.progress - at) * (still ? 1 : 0.16)
      const ink = night ? 16 : 255, beat = Math.floor(t * 20), room = (g.cols * g.cw) / g.scale
      for (let q = 0; q < out.ink.length; q++) { const d = (at - ((q % g.cols) + 1) / g.cols) * room; out.ink[q] = d < 0 ? 0 : 0.95 * Math.exp(-((d / 190) ** 2)); out.rgb.fill(ink, q * 3, q * 3 + 3) }
      draw(x, g, out, { stir: still ? undefined : q => (luck(q * 5 + beat * 131) - 0.5) * 11 })
    }
    const paint = (time: number) => { if (!g || !fontHere) return; const t = (time - began) / 1000; if (kind === 'voice') voice(g, t); else if (kind === 'bar') bar(g, t); else band(g, t) }
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      // A computer that can't keep up gets fewer, larger digits, so its buttons still answer quickly.
      if (seen) pace += (Math.min(time - seen, 100) - pace) * 0.05
      seen = time
      if (pace > 28 && coarse < 1.9) { coarse *= 1.35; every = 48; pace = 17; place() }
      if (time - last < every) return
      last = time; began ||= time; paint(time)
    }
    const size = new ResizeObserver(() => { place(); paint(performance.now()) })
    const go = () => { if (!live) return; size.observe(canvas); if (!still) frame = requestAnimationFrame(tick) }
    const load = src ? Object.assign(new Image(), { src }) : null
    Promise.all([ready, load?.decode().then(() => { img = load }, () => {})]).then(go)
    return () => { live = false; cancelAnimationFrame(frame); size.disconnect() }
  }, [here, kind, src, night]) // eslint-disable-line react-hooks/exhaustive-deps
  return here && <i aria-hidden="true" className={`reading ${on ? '' : 'over'}`}><canvas ref={ref} /></i>
}

/** The small version, for a heading or a row: nine cells of a table, two faces with the piece between them. It stands where the sign of the result will be. */
export const AtWork = ({ className = 'size-[1.4em]' }: { className?: string }) => (
  <svg viewBox="0 0 30 30" aria-hidden="true" className={`at-work shrink-0 ${className}`}>{Array.from({ length: 9 }, (_, i) => <rect key={i} x={1 + (i % 3) * 10} y={1 + Math.floor(i / 3) * 10} width="8" height="8" rx="1.8" className={['fill-yes', 'fill-strong', 'fill-no'][i % 3]} style={{ animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.13 - 1.35}s` }} />)}</svg>
)
