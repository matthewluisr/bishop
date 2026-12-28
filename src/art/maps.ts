import type { Scene } from './shapes'

/*
 * The ink itself: pictures of ink in water, in gray, one for each side. `THICK` in `inks.ts` says how thick the ink lies at a value, and the color comes later, so the same picture serves by day and at night.
 * Every half has a space of its own, in units of the logo, and looks to the right in it: the middle of the picture is at x = 60, and the ink comes in from x = -146. A picture dissolves before it gets to its own edge, so nothing is ever cut off, on any screen.
 */

/** The part of that space a picture covers. */
export const BOX = { x: -146, y: -18, w: 240, h: 142.667 }
/** How many points wide the pictures are. */
export const WIDE = 1440
/** `wing`: around the bishop. `cloud`: the same two, closed in the middle, where jade runs into orchid. `plume`: loose, thick at the side it comes in from. `frame`: curls that come out from behind a photo. */
export type Kind = 'wing' | 'cloud' | 'plume' | 'frame'
export interface Ink { name: string; picture: HTMLImageElement | OffscreenCanvas }
export type Inks = [left: Ink, right: Ink]
export const kindOf = (s: Scene): Kind => (s === 'loose' ? 'plume' : s === 'frame' ? 'frame' : s === 'bishop' || s === 'image' || s === 'models' ? 'wing' : 'cloud')
/** Wings and clouds are the same ink outside of the middle. So when one turns into the other, it goes on moving as it is. */
export const isSame = (a: Kind, b: Kind) => a === b || ![a, b].some(k => k === 'plume' || k === 'frame')

const files = Object.fromEntries(Object.entries(import.meta.glob<string>('./ink/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]))
const known = new Map<string, Promise<Ink>>()
const load = (name: string) => known.get(name) ?? (known.set(name, (async () => { const picture = new Image(); picture.src = files[name]; await picture.decode(); return { name, picture } })()), known.get(name)!)
/** The same ink out of focus: made small, and large again. */
const blurred = (name: string) => known.get(`${name} blurred`) ?? (known.set(`${name} blurred`, (async () => {
  let from: HTMLImageElement | OffscreenCanvas = (await load(name)).picture
  for (const w of [480, 160, 54, 40, 120, 360, 1080]) { const c = new OffscreenCanvas(w, Math.round((w * BOX.h) / BOX.w)), x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, c.width, c.height); from = c }
  return { name: `${name} blurred`, picture: from }
})()), known.get(`${name} blurred`)!)

export const inksOf = (scene: Scene): Promise<Inks> => { const kind = kindOf(scene); return Promise.all([scene === 'image' ? blurred(`${kind}-left`) : load(`${kind}-left`), load(`${kind}-right`)]) as Promise<Inks> }
/** The loose ink that's laid over a form. */
export const veil = () => load('plume-right')
/** What the stream of the full face check is put together from. */
export const drops = async () => (await Promise.all((['cloud-left', 'cloud-right', 'plume-left', 'plume-right'] as const).map(load))).map(i => i.picture)
