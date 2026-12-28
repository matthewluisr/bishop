import { starts } from '../../data/ways'
import type { ServiceId, Text } from '../../data/services'
import { dict } from '../../i18n/dict'
import { calm } from '../../lib/motion'
import { isPlace, pageAt, places, placeIds, type PlaceId } from './places'
import { words, type Word } from './words'

/** What the assistant sees of a page: which parts are there, never what's in them. */
const root = document.documentElement
const inUse = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[inert], .leaving') && getComputedStyle(el).visibility !== 'hidden' }
export const partOf = (id: PlaceId) => [...document.querySelectorAll<HTMLElement>(`[data-ask="${id}"]`)].find(inUse)
export const partsHere = () => { const here = new Set([...document.querySelectorAll<HTMLElement>('[data-ask]')].filter(inUse).map(el => el.dataset.ask!)); return placeIds.filter(id => here.has(id)) }
/** The page that's shown, which can be a moment behind the address. `main.tsx` keeps it. */
export const pageShown = () => root.dataset.page ?? '/'

/** A link to a page that someone could press right now. */
export const linkTo = (path: string) => [...document.querySelectorAll<HTMLElement>(`a[href="#${path}"]`)].find(el => {
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
  return inUse(el) && x > 0 && x < innerWidth && y > 0 && y < innerHeight && el.contains(document.elementFromPoint(x, y))
})

export const pause = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms))
/** Waits until something is so, but not forever. */
export async function until(so: () => unknown, ms = 1500) { const end = performance.now() + ms; while (!so()) { if (performance.now() > end) return false; await pause(30) } return true }
/** Waits until a page has come to rest: its words, its sheet of paper and the photos on the board. */
export const drawn = async () => {
  const moving = document.getAnimations().filter(a => { const e = a.effect as KeyframeEffect | null; return e && Number.isFinite(e.getComputedTiming().endTime) && (e.pseudoElement?.startsWith('::view-transition') || e.target?.closest('#content')) })
  await Promise.race([Promise.allSettled(moving.map(a => a.finished)), pause(1500)])
}

/** Types into a field as a person would, so the page notices. */
export async function type(field: HTMLInputElement, text: string, go: () => boolean) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!, put = (v: string) => { set.call(field, v); field.dispatchEvent(new Event('input', { bubbles: true })) }
  if (!calm()) for (let n = 1; n < text.length; n++) { if (!go()) return; put(text.slice(0, n)); await pause(26) }
  put(text)
}
export function choose(field: HTMLSelectElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(field, value)
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

/** Reads a name the way it was probably meant: capitals, spaces and the start of an address don't matter. */
export const tidy = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/^#?\/?(s|docs)\//, '').replace(/[\s_/]+/g, '-').replace(/^-+|-+$/g, '')
export function placeFrom(v: unknown): PlaceId | undefined { const id = tidy(v); return isPlace(id) ? id : placeIds.find(p => Object.values(places[p][0]).some(n => tidy(n) === id)) }
/** The same for a name in an answer. That can also be a word it explains, such as “Unclear”, or what the start button says on the page that's open, unless the service itself is called that. */
export function placeNamed(v: unknown): { place: PlaceId; note?: Text } | undefined {
  const id = tidy(v), is = (names: string[]) => names.some(n => tidy(n) === id), place = placeFrom(v)
  if (place) return { place }
  const word = Object.values<Word>(words).find(w => w.place && is(Object.values(w.name)))
  if (word) return { place: word.place!, note: word.note }
  const page = pageAt(pageShown()), start = page && starts[page.id as ServiceId]
  return start && is([...dict[start]]) && !is(Object.values(page.name)) ? { place: 'start-button' } : undefined
}
