import { useSyncExternalStore } from 'react'
import { turned } from '../art/stage'
import { glide } from './motion'

export type Mode = 'light' | 'dark'
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)'), watchers = new Set<() => void>()
const show = (m: Mode) => { root.dataset.mode = m; turned(); watchers.forEach(f => f()) }
const chosen = () => { try { return localStorage.getItem('bishop-mode') } catch { return null } }

/** The page follows the computer's setting until someone picks a mode here. `first-paint.js` has already set it for the first picture. */
night.addEventListener('change', () => { if (!chosen()) show(night.matches ? 'dark' : 'light') })
const set = (m: Mode) => { try { localStorage.setItem('bishop-mode', m) } catch { /* Not remembered. */ } show(m) }
/** Light and dark go over the page like the light of a lamp, from the button that switches it on. */
export const setMode = (m: Mode) => glide(() => {
  root.dataset.turning = ''; set(m)
  void document.body.offsetHeight // Everything takes its new color now, so nothing is left to change bit by bit.
  delete root.dataset.turning
}, { whole: 'lamp', at: '[data-ask="light-or-dark"]' })
export const useMode = () => useSyncExternalStore(f => { watchers.add(f); return () => watchers.delete(f) }, () => (root.dataset.mode === 'dark' ? 'dark' : 'light') as Mode)
