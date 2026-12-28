import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { clamp } from '../art/relief'
import { before, printNow, REACH, sweeps } from '../art/stage'
import { calm } from './calm'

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
export { calm }

/** Where someone pressed last, and when. A change of page starts there. With the keyboard, it starts at what has the focus. */
let press = { x: 0, y: 0, at: -Infinity }
addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, at: performance.now() } }, true)
addEventListener('keydown', () => { press.at = -Infinity }, true)
const spot = (at?: string) => {
  const r = (at ? document.querySelector(at) : document.activeElement?.closest('a, button, input'))?.getBoundingClientRect()
  if (!at && performance.now() - press.at < 4000) return press
  return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight * 0.4 }
}

/**
 * The ways one page can take the place of another: with the lines, which close in a ring that goes out from the spot that was pressed; the way a lamp goes over paper, for light and dark; or by fading, slowly for signing in and out, and quickly on a computer that can't keep up.
 * Only the old page is a picture then, on top of the new one, and it gives way. So the new page is really there from the start, and takes every click.
 */
type Way = 'ring' | 'lamp' | 'slow' | 'quick'
interface Extra { parts?: Parts; /** Changes the whole page: `page` for going from one to another. */ whole?: 'page' | Exclude<Way, 'ring'>; /** Where it starts, if that isn't what was pressed. */ at?: string; /** Runs once the change is on the page. */ then?: () => void; /** Whether it should still happen when its turn comes. Someone can be quicker than the browser, and go back right after opening a page. */ wanted?: () => boolean }
/** Makes a change, and moves the parts that go from one place to another. */
export function glide(update: () => void, { parts = {}, whole, at, then, wanted }: Extra = {}) {
  const run = () => { if (wanted && !wanted()) return; flushSync(update); then?.(); printNow() }, both = Object.fromEntries(Object.entries(parts).filter(([, where]) => seen(where))) // Something new has nowhere to come from.
  if (!document.startViewTransition || calm() || !(whole || Object.keys(both).length)) return queueMicrotask(run)
  tidy()
  const { x, y } = spot(at), was = whole === 'page' ? before() : null, way: Way | undefined = whole === 'page' ? (was ? 'ring' : 'quick') : whole, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const [from, to, duration] = way === 'ring' ? [-REACH.from, far + REACH.on, speed(far) * (far + REACH.from + REACH.on)] : root.dataset.mode === 'light' ? [0, far + POOL, 820] : [far + POOL, 0, 740] // It still has the mode from before.
  let marked = dress(both), clock: Animation | undefined, over = false
  const ride = Object.values(both).map(middle) // Where the name of the service is on the old page.
  /** How far the ring has come, until it has gone. */
  const reach = () => { if (over || clock?.playState === 'finished') return null; const k = clock?.effect?.getComputedTiming().progress ?? 0; return from + (to - from) * k }
  if (way) { Object.assign(root.dataset, { whole: way, change: way }); root.style.setProperty('--at', `${x}px ${y}px`) }
  const move = document.startViewTransition(() => {
    undress(marked); run()
    delete root.dataset.whole
    marked = dress(both)
    if (was) { sweeps(was, x, y, reach); carry(ride, Object.values(both).map(middle), x, y, far) }
  })
  const mine = (tidy = () => { over = true; undress(marked); clock?.cancel(); delete root.dataset.whole; delete root.dataset.change; for (const k of ['--at', '--ride', '--rides']) root.style.removeProperty(k) })
  move.ready.then(() => { if (way === 'ring' || way === 'lamp') clock = root.animate({ '--reach': [`${from}px`, `${to}px`] }, { duration, easing: way === 'ring' ? 'linear' : 'cubic-bezier(.4, 0, .3, 1)', fill: 'both', pseudoElement: '::view-transition' }) }).catch(() => {}) // Another change came first, so the browser skipped to the end.
  move.finished.finally(() => { if (tidy === mine) tidy() })
}
/** How wide the soft edge of the lamp's light is, as in `index.css`. */
const POOL = 420
/** Milliseconds for each pixel the ring goes. All of it is over in less than a second, also on the widest screen. */
const speed = (far: number) => clamp(420 + far * 0.16, 560, 820) / (far + REACH.from + REACH.on)
const middle = (where: string) => { const r = seen(where)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }
/** The name of a service rides on the ring to its new place: it leaves when the ring does, and gets there with it. */
function carry(from: ({ x: number; y: number } | null)[], to: ({ x: number; y: number } | null)[], x: number, y: number, far: number) {
  const away = (l: typeof from) => { const p = l.find(Boolean); return p ? Math.hypot(p.x - x, p.y - y) : 0 }, ms = speed(far), start = (REACH.from + Math.min(away(from), away(to)) * 0.5) * ms, end = (REACH.from + away(to)) * ms
  root.style.setProperty('--ride', `${Math.round(start)}ms`); root.style.setProperty('--rides', `${Math.round(Math.max(160, end - start))}ms`)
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
  glide(update, { whole: 'page', wanted, ...(id && { parts: { heading: `[data-service="${id}"], [data-heading]`, icon: `[data-icon="${id}"], [data-icon-heading]` } }), then: () => scrollTo(0, back ? homeAt : 0) })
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
  if (calm() || root.dataset.change || !at.width) return
  const g = document.createElement('div')
  g.className = 'leaving'; g.inert = true; g.ariaHidden = 'true'
  Object.assign(d.style, { position: 'fixed', margin: '0', maxWidth: 'none', maxHeight: 'none', left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` })
  d.setAttribute('open', ''); g.append(d); document.body.append(g)
  if (g.showPopover) { g.popover = 'manual'; g.showPopover() } // Above a window that stays open.
  d.scrollTop = down
  g.addEventListener('animationend', () => g.remove()); setTimeout(() => g.remove(), 1500)
}
