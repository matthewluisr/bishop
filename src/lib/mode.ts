import { useSyncExternalStore } from 'react'
import { around } from '../table/Table'
import { glide } from './motion'

export type Mode = 'light' | 'dark'
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)'), watchers = new Set<() => void>()
const show = (m: Mode) => { root.dataset.mode = m; watchers.forEach(f => f()) }
const chosen = () => { try { return localStorage.getItem('bishop-mode') } catch { return null } }

/** The page follows the computer's setting until someone picks a mode here. `first-paint.js` has already set it for the first picture. */
night.addEventListener('change', () => { if (!chosen()) show(night.matches ? 'dark' : 'light') })
const turn = (m: Mode) => {
  root.dataset.turning = ''; try { localStorage.setItem('bishop-mode', m) } catch { /* Not remembered. */ } show(m)
  void document.body.offsetHeight // Everything takes its new color now, so nothing is left to change bit by bit.
  delete root.dataset.turning
}
let timer = 0
/**
 * Light is White's side of the board and dark is Black's. Whoever changes sides walks around it: the words are gone for a moment, and come back in their new colors once the camera has passed the middle.
 * Without a board to walk around, the page blends into its new colors.
 */
export function setMode(m: Mode) {
  clearTimeout(timer)
  if (!around(m === 'dark')) { root.removeAttribute('data-walking'); glide(() => turn(m), { whole: true }); return }
  root.dataset.walking = ''
  timer = window.setTimeout(() => { turn(m); timer = window.setTimeout(() => root.removeAttribute('data-walking'), 90) }, 330)
}
export const useMode = () => useSyncExternalStore(f => { watchers.add(f); return () => watchers.delete(f) }, () => (root.dataset.mode === 'dark' ? 'dark' : 'light') as Mode)
