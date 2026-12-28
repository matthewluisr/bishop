import { colors, thick, tint, type Says } from './inks'
import { BOX, inksOf, veil } from './maps'
import { CROWN, MIDDLE, open, shapes, type Scene } from './shapes'
import type { Place } from './water'

/** The picture without a flow: for a computer without a graphics card, for people who want less movement, and for the moment until the water runs. It's the same ink around the same form, so it looks like a photo of the moving one. */
export interface Scenery { scene: Scene; place: Place; says: Says; ink: [number, number]; night: boolean; /** No ink gets past these lines: left, top, right and bottom. `fades`: over how long a way it dissolves before them. */ rim?: [number, number, number, number]; fades?: number; /** Words with only thin ink behind them: the middle and half the size of each. */ quiet?: Float32Array }
const SIDES = ['#f00', '#0f0'] as const
/** Works in short turns, so the page answers in between: `turn` lets it have its say once this turn has lasted long enough. */
export function turns(ms = 24) { let from = performance.now(); return async () => { if (performance.now() - from > ms) { await new Promise(r => setTimeout(r)); from = performance.now() } } }

/** Gives back the picture, or `null` if nobody wants it anymore. */
export async function pool(w: number, h: number, px: number, { scene, place, says, ink, night, rim, fades = 64, quiet }: Scenery, wanted = () => true): Promise<ImageData | null> {
  const shape = shapes[scene], [inks, over] = await Promise.all([inksOf(scene), shape.veil ? veil() : null])
  if (!wanted()) return null
  const turn = turns(), W = Math.round(w * px), H = Math.round(h * px), sheet = () => new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })!, all = sheet(), u = place.u * px, y = place.y * px
  all.fillStyle = '#000'; all.fillRect(0, 0, W, H); all.globalCompositeOperation = 'lighter'
  for (const side of [0, 1] as const) {
    if (ink[side] < 0.5) continue
    const { picture } = inks[side]; await turn()
    // One half: its ink without the form, in red for the left one and in green for the right one. The right one looks the other way.
    const x = sheet(), form = sheet(), at = side ? place.r : place.l, put = (to = x) => to.setTransform(side ? -u : u, 0, 0, u, at * px, y), color = async () => { for (const [how, c] of [['destination-over', '#000'], ['multiply', SIDES[side]]] as const) { x.globalCompositeOperation = how; x.fillStyle = c; x.fillRect(0, 0, W, H); await turn() } } // Black is no ink. Without it, the color would fill what's empty.
    x.imageSmoothingQuality = 'high'
    // On a large screen this takes the longest, so it's done strip by strip.
    for (let top = 0; top < H; top += 300) { await turn(); x.save(); x.beginPath(); x.rect(0, top, W, 300); x.clip(); put(); x.drawImage(picture, BOX.x, BOX.y, BOX.w, BOX.h); x.restore() }
    await turn()
    form.setTransform(u, 0, 0, u, side ? at * px - 2 * MIDDLE * u : at * px, y); open(form, shape); await turn()
    x.resetTransform(); x.globalCompositeOperation = 'destination-out'; if (shape.blur && !side) x.filter = `blur(${shape.blur * u * 0.5}px)`
    x.drawImage(form.canvas, 0, 0); x.filter = 'none'; await turn()
    // Below the top of the ball each half ends in the middle, and above it they run into each other.
    if (shape.parts) {
      const top = Math.round(y + CROWN * u); x.setTransform(side ? -u : u, 0, 0, 1, at * px, 0); x.fillRect(MIDDLE, top, 500, H)
      for (let n = 0; n < 21 * u; n++) { const a = Math.max(((n + 0.5) / u) * 1.3, 0.1), g = x.createLinearGradient(MIDDLE - a, 0, MIDDLE + a, 0); [0, 0.25, 0.5, 0.75, 1].forEach(t => g.addColorStop(t, `rgb(0 0 0 / ${t * t * (3 - 2 * t)})`)); x.fillStyle = g; x.fillRect(MIDDLE - a, top - n - 1, 500, 1) }
      x.resetTransform(); await turn()
    }
    if (side && over) { put(); x.globalCompositeOperation = 'destination-over'; x.drawImage(over.picture, (BOX.x + 96) / 2.5 + 21, (BOX.y - 54) / 1.9 + 46, BOX.w / 2.5, BOX.h / 1.9); x.resetTransform() }
    x.globalCompositeOperation = 'destination-in'
    if (rim) for (const [a, b, z, d] of [[rim[0], 0, 1, 0], [0, rim[1], 0, 1], [rim[2], 0, -1, 0], [0, rim[3], 0, -1]]) { const g = x.createLinearGradient((a + z * 18) * px, (b + d * 18) * px, (a + z * (fades + 18)) * px, (b + d * (fades + 18)) * px); [0, 0.1, 0.3, 0.5, 0.7, 0.9, 1].forEach(t => g.addColorStop(t, `rgb(0 0 0 / ${t * t * (3 - 2 * t)})`)); x.fillStyle = g; x.fillRect(0, 0, W, H); await turn() }
    await color(); all.drawImage(x.canvas, 0, 0); await turn()
  }
  // Where words are goes into the third color.
  if (quiet) { all.filter = `blur(${11 * px}px)`; all.fillStyle = '#00f'; for (let i = 0; i < quiet.length; i += 4) if (quiet[i + 2]) all.fillRect((quiet[i] - quiet[i + 2] - 26) * px, (quiet[i + 1] - quiet[i + 3] - 26) * px, 2 * (quiet[i + 2] + 26) * px, 2 * (quiet[i + 3] + 26) * px); all.filter = 'none' }
  await turn()
  // The color comes last, because where the inks lie on top of each other they're one ink.
  const d = all.getImageData(0, 0, W, H), data = new Uint32Array(d.data.buffer), set = colors(says, night), seen = new Map<number, number>(), [ax, ay, aw, ah, bx, by, bw, bh] = shape.both ?? [], left = place.l * px
  for (let i = 0; i < data.length; i++) {
    if (!(i % (W * 16))) { await turn(); if (!wanted()) return null }
    let v = data[i] & 0xf0ffff, X = 0, Y = 0
    if (aw && v && (X = ((i % W) - left) / u, Y = (i / W - y) / u, ((X - ax) / aw) ** 2 + ((Y - ay) / ah) ** 2 < 1) && ((X - bx) / bw) ** 2 + ((Y - by) / bh) ** 2 < 1) { const half = Math.min(255, Math.round(Math.sqrt(((v & 255) ** 2 + ((v >> 8) & 255) ** 2) / 2))); v = (v & 0xf00000) | (half << 8) | half }
    let color = seen.get(v)
    if (color === undefined) {
      const a = thick(v & 255), b = thick((v >> 8) & 255), hush = (v >> 16) / 240, less = a + b ? 1 + hush * ((0.3 * (1 - Math.exp(-(a + b) / 0.3))) / (a + b) - 1) : 1, [r, g, l] = tint(a * less, b * less, set, night).map(t => Math.round(t * 255))
      color = (0xff000000 | (l << 16) | (g << 8) | r) >>> 0; seen.set(v, color)
    }
    data[i] = color
  }
  return d
}
export function put(c: HTMLCanvasElement, picture: ImageData) { c.width = picture.width; c.height = picture.height; c.getContext('2d')!.putImageData(picture, 0, 0) }
