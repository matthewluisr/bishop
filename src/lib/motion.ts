import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/** Parts to follow from the old page to the new one: a name, and where to find that part on either page. */
type Parts = Record<string, string>
/** Only what's in view: something that comes from below the edge of the screen seems to come from nowhere. A service can be on the start page twice, so the one that was just pressed goes first. */
const seen = (where: string) => {
  const all = [...document.querySelectorAll<HTMLElement>(where)].filter(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight })
  return all.find(el => document.activeElement?.contains(el)) ?? all[0] ?? null
}
const dress = (parts: Parts) => Object.entries(parts).flatMap(([name, where]) => { const el = seen(where); if (el) el.style.viewTransitionName = name; return el ?? [] })
const undress = (els: HTMLElement[]) => els.forEach(el => { el.style.viewTransitionName = '' })
let tidy = () => {}
const root = document.documentElement
const less = matchMedia('(prefers-reduced-motion: reduce)')
export const calm = () => less.matches

interface Extra { parts?: Parts; /** Blends all of it, where nothing can walk around the board. */ whole?: boolean }
/** Makes a change within a page, and moves the parts that go from one place to another. The browser ignores clicks on anything it's moving, so the rest of the page is left out. */
export function glide(update: () => void, { parts = {}, whole }: Extra = {}) {
  const run = () => flushSync(update), both = Object.fromEntries(Object.entries(parts).filter(([, where]) => seen(where))) // Something new has nowhere to come from.
  if (!document.startViewTransition || calm() || !(whole || Object.keys(both).length)) return queueMicrotask(run)
  tidy()
  let marked = dress(both)
  root.toggleAttribute('data-blend', !!whole)
  const move = document.startViewTransition(() => { undress(marked); run(); marked = dress(both) })
  const mine = (tidy = () => { undress(marked); root.removeAttribute('data-blend') })
  move.ready.catch(() => {}) // Another change came first, so the browser skipped to the end.
  move.finished.finally(() => { if (tidy === mine) tidy() })
}

/** What fades on a page: its words and what stands with them, but not the sheet of paper under them, which only moves, and not the bar at the top, which stays. */
const wordsOf = (el: Element): HTMLElement[] => (el.matches('.topbar, .table-top, .going, [popover], dialog') ? [] : el.matches('.leaf') ? ([...el.children] as HTMLElement[]) : el.querySelector('.leaf, .topbar') ? [...el.children].flatMap(wordsOf) : [el as HTMLElement])
const sheetIn = (where: ParentNode) => where.querySelector('.leaf')?.getBoundingClientRect().top
/** The board's part in going to another page, told by the board itself: how long the bishop's move takes, in milliseconds. The words and the sheet of paper keep to it. */
export const move = { ms: 600 }
/** How the camera follows the bishop. A sheet that comes up goes the same way, so its edge never covers the bishop's foot. */
export const followed = (u: number) => u * u * u * (10 - 15 * u + 6 * u * u)
const along = `linear(${Array.from({ length: 25 }, (_, i) => followed(i / 24).toFixed(4)).join()})`
interface Swap { /** How long the new words wait, in parts of the bishop's move, or `null` when they come in some other way. */ wait?: number | null; /** Runs once the change is on the page. */ then?: () => void; /** Whether it should still happen when its turn comes. Someone can be quicker than the browser, and go back right after opening a page. */ wanted?: () => boolean; /** Only this part changes. */ within?: HTMLElement | null }
let settle = () => {}
/**
 * Puts one page in the place of another. The new one is there at once and can be used, and only looks as if it comes a moment later:
 * what fades first is a picture of the old words, which takes no clicks and isn't read out. Behind them the bishop is on its way to the new page's square, and the sheet of paper goes to its new height.
 */
