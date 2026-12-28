import { useLayoutEffect, useRef } from 'react'
import { useMode } from '../lib/mode'

/** Stands in for a recording whose own levels aren't known. */
export const levels = Array.from({ length: 56 }, (_, i) => Math.max(0.06, Math.abs(Math.sin(i * 0.47) * Math.sin(i * 0.13 + 0.5)) * (0.65 + 0.35 * Math.sin(i * 2.1))))

/** Draws a recording in columns of squares, on both sides of the middle. `color` goes by how far along a column is, from 0 to 1. */
export function drawWave(x: CanvasRenderingContext2D, w: number, h: number, scale: number, levels: number[], color: (at: number) => string) {
  const n = levels.length || 1, size = Math.max(6, Math.round(w / 64)), cols = Math.floor(w / size), half = Math.floor(h / size / 2), gap = Math.max(1, Math.round(scale)), left = (w - (cols - 1 + (cols % 2)) * size) / 2
  x.clearRect(0, 0, w * scale + 1, h * scale + 1)
  for (let c = 0; c < cols; c += 2) {
    const at = (c + 0.5) / cols, p = at * (n - 1), k = Math.floor(p), a = levels[k] ?? 0, tall = Math.max(1, Math.round((a + ((levels[k + 1] ?? a) - a) * (p - k)) * half)), l = Math.round((left + c * size) * scale), wide = Math.round((left + (c + 1) * size) * scale) - l
    x.fillStyle = color(at)
    for (let j = -tall; j < tall; j++) { const t = Math.round((h / 2 + j * size) * scale); x.fillRect(l, t, wide, Math.round((h / 2 + (j + 1) * size) * scale) - t - gap) }
  }
}

/** A recording at rest. What hasn't been played yet is paler. */
export function Wave({ levels: list = levels, played = 1, className = '' }: { levels?: number[]; played?: number; className?: string }) {
  const box = useRef<HTMLSpanElement>(null), night = useMode() === 'dark'
  useLayoutEffect(() => {
    const el = box.current!, c = el.firstElementChild as HTMLCanvasElement
    const draw = () => {
      const w = el.clientWidth, h = el.clientHeight, scale = Math.min(devicePixelRatio || 1, 2)
      if (!w || !h) return
      c.width = Math.round(w * scale); c.height = Math.round(h * scale); Object.assign(c.style, { width: `${c.width / scale}px`, height: `${c.height / scale}px` })
      const css = getComputedStyle(el), strong = css.getPropertyValue('--strong').trim(), edge = css.getPropertyValue('--edge').trim()
      drawWave(c.getContext('2d')!, w, h, scale, list, at => (at <= played ? strong : edge))
    }
    const size = new ResizeObserver(draw)
    draw(); size.observe(el)
    return () => size.disconnect()
  }, [list, played, night])
  return <span ref={box} aria-hidden="true" className={`relative block overflow-hidden ${className}`}><canvas className="absolute top-0 left-0" /></span>
}
