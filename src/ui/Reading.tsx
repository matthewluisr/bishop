import { useEffect, useRef, useState } from 'react'
import { BLUE, canvas, luck, NAVY, PALE, SKY } from '../art/board'
import { useMode } from '../lib/mode'
import { calm } from '../lib/motion'
import { drawWave } from './Wave'

/*
 * An engine at work: a band passes over what's being read, and inside it the picture falls into squares, coarse at the front and finer behind, until it's whole again.
 * It means one thing only: an engine is working right now. Don't use it as decoration.
 */
/** The largest squares, in pixels, in a box as wide as this. The others are a half and a quarter of that. */
export const cellFor = (wide: number) => (wide < 200 ? 12 : 24)
interface Now { on: boolean; toward: 1 | -1; levels: number[] }
interface Props extends Partial<Omit<Now, 'on'>> {
  on: boolean; kind?: 'photo' | 'page' | 'voice'
  /** The picture underneath. Left out for one that's hidden, so nothing of it shows: the squares are made up then. */
  src?: string; /** Where in the picture its middle is, and whether it's shown as in a mirror. */ middle?: number; flip?: boolean
}
/** The color of a made-up square, for a picture that nobody should see. */
export const made = (i: number, j: number) => { const v = 0.5 + 0.3 * Math.sin(i * 0.5 + 1) * Math.cos(j * 0.42 - i * 0.2) + 0.42 * (luck(i, j, 71) - 0.5); return v < 0.3 ? NAVY : v < 0.62 ? BLUE : v < 0.86 ? PALE : '#5b7fd6' }

