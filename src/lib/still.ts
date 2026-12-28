import { useSyncExternalStore } from 'react'

const KEY = 'bishop-still', watchers = new Set<() => void>()
let still = (() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })()

/** The water behind the start page drifts slowly until someone stops it. That's kept on this computer. */
export const setStill = (v: boolean) => { still = v; try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { /* Not remembered. */ } watchers.forEach(f => f()) }
export const stopped = () => still
export const onStill = (f: () => void) => { watchers.add(f); return () => watchers.delete(f) }
export const useStill = () => useSyncExternalStore(onStill, stopped)
