import { colors, paper, thick, tint, type Says } from './inks'

/** What ink looks like that lies over something else, for each value of a picture: its color, and clear where there's none. `side` is 0 for the left ink and 1 for the right one. */
export function dyes(says: Says, side: 0 | 1, night: boolean, weak = 1) {
  const set = colors(says, night), base = paper[night ? 'dark' : 'light']
  return new Uint32Array(Array.from({ length: 256 }, (_, v) => {
    const much = thick(v) * weak, c = tint(side ? 0 : much, side ? much : 0, set, night), a = Math.max(...c.map((k, i) => (night ? (k - base[i]) / (1 - base[i]) : 1 - k / base[i])), 1e-4)
    const [r, g, b] = c.map((k, i) => Math.round(255 * Math.min(1, Math.max(0, (k - base[i] * (1 - a)) / a))))
    return ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0
  }))
}
/** A gray picture of ink in its color. */
export function dyed(gray: ImageData, list: Uint32Array) {
  const { width: w, height: h, data: from } = gray, c = new OffscreenCanvas(w, h), d = new ImageData(w, h), to = new Uint32Array(d.data.buffer)
  for (let i = 0; i < to.length; i++) to[i] = list[from[i * 4]]
  c.getContext('2d')!.putImageData(d, 0, 0); return c
}
/** The numbers of a picture. */
export function grays(picture: CanvasImageSource, w: number, h: number) { const x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!; x.drawImage(picture, 0, 0, w, h); return x.getImageData(0, 0, w, h) }
