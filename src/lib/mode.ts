import { useSyncExternalStore } from 'react'
import { modes, type Stand } from '../art/turn'
import { turn } from './motion'

export type Mode = 'light' | 'dark'
const root = document.documentElement, night = matchMedia('(prefers-color-scheme: dark)'), watchers = new Set<() => void>()
const show = (m: Mode) => { root.dataset.mode = m; watchers.forEach(f => f()) }
const chosen = () => { try { return localStorage.getItem('bishop-mode') } catch { return null } }

/** Where the bishop stands on the page right now, if it does. The wall and two photos that match say so while they're there (`ui/Wall.tsx`, `ui/Faces.tsx`), and what came last counts. */
const stands: (() => Stand | null)[] = []
export const standsAt = (where: () => Stand | null) => { stands.push(where); return () => { stands.splice(stands.indexOf(where), 1) } }

/** The page follows the computer's setting until someone picks a mode here. `first-paint.js` has already set it for the first picture. */
night.addEventListener('change', () => { if (!chosen()) show(night.matches ? 'dark' : 'light') })
export const setMode = (m: Mode) => { try { localStorage.setItem('bishop-mode', m) } catch { /* Not remembered. */ } turn(() => show(m), () => modes(m, stands.at(-1)?.())) }
export const useMode = () => useSyncExternalStore(f => { watchers.add(f); return () => watchers.delete(f) }, () => (root.dataset.mode === 'dark' ? 'dark' : 'light') as Mode)
