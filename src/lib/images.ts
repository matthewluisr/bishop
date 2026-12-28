/** Small image jobs done in the browser, so crop, enhance, quality and conversion really work in the demo. */
import type { Box } from '../api/types'

export const loadImage = (url: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image()
  i.onload = () => (i.naturalWidth ? ok(i) : no(new Error('empty image')))
  i.onerror = () => no(new Error('unreadable image'))
  i.src = url
})
export async function draw(url: string, width?: number, box: Box = { x: 0, y: 0, w: 1, h: 1 }) {
  const img = await loadImage(url), W = img.naturalWidth, H = img.naturalHeight
  const sw = Math.max(1, Math.round(W * box.w)), sh = Math.max(1, Math.round(H * box.h))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(width ?? sw)); c.height = Math.max(1, Math.round((c.width * sh) / sw))
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  g.drawImage(img, W * box.x, H * box.y, sw, sh, 0, 0, c.width, c.height)
  return { c, g, W, H }
}
export async function crop(url: string, box: Box) {
  const { c } = await draw(url, undefined, box)
  return { url: c.toDataURL('image/png'), width: c.width, height: c.height }
}
/** Stretches contrast to the full range, then sharpens edges. */
export async function enhance(url: string) {
  const src = await loadImage(url)
  const { c, g } = await draw(url, Math.min(1400, Math.max(600, src.naturalWidth)))
  const { width: w, height: h } = c, im = g.getImageData(0, 0, w, h), d = im.data
  const hist = new Uint32Array(256)
  for (let i = 0; i < d.length; i += 4) hist[(d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10 | 0]++
  const cut = (w * h) / 100
  let lo = 0, hi = 255
  for (let s = 0; lo < 254 && (s += hist[lo]) < cut;) lo++
  for (let s = 0; hi > lo + 1 && (s += hist[hi]) < cut;) hi--
  for (let i = 0; i < d.length; i++) if (i % 4 !== 3) d[i] = ((d[i] - lo) * 255) / (hi - lo)
  const s = new Uint8ClampedArray(d), r = 2
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) for (let k = 0; k < 3; k++) {
    const i = (y * w + x) * 4 + k
    const blur = (s[i - r * 4] + s[i + r * 4] + s[i - r * w * 4] + s[i + r * w * 4]) / 4
    d[i] = s[i] + (s[i] - blur) * 1.1
  }
  g.putImageData(im, 0, 0)
  return { url: c.toDataURL('image/png'), width: w, height: h }
}
export async function measure(url: string) {
  const wide = Math.min(256, (await loadImage(url)).naturalWidth) // A small picture isn't blown up first: that would make it look blurry.
  const { c, g, W, H } = await draw(url, wide), { width: w, height: h } = c, d = g.getImageData(0, 0, w, h).data
  const lum = new Float32Array(w * h)
  let sum = 0
  for (let i = 0; i < lum.length; i++) sum += lum[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11
  let edge = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; edge += (4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w]) ** 2 }
  return { W, H, brightness: sum / lum.length / 255, sharpness: Math.sqrt(edge / lum.length) }
}
/** A small, soft, washed-out copy of a portrait, for trying Enhance and Quality check. */
export async function degrade(url: string) {
  const small = await draw(url, 84)
  const { c, g } = await draw(small.c.toDataURL(), 240)
  g.fillStyle = 'rgba(150,150,140,.5)'; g.fillRect(0, 0, c.width, c.height)
  return c.toDataURL('image/png')
}
