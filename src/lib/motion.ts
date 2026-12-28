import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { pages, type Turn } from '../art/turn'

const root = document.documentElement
const less = matchMedia('(prefers-reduced-motion: reduce)')
export const calm = () => less.matches

/** Where someone pressed last, and when. A change of page starts there. With the keyboard, it starts at what has the focus. */
let press = { x: 0, y: 0, at: -Infinity }
addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, at: performance.now() } }, true)
addEventListener('keydown', () => { press.at = -Infinity }, true)
const spot = () => {
  if (performance.now() - press.at < 4000) return [press.x, press.y] as const
  const r = document.activeElement?.closest('a, button, input')?.getBoundingClientRect()
  return r?.width ? ([r.left + r.width / 2, r.top + r.height / 2] as const) : ([0, 0] as const)
}

let now: ViewTransition | null = null, last = 0
/** Nobody has to wait for a change to finish: a press ends it, and then goes to whatever is there. The browser would have dropped it. */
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

interface Extra { /** Stays as it is: only the page around it changes. */ keep?: string; /** Runs once the change is on the page. */ then?: () => void; /** Whether it's still wanted. It takes a moment until the squares are ready, and someone may have gone back by then. */ wanted?: () => boolean }
/** Makes a change, and turns the page over square by square. Which square turns when is in `art/turn.ts`. */
export function turn(update: () => void, make: () => Turn, { keep, then, wanted = () => true }: Extra = {}) {
  const run = () => { if (wanted()) { flushSync(update); then?.() } }
  if (!document.startViewTransition || calm() || document.hidden) return queueMicrotask(run)
  now?.skipTransition()
  const { vars, ready } = make(), mine = ++last
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
  root.dataset.whole = ''
  const tidy = () => { if (mine !== last) return /* A later change needs its own. */; delete root.dataset.whole; for (const k of Object.keys(vars)) root.style.removeProperty(k) }
  ready.then(() => {
    if (!wanted()) return tidy()
    const held = () => { const el = keep ? document.querySelector<HTMLElement>(keep) : null; if (el) el.style.viewTransitionName = 'keep'; return el }
    let was = held()
    const move = (now = document.startViewTransition(() => { if (was) was.style.viewTransitionName = ''; run(); was = held() }))
    move.ready.catch(() => {}) // Someone pressed, or another change came first.
    move.finished.finally(() => { if (was) was.style.viewTransitionName = ''; if (now === move) now = null; tidy() })
  })
}
/** Between pages, from the spot that was pressed. `plain`: only what's different seems to change. */
export const glide = (update: () => void, { plain, ms, ...more }: Extra & { plain?: boolean; ms?: number } = {}) => turn(update, () => pages(...spot(), plain, ms), more)

/** For a change inside a window: it grows or shrinks to fit, instead of jumping to its new size. */
export function inWindow(update: () => void) {
  const el = document.querySelector<HTMLElement>('dialog[open]')
  if (!document.startViewTransition || calm() || !el || now) { queueMicrotask(() => flushSync(update)); return }
  el.style.viewTransitionName = 'window'
  const move = document.startViewTransition(() => flushSync(update))
  move.ready.catch(() => {}); move.finished.finally(() => { el.style.viewTransitionName = '' })
}

/** Scrolls to a part of the page in .4 s, wherever it is. The browser's own way takes longer the further it goes. */
export function glideTo(el: HTMLElement, then?: () => void) {
  const from = scrollY, room = parseFloat(getComputedStyle(el).scrollMarginTop) || 0, start = performance.now(), top = () => Math.min(el.getBoundingClientRect().top + scrollY - room, document.documentElement.scrollHeight - innerHeight)
  let mine = true
  const stop = () => { mine = false; removeEventListener('wheel', stop); removeEventListener('pointerdown', stop); then?.() }
  if (calm()) { scrollTo(0, top()); requestAnimationFrame(stop); return }
  addEventListener('wheel', stop, { passive: true, once: true }); addEventListener('pointerdown', stop, { once: true })
  const step = (now: number) => { if (!mine) return; const k = Math.min(1, (now - start) / 420); scrollTo(0, from + (top() - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else requestAnimationFrame(stop) }
  requestAnimationFrame(step)
}

let homeAt = 0, back = false
/** Whether someone is on their way back to the start page from a service, to the place where they left it. */
export const comesBack = () => back
export function travel(from: string, to: string, update: () => void, wanted: () => boolean) {
  arriving = false; back = to === '/' && (from.startsWith('/s/') || from === '/full-check')
  if (from === '/') homeAt = scrollY
  glide(update, { wanted, then: () => scrollTo(0, back ? homeAt : 0) })
}
/** The opening plays once, right after signing in. A reload or a way back to the start page goes straight to the list. */
let arriving = false
export const enter = (update: () => void) => { arriving = true; glide(update, { plain: true, ms: 420, then: () => scrollTo(0, 0) }) }
export function useArrival() {
  const [now] = useState(() => arriving)
  useEffect(() => { arriving = false }, [])
  return now
}

/** For a native dialog: opens it over the page, and lets it go in squares together with the dimmed page behind it. The focus goes to what's marked `data-first`, or else to the first button. */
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
  useLayoutEffect(() => { const d = ref.current!; return () => { const at = d.getBoundingClientRect(), down = d.scrollTop; queueMicrotask(() => { if (!d.isConnected) goes(d, at, down) }) } }, [])
  return ref
}
/** The page is already in use again: what goes is only a picture of the window, which takes no clicks and isn't read out. */
function goes(d: HTMLDialogElement, at: DOMRect, down: number) {
  if (calm() || 'whole' in root.dataset || !at.width) return
  const g = document.createElement('div')
  g.className = 'leaving'; g.inert = true; g.ariaHidden = 'true'
  Object.assign(d.style, { position: 'fixed', margin: '0', maxWidth: 'none', maxHeight: 'none', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` })
  d.setAttribute('open', ''); g.append(d); document.body.append(g)
  if (g.showPopover) { g.popover = 'manual'; g.showPopover() } // Above a window that stays open.
  d.scrollTop = down
  g.addEventListener('animationend', e => { if (e.target === g) g.remove() }); setTimeout(() => g.remove(), 900)
}
