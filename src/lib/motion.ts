import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { sweep } from '../art/stage'
import { calm } from './calm'
export { calm }

const root = document.documentElement
const pace = () => parseFloat(getComputedStyle(root).getPropertyValue('--pace')) || 1

/** Where someone pressed last, and when. A change of page starts there, and a window opens from there. With the keyboard, it's what has the focus. */
let press = { x: 0, y: 0, at: -Infinity }
addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, at: performance.now() } }, true)
addEventListener('keydown', () => { press.at = -Infinity }, true)
export const pressed = () => {
  if (performance.now() - press.at < 4000) return [press.x, press.y] as const
  const r = document.activeElement?.closest('a, button, input')?.getBoundingClientRect()
  return r?.width ? ([r.left + r.width / 2, r.top + r.height / 2] as const) : ([innerWidth / 2, 0] as const)
}

/** The change that's running. Nobody has to wait for it: a press ends it, and then goes to whatever is there. The browser would have dropped that click. */
let now: ViewTransition | null = null
addEventListener('pointerdown', e => {
  if (!now) return
  const { clientX: x, clientY: y } = e
  now.skipTransition(); now = null
  addEventListener('click', c => {
    if (c.target !== root && c.target !== document.body) return
    c.stopPropagation()
    const el = document.elementFromPoint(x, y) as HTMLElement | null
    el?.closest<HTMLElement>('input, textarea, select, button, a')?.focus(); el?.click()
  }, { capture: true, once: true })
}, true)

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

/** How long the ink needs to run over the page, and how long the night takes to fall. */
const PAGE = 460, NIGHT = 900
interface Extra {
  parts?: Parts
  /** What becomes of the whole page. `ink`: a front of ink runs out from where someone pressed, and the new page is behind it. `night`: the same, slower and without the ink, for light and dark. Otherwise it blends: quickly, or slowly for signing in and out. */
  whole?: 'ink' | 'night' | 'quick' | 'slow'
  /** Runs once the change is on the page. */ then?: () => void
  /** Whether it should still happen when its turn comes. Someone can be quicker than the browser, and go back right after opening a page. */ wanted?: () => boolean
}
/** Makes a change, and moves the parts that go from one place to another. Behind the pages, the water stays alive all the time: only what's in front of it is a picture for that moment. */
export function glide(update: () => void, { parts = {}, whole, then, wanted }: Extra = {}) {
  const run = () => { if (wanted && !wanted()) return; flushSync(update); then?.() }, both = Object.fromEntries(Object.entries(parts).filter(([, where]) => seen(where))) // Something new has nowhere to come from.
  if (!document.startViewTransition || calm() || !(whole || Object.keys(both).length)) return queueMicrotask(run)
  tidy()
  const ms = (whole === 'night' ? NIGHT : PAGE) * pace(), front = whole === 'ink' || whole === 'night' ? sweep(whole === 'ink' ? 1 : 2, ...pressed(), ms) : null, was = scrollY
  let marked = dress(both)
  if (whole) root.dataset.whole = front ? whole : whole === 'slow' ? 'slow' : 'quick'
  front?.ready()
  const move = (now = document.startViewTransition(() => { undress(marked); run(); marked = dress(both); root.style.setProperty('--was', `${scrollY - was}px`) }))
  const mine = (tidy = () => { undress(marked); delete root.dataset.whole; front?.stop(); if (now === move) now = null })
  move.ready.then(() => {
    if (!front) return
    // The old page is cut along the outside of the front and the new one along its inside, so there are never words on the ink.
    const cut = (which: 'old' | 'new', clipPath: string[]) => root.animate({ clipPath }, { duration: ms, fill: 'both', pseudoElement: `::view-transition-${which}(page)` })
    const clock = cut('new', front.fresh(scrollY)); cut('old', front.old(was)); front.play(() => Number(clock.currentTime ?? ms) / ms)
  }, () => {}) // Another change came first, so the browser skipped to the end.
  move.finished.finally(() => { if (tidy === mine) tidy() })
}

/** For a change inside a window: it grows or shrinks to fit, instead of jumping to its new size. */
export const inWindow = (update: () => void) => glide(update, { parts: { window: 'dialog[open]' } })

/** Scrolls to a part of the page in under half a second, wherever it is. The browser's own way takes longer the further it goes. */
export function glideTo(el: HTMLElement, then?: () => void) {
  const from = scrollY, room = parseFloat(getComputedStyle(el).scrollMarginTop) || 0, start = performance.now(), top = () => Math.min(el.getBoundingClientRect().top + scrollY - room, root.scrollHeight - innerHeight)
  let mine = true
  const stop = () => { mine = false; removeEventListener('wheel', stop); removeEventListener('pointerdown', stop); then?.() }
  if (calm()) { scrollTo(0, top()); requestAnimationFrame(stop); return }
  addEventListener('wheel', stop, { passive: true, once: true }); addEventListener('pointerdown', stop, { once: true })
  const step = (time: number) => { if (!mine) return; const k = Math.min(1, (time - start) / 460), e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; scrollTo(0, from + (top() - from) * e); if (k < 1) requestAnimationFrame(step); else requestAnimationFrame(stop) }
  requestAnimationFrame(step)
}

let homeAt = 0, back = false
/** Whether someone is on their way back to the start page from a service, to the place where they left it. */
export const comesBack = () => back
/** Between pages. A service's icon and name move from the start page to the top of its own page, and back to the same place. */
export function travel(from: string, to: string, update: () => void, wanted?: () => boolean) {
  const id = (from === '/' ? to : to === '/' ? from : '').match(/^\/(?:s\/([\w-]+)|(full-check))$/)?.slice(1).find(Boolean)
  arriving = false; back = !!id && to === '/'
  if (from === '/') homeAt = scrollY
  glide(update, { whole: 'ink', wanted, ...(id && { parts: { heading: `[data-service="${id}"], [data-heading]`, icon: `[data-icon="${id}"], [data-icon-heading]` } }), then: () => scrollTo(0, back ? homeAt : 0) })
}
/** The opening plays once, right after signing in. A reload or a way back to the start page goes straight to the list. */
let arriving = false
export const enter = (update: () => void) => { arriving = true; glide(update, { whole: 'slow', then: () => scrollTo(0, 0) }) }
export function useArrival() {
  const [first] = useState(() => arriving)
  useEffect(() => { arriving = false }, [])
  return first
}

/** For a native dialog: opens it over the page, from the button that was pressed, and lets it fade out together with the dimmed page behind it. The focus goes to what's marked `data-first`, or else to the first button. */
export function useModal() {
  const ref = useRef<HTMLDialogElement>(null), [was] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    const d = ref.current!, [x, y] = pressed()
    if (!d.open) d.showModal()
    const r = d.getBoundingClientRect(); d.style.setProperty('--from', `${x - r.left}px ${y - r.top}px`)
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
  if (calm() || root.dataset.whole || !at.width) return
  const g = document.createElement('div')
  g.className = 'leaving'; g.inert = true; g.ariaHidden = 'true'
  Object.assign(d.style, { position: 'fixed', margin: '0', maxWidth: 'none', maxHeight: 'none', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` })
  d.setAttribute('open', ''); g.append(d); document.body.append(g)
  if (g.showPopover) { g.popover = 'manual'; g.showPopover() } // Above a window that stays open.
  d.scrollTop = down
  g.addEventListener('animationend', () => g.remove()); setTimeout(() => g.remove(), 1500)
}
