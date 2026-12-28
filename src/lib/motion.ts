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

interface Extra { parts?: Parts; /** Blends the whole page into the new one: quick between pages, slow for signing in and out. */ whole?: 'quick' | 'slow'; /** Runs once the change is on the page. */ then?: () => void; /** Whether it should still happen when its turn comes. Someone can be quicker than the browser, and go back right after opening a page. */ wanted?: () => boolean }
/**
 * Makes a change, and moves the parts that go from one place to another. The browser ignores clicks on anything it's moving,
 * so a change within a page leaves the rest of it out, and a change of page is over in a fifth of a second.
 */
export function glide(update: () => void, { parts = {}, whole, then, wanted }: Extra = {}) {
  const run = () => { if (wanted && !wanted()) return; flushSync(update); then?.() }, both = Object.fromEntries(Object.entries(parts).filter(([, where]) => seen(where))) // Something new has nowhere to come from.
  if (!document.startViewTransition || calm() || !(whole || Object.keys(both).length)) return queueMicrotask(run)
  tidy()
  let marked = dress(both)
  if (whole) root.dataset.whole = whole
  const move = document.startViewTransition(() => { undress(marked); run(); marked = dress(both) })
  const mine = (tidy = () => { undress(marked); delete root.dataset.whole })
  move.ready.catch(() => {}) // Another change came first, so the browser skipped to the end.
  move.finished.finally(() => { if (tidy === mine) tidy() })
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
/** Whether someone is on their way back to the start page from a service, to the place where they left it. */
export const comesBack = () => back
/** Between pages. A service's icon and name move from the start page to the top of its own page, and back to the same place. */
export function travel(from: string, to: string, update: () => void, wanted?: () => boolean) {
  const id = (from === '/' ? to : to === '/' ? from : '').match(/^\/(?:s\/([\w-]+)|(full-check))$/)?.slice(1).find(Boolean)
  arriving = false; back = !!id && to === '/'
  if (from === '/') homeAt = scrollY
  glide(update, { whole: 'quick', wanted, ...(id && { parts: { heading: `[data-service="${id}"], [data-heading]`, icon: `[data-icon="${id}"], [data-icon-heading]` } }), then: () => scrollTo(0, back ? homeAt : 0) })
}
/** The opening plays once, right after signing in. A reload or a way back to the start page goes straight to the list. */
let arriving = false
export const enter = (update: () => void) => { arriving = true; glide(update, { whole: 'slow', then: () => scrollTo(0, 0) }) }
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
  if (calm() || root.dataset.whole || !at.width) return
  const g = document.createElement('div')
  g.className = 'leaving'; g.inert = true; g.ariaHidden = 'true'
  Object.assign(d.style, { position: 'fixed', margin: '0', maxWidth: 'none', maxHeight: 'none', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` })
  d.setAttribute('open', ''); g.append(d); document.body.append(g)
  if (g.showPopover) { g.popover = 'manual'; g.showPopover() } // Above a window that stays open.
  d.scrollTop = down
  g.addEventListener('animationend', () => g.remove()); setTimeout(() => g.remove(), 1500)
}
