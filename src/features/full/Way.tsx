import { useEffect, useLayoutEffect, useRef } from 'react'
import { main, Outline, Waves, write } from '../../art/field'
import { blue, clamp, colorOf, gray, luck, orange, ramp, Slate, step, type Grid } from '../../art/numbers'
import { useMode } from '../../lib/mode'
import { calm } from '../../lib/motion'

export type Answer = 'nothing' | 'yes' | 'look' | 'no' | 'failed'
/** Yellow as in the sign for "a person needs to look", but dark enough on white. */
const amber = { light: ramp([0, '#e0b52e'], [0.42, '#bb8a00'], [1, '#6e5000']), dark: ramp([0, '#fff0bf'], [0.4, '#ffdc7d'], [0.75, '#f0bb35'], [1, '#a87c10']) }
const inks = { nothing: gray, failed: gray, yes: blue, look: amber, no: orange }
/** How strong the signs are before a step has its answer, and after. */
const BEFORE = 0.5, AFTER = 1.15, TURN = 750

/**
 * The way through the four steps, made of the signs the rest of the site is made of. It lies behind the photos and winds a little, so it never has a straight edge.
 * It's gray until a step has its answer. Then that part takes the color of the answer, from left to right, because that's how the check goes.
 */
export function Way({ answers }: { answers: Answer[] }) {
  const canvas = useRef<HTMLCanvasElement>(null), night = useMode() === 'dark', mode = night ? 'dark' : 'light', want = useRef(answers), now = useRef<{ g: Grid; slate: Slate; outline: Outline; base: Float32Array; strength: Float32Array; color: Uint32Array; shown: Answer[] } | null>(null), all = answers.join()
  want.current = answers
  /** Shows how it goes from one state to the next, up to a point in time from 0 to 1. */
  const paint = (from: Answer[], to: Answer[], t = 1) => {
    const n = now.current!, { cols, rows } = n.g, parts = to.length, look = (a: Answer) => ({ rgb: main(inks[a], mode), k: a === 'nothing' ? BEFORE : AFTER }), a = from.map(look), b = to.map(look)
    for (let j = 0, q = 0; j < rows; j++) for (let i = 0; i < cols; i++, q++) {
      // Where one step goes over into the next, the colors run into each other.
      const at = ((i + 0.5) / cols) * parts + (luck(q) - 0.5) * 0.12, one = clamp(Math.floor(at - 0.5), 0, parts - 1), two = clamp(Math.ceil(at - 0.5), 0, parts - 1), mix = step(0.36, 0.64, at - 0.5 - Math.floor(at - 0.5))
      const part = (n: number) => { const s = a[n], e = b[n], k = t >= 1 || from[n] === to[n] ? 1 : step(0, 1, t * 1.8 - 0.8 * clamp(at - n)); return [s.rgb[0] + (e.rgb[0] - s.rgb[0]) * k, s.rgb[1] + (e.rgb[1] - s.rgb[1]) * k, s.rgb[2] + (e.rgb[2] - s.rgb[2]) * k, s.k + (e.k - s.k) * k] }, x = part(one), y = part(two)
      n.color[q] = colorOf([0, 1, 2].map(c => x[c] + (y[c] - x[c]) * mix)); n.strength[q] = clamp(n.base[q] * (x[3] + (y[3] - x[3]) * mix))
    }
    write(n.slate, n.g, 0, n.strength, n.color, n.outline)
  }
  useLayoutEffect(() => {
    const el = canvas.current!, room = el.parentElement!, fit = () => {
      const scale = Math.min(devicePixelRatio || 1, 2), wide = room.clientWidth * scale, high = el.clientHeight * scale, cw = 2 * Math.round(0.5 * parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.62 * scale)
      if (wide < 20 || high < 20) { now.current = null; return }
      const cols = Math.ceil(wide / cw), rows = Math.ceil(high / cw), g: Grid = { cols, rows, cw, ch: cw, scale }, outline = new Outline(g), base = new Waves(g).at(12.5, outline).slice()
      for (let j = 0, q = 0; j < rows; j++) for (let i = 0; i < cols; i++, q++) {
        const u = (i / cols) * Math.PI * 2, middle = 0.5 + 0.1 * Math.sin(u * 1.5 + 0.6) + 0.04 * Math.sin(u * 4.1), reach = 0.36 + 0.07 * Math.sin(u * 2.3 + 2), away = Math.abs((j + 0.5) / rows - middle) / reach
        base[q] = clamp(base[q] + 0.24) * (1 - step(0.55, 1.12, away)) * step(0, 5, i + 0.5) * step(0, 5, cols - i - 0.5)
      }
      now.current = { g, outline, base, strength: new Float32Array(cols * rows), color: new Uint32Array(cols * rows), shown: want.current, slate: new Slate(el.getContext('2d')!, cols, rows, cw, cw) }
      paint(want.current, want.current)
    }, size = new ResizeObserver(fit)
    fit(); size.observe(room); size.observe(el)
    return () => size.disconnect()
  }, [night]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const from = now.current?.shown, to = want.current
    if (!from || from.join() === all) return
    now.current!.shown = to
    if (calm()) { paint(to, to); return }
    const start = performance.now()
    let frame = requestAnimationFrame(function turn(time) { if (!now.current) return; const t = clamp((time - start) / TURN); paint(from, to, t); if (t < 1) frame = requestAnimationFrame(turn) })
    return () => { cancelAnimationFrame(frame); if (now.current) paint(to, to) }
  }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} aria-hidden="true" className="way-field" />
}
