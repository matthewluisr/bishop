import { useEffect, useId, useState } from 'react'
import type { CategoryId } from '../data/services'
import art from './pairs.json'

/** Pictures someone has added to `pictures/`, by file name. Anything missing is drawn. */
const added = Object.fromEntries(Object.entries(import.meta.glob<string>('./pictures/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url])) as Partial<Record<'face-1' | 'face-2' | 'file-tools' | 'screening' | 'document' | 'bishop-surface' | 'faces-surface' | 'window-light', string>>
for (const k of ['bishop-surface', 'faces-surface', 'window-light'] as const) if (added[k]) document.documentElement.style.setProperty(`--${k}`, `url("${added[k]}")`)

/* Every group is two things with the bishop standing between them, on the logo's 120-unit grid. */
const profile = 'C52.03 25.97 37.26 31.4 37 46.4C36.87 53.9 50.34 56.8 52.6 69.6C52.95 71.57 50 73.48 47.6 73.4C44.4 73.29 41.21 75.41 41 78.4C40.8 81.19 46.34 81.6 46.2 85.6C46.1 88.6 40.7 89.6 40.6 92.4C40.5 95.4 41.86 96.01 41.6 99C41.22 103.38 37.57 106.9 32.8 107.4C28.03 107.9 25 112 25 120'
/* Half a unit past the middle where the two halves touch, so no light shows through the seam. */
const side = `M-3 0H60.5V3.2H60A6.8 6.8 0 0 0 60 16.8H60.5V20.8H60${profile}H-3C-25.08 120 -35 110.08 -35 88V32C-35 9.92 -25.08 0 -3 0Z`
const hue = { rose: '#df9c86', sky: '#a9bfc9', moss: '#b9c08a', sand: '#e3d3b2' }, dark = 'var(--rind)'
const fill = (r: number, c: string) => `<rect x="${r ? 58 : -37}" y="-1" width="99" height="122" fill="${c}"/>`
const photo = (r: number, src: string, more = '') => `<image href="${src}" x="${r ? 56.4 : -43.58}" y="0" width="107.18" height="120" preserveAspectRatio="xMidYMid slice" ${more}/>`
const bars = (x: number, hs: number[]) => `<g fill="${dark}">${hs.map((h, i) => `<rect x="${x + i * 5.6}" y="${60 - h / 2}" width="3" height="${h}" rx="1.5"/>`).join('')}</g>`
const dots = (list: number[][], on?: boolean) => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" ${on ? `fill="${dark}"` : `fill="none" stroke="${dark}" stroke-width="2.2"`}/>`).join('')
const ink = (x: number, y: number, k: number, w: number) => `<path transform="translate(${x} ${y}) scale(${k})" d="${art.sign}" fill="none" stroke="${dark}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const page = `<g transform="rotate(-4 5 60)"><rect x="-24" y="14" width="56" height="94" rx="2" fill="#fbf8f0"/><g fill="#b9ad97">${[26, 34, 42, 50, 58].map((y, i) => `<rect x="-16" y="${y}" width="${i === 4 ? 22 : 40}" height="2.4" rx="1.2"/>`).join('')}</g>${ink(-14, 72, 0.13, 11)}</g>`
const pairs: Record<CategoryId, (id: string, hidden: string) => [string, string]> = {
  face: () => [photo(0, added['face-1'] ?? art.a), photo(1, added['face-2'] ?? art.b)],
  voice: () => [fill(0, hue.moss) + bars(-28, [12, 26, 46, 30, 60, 78, 44, 66, 34, 50, 22, 12]), fill(1, hue.sand) + bars(88, [18, 40, 26, 18, 40, 26, 18, 40, 26, 18, 40])],
  signature: () => [added.document ? photo(0, added.document) : fill(0, hue.sky) + page, fill(1, hue.rose) + ink(84, 40, 0.235, 9)],
  screening: (id, hidden) => { const edit = added.screening ?? art.edit; return [photo(0, hidden, 'style="image-rendering:pixelated"'), `<clipPath id="${id}c"><rect x="58" y="42" width="99" height="22"/></clipPath>${photo(1, edit)}<g clip-path="url(#${id}c)"><rect x="58" y="42" width="99" height="22" fill="${hue.sky}"/>${photo(1, edit, 'transform="translate(8 0)"')}</g>`] },
  image: id => { const file = added['file-tools'] ?? art.file; return [`<filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3.6"/></filter>${added['file-tools'] ? '' : fill(0, '#d48e79')}${photo(0, file, `filter="url(#${id}b)"`)}`, photo(1, file)] },
  models: () => [fill(0, hue.sand) + dots([[-20, 30], [-2, 18], [16, 34], [-10, 52], [8, 62], [28, 58], [-22, 76], [2, 88], [22, 96], [-14, 102]]), fill(1, hue.moss) + dots([[94, 24], [114, 16], [134, 30], [102, 44], [124, 52], [142, 62], [96, 66], [112, 80], [136, 88], [106, 102]], true)],
}
/** Large blocks in place of a photo, so it can't be made out. */
function useBlocks(src?: string) {
  const [url, set] = useState(src ? '' : art.mosaic)
  useEffect(() => {
    if (!src) return
    const img = new Image()
    img.onload = () => { const c = document.createElement('canvas'), w = (c.width = 13), h = (c.height = 15), k = Math.max(w / img.naturalWidth, h / img.naturalHeight), x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k); set(c.toDataURL()) }
    img.src = src
  }, [src])
  return url
}
export function PairArt({ kind }: { kind: CategoryId }) {
  const id = `p${useId().replace(/\W/g, '')}`, hidden = useBlocks(kind === 'screening' ? added.screening : undefined), [l, r] = pairs[kind](id, hidden)
  return <div className="meeting" aria-hidden="true">
    <svg className="pic" viewBox="-36 -1 192 122" dangerouslySetInnerHTML={{ __html: `<defs><clipPath id="${id}l"><path d="${side}"/></clipPath><clipPath id="${id}r"><path d="${side}" transform="translate(120) scale(-1 1)"/></clipPath></defs><g class="h l"><g clip-path="url(#${id}l)">${l}</g></g><g class="h r"><g clip-path="url(#${id}r)">${r}</g></g>` }} />
  </div>
}
