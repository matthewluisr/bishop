/**
 * The parts of a page that the tour can point at. On the page, `data-place` marks each one, and one part can have several names.
 * A name can stand on more than one part, such as the places for two photos. It says which parts are there, never what's in them.
 */
export type PlaceId =
  | 'search' | 'found' | 'all' | 'manage' | 'account' // The start page and the top bar
  | 'purpose' | 'ways' | 'file' | 'example' | 'options' | 'start' | 'stop' | 'shown' | 'answer' | 'result' | 'next' | 'guide' | 'sheet' | 'again' // Every check page
  | 'frame' | 'questions' | 'calibrations' | 'board' | 'settings' | 'add' | 'models' // Only some of them

const root = document.documentElement
const inUse = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[inert], .leaving') && getComputedStyle(el).visibility !== 'hidden' }
export const partsOf = (id: PlaceId) => [...document.querySelectorAll<HTMLElement>(`[data-place~="${id}"]`)].filter(inUse)
export const partOf = (id: PlaceId): HTMLElement | undefined => partsOf(id)[0]

/** The page that's shown, which can be a moment behind the address. `main.tsx` says so here, right when it changes. */
let shown = '/'
const watchers = new Set<() => void>()
export const pageShown = () => shown
export const showsPage = (path: string) => { if (path === shown) return; shown = path; watchers.forEach(f => f()) }
export const watchPage = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f) } }

export const pause = (ms: number) => new Promise<void>(ok => setTimeout(ok, ms))
/** Waits until something is so, but not forever. */
export async function until(so: () => unknown, ms = 1500) { const end = performance.now() + ms; while (!so()) { if (performance.now() > end) return false; await pause(30) } return true }
/** Waits until a change of page has been drawn. */
export async function drawn() { await until(() => !('change' in root.dataset), 1600) }

/** Types into a field as a person would, so the page notices. */
export async function type(field: HTMLInputElement, text: string, go: () => boolean, slow: boolean) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!, put = (v: string) => { set.call(field, v); field.dispatchEvent(new Event('input', { bubbles: true })) }
  if (slow) for (let n = 1; n < text.length; n++) { if (!go()) return; put(text.slice(0, n)); await pause(34) }
  if (go()) put(text)
}
