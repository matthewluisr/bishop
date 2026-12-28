import { useSyncExternalStore } from 'react'

export type Mode = 'light' | 'dark'
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)'), watchers = new Set<() => void>()
const show = (m: Mode) => { root.dataset.mode = m; watchers.forEach(f => f()) }
const chosen = () => { try { return localStorage.getItem('bishop-mode') } catch { return null } }

/** The page follows the computer's setting until someone picks a mode here. `first-paint.js` has already set it for the first picture. */
night.addEventListener('change', () => { if (!chosen()) show(night.matches ? 'dark' : 'light') })
export const setMode = (m: Mode) => { try { localStorage.setItem('bishop-mode', m) } catch { /* Not remembered. */ } show(m) }
export const useMode = () => useSyncExternalStore(f => { watchers.add(f); return () => watchers.delete(f) }, () => (root.dataset.mode === 'dark' ? 'dark' : 'light') as Mode)