export function Reading({ on, kind = 'photo', src, middle = 0.5, flip, toward = 1, levels = [] }: Props) {
  const ref = useRef<HTMLCanvasElement>(null), [here, setHere] = useState(on), night = useMode() === 'dark', now = useRef<Now>({ on, toward, levels })
  now.current = { on, toward, levels }
  if (on && !here) setHere(true)
  useEffect(() => { if (on || !here) return; const id = setTimeout(() => setHere(false), calm() ? 0 : 260); return () => clearTimeout(id) }, [on, here])
  useEffect(() => {
    if (!here) return
    const el = ref.current!, x = el.getContext('2d')!, still = calm()
    let img: HTMLImageElement | null = null, w = 0, h = 0, scale = 1, cell = 24, cols = 0, rows = 0, layers: HTMLCanvasElement[] = [], shown = new Int8Array(), frame = 0, last = 0, began = 0, over = 0, live = true
    const place = () => {
      const box = el.parentElement!
      if (box.clientWidth < 8 || box.clientHeight < 8) return
      w = box.clientWidth; h = box.clientHeight; scale = Math.min(devicePixelRatio || 1, 2); el.width = Math.round(w * scale); el.height = Math.round(h * scale); Object.assign(el.style, { width: `${el.width / scale}px`, height: `${el.height / scale}px` })
      cell = cellFor(w); cols = Math.ceil(w / cell); rows = Math.ceil(h / cell); shown = new Int8Array(cols * rows)
      layers = kind === 'photo' || kind === 'page' ? [1, 2, 4].map(n => coarse(cell / n)) : []
    }
    /** The picture in squares of one size, each with the average color of what it stands for. */
    const coarse = (size: number) => {
      const cw = Math.ceil(w / size), ch = Math.ceil(h / size), i = img
      if (!i) return canvas(cw, ch, y => { for (let r = 0; r < ch; r++) for (let c = 0; c < cw; c++) { y.fillStyle = made(c, r); y.fillRect(c, r, 1, 1) } })
      const k = Math.max(w / i.naturalWidth, h / i.naturalHeight), dw = i.naturalWidth * k, dh = i.naturalHeight * k, far = Math.max(1, 2 ** Math.floor(Math.log2(size)))
      let small = canvas(cw * far, ch * far, y => { y.scale(far / size, far / size); y.fillStyle = '#fff'; if (kind === 'page') y.fillRect(0, 0, w, h); if (flip) { y.translate(w, 0); y.scale(-1, 1) } y.drawImage(i, (w - dw) / 2, (h - dh) * middle, dw, dh) })
      for (let f = far; f > 1; f /= 2) { const from = small; small = canvas(from.width / 2, from.height / 2, y => { y.imageSmoothingQuality = 'high'; y.drawImage(from, 0, 0, from.width / 2, from.height / 2) }) }
      return small
    }
    const box = (c: number, r: number, size = cell) => { const l = Math.round(c * size * scale), t = Math.round(r * size * scale); return [l, t, Math.round((c + 1) * size * scale) - l, Math.round((r + 1) * size * scale) - t] as const }
    /** Only squares that change are drawn again. 0 is the picture itself, 1 to 3 are its squares, and 4 and 5 are the light in front. */
    const band = (t: number) => {
      const page = kind === 'page', beat = Math.floor(t * 9), f = still ? 0.62 : ((t * 0.62) % 1.62) - 0.06
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c, u = page ? (r + 0.5) / rows : ((now.current.toward > 0 ? c : cols - 1 - c) + 0.5) / cols, d = f - u + (luck(c, r, 72) - 0.5) * 0.14
        const k = d < 0 || d > 0.52 ? 0 : d < 0.05 ? (luck(c, r, 73 + beat) < 0.3 ? (luck(c, r, 74 + beat) < 0.6 ? 4 : 5) : 1) : d < 0.24 ? 1 : d < 0.4 ? 2 : 3
        if (k === shown[i]) continue
        shown[i] = k; const [l, tp, a, b] = box(c, r)
        x.clearRect(l, tp, a, b)
        if (k > 3) { x.fillStyle = k === 4 ? SKY : BLUE; x.fillRect(l, tp, a, b) } else if (k) { const n = 2 ** (k - 1); x.imageSmoothingEnabled = false; x.drawImage(layers[k - 1], c * n, r * n, n, n, l, tp, a, b) }
      }
    }
    /** The recording itself, with a light running along it. */
    const voice = (t: number) => {
      const f = still ? 0.5 : ((t * 0.5) % 1.4) - 0.2, color = night ? '#ffffff' : '#141414'
      drawWave(x, w, h, scale, now.current.levels, at => { const near = Math.abs(at - f); return near < 0.05 ? SKY : near < 0.13 ? (night ? '#6b8dff' : BLUE) : color })
    }
    const paint = (time: number) => { if (!w) return; const t = (time - began) / 1000; if (kind === 'voice') voice(t); else band(t) }
    /** Done: what's still in squares goes back to the picture. */
    const leave = (time: number) => { over ||= time; const k = (time - over) / 200; for (let i = 0; i < shown.length; i++) if (shown[i] && luck(i, 3, 77) < k) { shown[i] = 0; x.clearRect(...box(i % cols, (i / cols) | 0)) } }
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      if (!now.current.on && layers.length) { leave(time); return }
      if (time - last < 32) return
      last = time; began ||= time; paint(time)
    }
    const size = new ResizeObserver(() => { place(); paint(performance.now()) })
    const load = src ? Object.assign(new Image(), { src }) : null
    ;(load?.decode() ?? Promise.resolve()).then(() => { img = load }, () => {}).then(() => { if (!live) return; size.observe(el.parentElement!); if (!still) frame = requestAnimationFrame(tick) })
    return () => { live = false; cancelAnimationFrame(frame); size.disconnect() }
  }, [here, kind, src, night]) // eslint-disable-line react-hooks/exhaustive-deps
  return here && <i aria-hidden="true" className="reading"><canvas ref={ref} /></i>
}

/** The small version, for a heading or a row: a board of nine squares, and a light that crosses it the way a bishop moves. It stands where the sign of the result will be. */
export const AtWork = ({ large, className = '' }: { large?: boolean; className?: string }) => (
  <svg viewBox="0 0 24 24" width={large ? 48 : 24} height={large ? 48 : 24} shapeRendering="crispEdges" aria-hidden="true" className={`at-work shrink-0 ${className}`}>{Array.from({ length: 9 }, (_, i) => <rect key={i} x={1 + (i % 3) * 8} y={1 + Math.floor(i / 3) * 8} width="6" height="6" className={(i % 3) + Math.floor(i / 3) === 2 ? 'fill-yes' : i % 2 ? 'fill-strong' : 'fill-sky'} style={{ animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.13 - 1.35}s` }} />)}</svg>
)
