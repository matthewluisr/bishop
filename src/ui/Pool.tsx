import { useEffect, useRef } from 'react'
import type { Says } from '../art/inks'
import { pool, put } from '../art/pool'
import type { Scene } from '../art/shapes'
import { useMode } from '../lib/mode'

/** A still picture of the two inks, in a box of its own. It's decoration, so it isn't read out. `size` is how high the form is, as a part of the box. */
export function Pool({ scene = 'bishop', says = 'both', apart, size = 0.8, className = '' }: { scene?: Scene; says?: Says; apart?: boolean; size?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), night = useMode() === 'dark'
  useEffect(() => {
    const c = canvas.current!; let latest = 0
    const draw = () => {
      const w = c.clientWidth, h = c.clientHeight, u = Math.min((h / 120) * size, w / 300), gap = apart ? 34 * u : 0, mine = ++latest
      if (w > 8 && h > 8) void pool(w, h, Math.min(devicePixelRatio || 1, 2), { scene, says, ink: [1, 1], night, place: { l: w / 2 - 60 * u - gap, r: w / 2 + 60 * u + gap, y: (h - 116 * u) / 2, u }, rim: [-12, -12, w + 12, h + 12] }, () => mine === latest).then(d => d && mine === latest && put(c, d))
    }, seen = new ResizeObserver(draw)
    seen.observe(c)
    return () => { latest = -1; seen.disconnect() }
  }, [scene, says, apart, size, night])
  return <canvas ref={canvas} aria-hidden="true" className={`pool ${className}`} />
}
