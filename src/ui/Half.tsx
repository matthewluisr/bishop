import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { main, Outline, Waves, write } from '../art/field'
import { blue, clamp, colorOf, gray, orange, Slate, step, type Grid } from '../art/numbers'
import { bishop } from '../art/scenes'
import { useMode } from '../lib/mode'
import { calm } from '../lib/motion'

/** What the faces say: nothing yet, yes, or no. When an answer is unclear they stay gray, and the space between them turns yellow. */
export type Says = 'nothing' | 'yes' | 'no'
const inks = { nothing: gray, yes: blue, no: orange }

/** The part of a face between a photo and its profile. It takes the color of the answer, from the top down. */
function Strip({ side, says }: { side: 'l' | 'r'; says: Says }) {
  const canvas = useRef<HTMLCanvasElement>(null), night = useMode() === 'dark', mode = night ? 'dark' : 'light', want = useRef(says), now = useRef<{ g: Grid; slate: Slate; outline: Outline; strength: Float32Array; color: Uint32Array; says: Says } | null>(null)
  want.current = says
  /** Shows the answer up to a height from 0 to 1, or all of it. */
  const paint = (from: Says, to: Says, t = 1) => {
    const n = now.current!, { cols, rows } = n.g, a = main(inks[from], mode), b = main(inks[to], mode)
    for (let j = 0; j < rows; j++) { const k = t < 1 ? step(0, 1, t * 1.9 - (0.9 * j) / rows) : 1; n.color.fill(colorOf(a.map((v, i) => v + (b[i] - v) * k)), j * cols, (j + 1) * cols) }
    write(n.slate, n.g, 0, n.strength, n.color, n.outline)
  }
  // The field stands still here: on a check, only an engine at work moves.
  useLayoutEffect(() => {
    const el = canvas.current!, room = el.parentElement!, fit = () => {
      const scale = Math.min(devicePixelRatio || 1, 2), wide = room.clientWidth * scale, cw = 2 * Math.round(0.5 * parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.62 * scale), cols = Math.ceil(wide / cw), rows = Math.ceil((room.clientHeight * scale) / cw)
      if (wide < 20) return
      const w = (wide * 2) / cw, g: Grid = { cols, rows, cw, ch: cw, scale, spot: { x: side === 'l' ? cols - w / 2 : -w / 2, y: rows - w, w, h: w } }, outline = new Outline(g, bishop), strength = new Waves(g).at(12.5, outline)
      // It thins out on its way to the photo, and at the top and the foot.
      for (let q = 0; q < strength.length; q++) { const i = (q % cols) + 0.5, j = ((q / cols) | 0) + 0.5; strength[q] *= (1 - step(w * 0.05, w * 0.36, outline.cell[q])) * step(0, w * 0.16, side === 'l' ? i : cols - i) * step(0, w * 0.06, j) * step(0, w * 0.1, rows - j) }
      Object.assign(el.style, { width: `${(cols * cw) / scale}px`, height: `${(rows * cw) / scale}px` })
      now.current = { g, outline, strength, says: want.current, color: new Uint32Array(cols * rows), slate: new Slate(el.getContext('2d')!, cols, rows, cw, cw) }
      paint(want.current, want.current)
    }, size = new ResizeObserver(fit)
    fit(); size.observe(room)
    return () => size.disconnect()
  }, [night]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const from = now.current?.says
    if (!from || from === says) return
    now.current!.says = says
    if (calm()) { paint(says, says); return }
    const start = performance.now()
    let frame = requestAnimationFrame(function turn(time) { const t = clamp((time - start) / 700); paint(from, says, t); if (t < 1) frame = requestAnimationFrame(turn) })
    return () => { cancelAnimationFrame(frame); paint(says, says) }
  }, [says]) // eslint-disable-line react-hooks/exhaustive-deps
  return <i aria-hidden="true" className="strip"><canvas ref={canvas} /></i>
}

/** One face of the logo, holding what's being checked. Its size comes from `--u` in `index.css`. */
export const Half = ({ side, says = 'nothing', children }: { side: 'l' | 'r'; says?: Says; children?: ReactNode }) => <div className={`half ${side}`}><Strip side={side} says={says} />{children}</div>
