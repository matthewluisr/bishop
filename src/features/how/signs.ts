import { main, Outline, tone, write } from '../../art/field'
import { blue, colorOf, draw, orange, photo, Slate, TALL, type Grid } from '../../art/numbers'
import { fresh, type Photo } from './scene'

/** A straightened face as a picture made of digits. `w` is how wide it will be, in pixels of the page. */
export function inDigits({ image, shot: { at: [a, b, x, y] } }: Photo, w: number, scale: number, night: boolean) {
  const cols = 46, cw = Math.max(4, Math.round((w * scale) / cols)), ch = Math.round(cw * TALL), rows = Math.round((cols * cw) / ch), g: Grid = { cols, rows, cw, ch, scale }, c = fresh(cols * cw, rows * ch)
  draw(c.getContext('2d')!, g, photo(g, o => { o.scale(1 / 112, 1 / 112); o.transform(a, b, -b, a, x, y); o.drawImage(image, 0, 0) }, night, 0.5))
  return c
}

/** The ten digits side by side, light for a low number and heavy for a high one. */
export function tenDigits(which: 'blue' | 'orange', cw: number, ch: number, night: boolean) {
  const c = fresh(cw * 10, ch), x = c.getContext('2d')!
  x.fillStyle = `rgb(${main(which === 'blue' ? blue : orange, night ? 'dark' : 'light').map(Math.round)})`; x.textAlign = 'center'; x.textBaseline = 'middle'
  for (let d = 0; d < 10; d++) { x.globalAlpha = 0.36 + 0.64 * Math.min(1, d / 7); x.font = `${300 + d * 60} ${ch * 0.98}px "Azeret Mono", monospace`; x.fillText(String(d), cw * (d + 0.5), ch * 0.54) }
  return c
}

/** A square of signs. `strength` and `hue` (0 is blue, 1 is orange) get a place from -1 to 1 in both directions. */
export function patch(R: number, scale: number, night: boolean, strength: (x: number, y: number) => number, hue: (x: number, y: number) => number) {
  const size = Math.max(6, Math.round(R * scale * 0.036)), n = Math.ceil((R * scale) / size), g: Grid = { cols: n * 2, rows: n * 2, cw: size, ch: size, scale }, c = fresh(1, 1), s = new Float32Array(4 * n * n), color = new Uint32Array(4 * n * n)
  for (let j = 0, q = 0; j < n * 2; j++) for (let i = 0; i < n * 2; i++, q++) { const x = (i + 0.5 - n) / n, y = (j + 0.5 - n) / n; s[q] = strength(x, y); color[q] = colorOf(tone(night, hue(x, y))) }
  write(new Slate(c.getContext('2d')!, g.cols, g.rows, size, size), g, 0, s, color, new Outline(g))
  return c
}