export function swap(update: () => void, { wait = 0.56, then, wanted, within }: Swap = {}) {
  queueMicrotask(() => {
    if (wanted && !wanted()) return
    if (calm()) { flushSync(update); then?.(); return }
    settle()
    const down = scrollY, places = () => [within, document.getElementById('content'), document.getElementById('root')].flatMap(el => (el ? [...el.children] : [])) as HTMLElement[]
    const old = places().map(el => ({ el, at: el.getBoundingClientRect() })), paper = within ? undefined : sheetIn(document)
    flushSync(update); then?.()
    const now = places(), gone = old.filter(({ el, at }) => !el.isConnected && at.width > 0), fresh = now.filter(el => !old.some(o => o.el === el)), veil = document.createElement('div'), ms = pace()
    root.dataset.whole = ''
    veil.className = 'going'; veil.inert = true; veil.ariaHidden = 'true'
    // The old page lies in a window of its own that's scrolled as far, so everything on it stays where it was.
    for (const { el, at } of gone) { Object.assign(el.style, { position: 'absolute', margin: '0', left: `${at.left}px`, top: `${at.top + down}px`, width: `${at.width}px`, height: `${at.height}px` }); veil.append(el) }
    document.body.append(veil); veil.scrollTop = down
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130 * ms, easing: 'ease-in', fill: 'forwards' }).finished.then(() => veil.remove(), () => {})
    if (wait !== null) for (const el of fresh.flatMap(wordsOf)) {
      // Photos are put down beside the bishop once it's nearly there.
      const prints = el.matches('.scene') ? [...el.querySelectorAll('.print')] : [], how = { duration: 280 * ms, easing: 'ease-out', fill: 'backwards' } as const
      if (!prints.length) el.animate([{ opacity: 0 }, { opacity: 1 }], { ...how, delay: wait * move.ms * ms })
      prints.forEach((x, i) => x.animate([{ opacity: 0, translate: '0 -1.1rem' }, { opacity: 1, translate: '0 0' }], { ...how, duration: 320 * ms, delay: ((wait + 0.1) * move.ms + i * 60) * ms, easing: 'cubic-bezier(.2, .7, .3, 1)' }))
    }
    if (!within) slide(paper, veil)
    const timer = setTimeout(() => settle(), 200)
    settle = () => { clearTimeout(timer); veil.remove(); delete root.dataset.whole; settle = () => {} }
  })
}
const pace = () => parseFloat(getComputedStyle(root).getPropertyValue('--pace')) || 1
/** The sheet goes from where it was to where the new page has it, comes up from below, or goes back down. The words on it go along, also the old ones while they fade. */
function slide(was: number | undefined, old: HTMLElement) {
  const sheet = document.querySelector<HTMLElement>('#content .leaf'), below = innerHeight + 24, from = was === undefined ? below : Math.min(Math.max(was, 0), below), to = Math.min(sheet?.getBoundingClientRect().top ?? below, below), by = to - from
  if (Math.abs(by) < 1) return
  // Going down it's quick, because it may cover everything, and the bishop is already on its way behind it.
  const how: KeyframeAnimationOptions = by > 0 ? { duration: move.ms * 0.8 * pace(), easing: 'cubic-bezier(.2, .7, .25, 1)' } : { duration: move.ms * pace(), easing: along }, away = [{ translate: '0 0' }, { translate: `0 ${by}px` }]
  old.querySelectorAll<HTMLElement>('.leaf').forEach(el => { if (was! < 0) el.style.clipPath = `inset(${-was!}px -50vw -100vh)`; el.animate(away, { ...how, fill: 'forwards' }) }) // What was above the window's edge doesn't come back into view.
  if (sheet) { sheet.animate([{ top: `${-by}px` }, { top: 0 }], { ...how, pseudoElement: '::before' }); for (const el of sheet.children) el.animate([{ translate: `0 ${-by}px` }, { translate: '0 0' }], how); return }
  const last = document.createElement('i')
  last.className = 'leaf last-leaf'; last.ariaHidden = 'true'; last.style.top = `${from}px`; document.body.append(last)
  last.animate(away, how).finished.finally(() => last.remove())
}

/** For a change inside a window: it grows or shrinks to fit, instead of jumping to its new size. */
export const inWindow = (update: () => void) => glide(update, { parts: { window: 'dialog[open]' } })

/** Scrolls to a part of the page in .4 s, wherever it is. The browser's own way takes longer the further it goes. */
export function glideTo(el: HTMLElement, then?: () => void) {
  const from = scrollY, room = parseFloat(getComputedStyle(el).scrollMarginTop) || 0, start = performance.now(), top = () => Math.min(el.getBoundingClientRect().top + scrollY - room, document.documentElement.scrollHeight - innerHeight)
  let mine = true
  const stop = () => { mine = false; removeEventListener('wheel', stop); removeEventListener('pointerdown', stop); then?.() }
  if (calm()) { scrollTo(0, top()); requestAnimationFrame(stop); return }
  addEventListener('wheel', stop, { passive: true, once: true }); addEventListener('pointerdown', stop, { once: true })
  const step = (now: number) => { if (!mine) return; const k = Math.min(1, (now - start) / 380); scrollTo(0, from + (top() - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else requestAnimationFrame(stop) }
  requestAnimationFrame(step)
}

let homeAt = 0, back = false
/** Whether someone is on their way back to the start page from another page, to the place where they left it. */
export const comesBack = () => back
/** Between pages. */
export function travel(from: string, to: string, update: () => void, wanted?: () => boolean) {
  arriving = false; back = to === '/' && /^\/(s\/|full-check)/.test(from)
  if (from === '/') homeAt = scrollY
  swap(update, { wanted, then: () => scrollTo(0, back ? homeAt : 0) })
}
/** The opening plays once, right after signing in. A reload or a way back to the start page goes straight to the list. */
let arriving = false
export const enter = (update: () => void) => { arriving = true; swap(update, { wait: null, then: () => scrollTo(0, 0) }) }
export function useArrival() {
  const [now] = useState(() => arriving)
  useEffect(() => { arriving = false }, [])
  return now
}

/** For a native dialog: opens it over the page, and lets it fade out together with the dimmed page behind it. The focus goes to what's marked `data-first`, or else to the first button. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null), [was] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-first]')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = document.querySelector('dialog:modal') ? 'hidden' : ''
      if (was?.isConnected && document.activeElement === document.body) was.focus({ preventScroll: true }) // Back to where they were.
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const d = ref.current!; return () => { const at = d.getBoundingClientRect(), down = d.scrollTop; queueMicrotask(() => { if (!d.isConnected) fadeOut(d, at, down) }) } }, [])
  return ref
}
/** The page is already in use again: what fades is only a picture of the window, which takes no clicks and isn't read out. */
function fadeOut(d: HTMLDialogElement, at: DOMRect, down: number) {
  if (calm() || 'whole' in root.dataset || !at.width) return
  const g = document.createElement('div')
  g.className = 'leaving'; g.inert = true; g.ariaHidden = 'true'
  Object.assign(d.style, { position: 'fixed', margin: '0', maxWidth: 'none', maxHeight: 'none', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` })
  d.setAttribute('open', ''); g.append(d); document.body.append(g)
  if (g.showPopover) { g.popover = 'manual'; g.showPopover() } // Above a window that stays open.
  d.scrollTop = down
  g.addEventListener('animationend', () => g.remove()); setTimeout(() => g.remove(), 1500)
}
