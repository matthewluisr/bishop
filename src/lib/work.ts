import { useId, useLayoutEffect, useRef } from 'react'

/** Work that would be gone if someone left now. When there's more than one kind, they're asked about the first of these. */
const kinds = ['upload', 'running', 'changes', 'results'] as const
export type Work = (typeof kinds)[number]
/** How work can be saved to a file: as a list, or the faces that were found. */
export type As = 'csv' | 'faces'
interface Held { kind: Work; /** Saves it to a file, where that's possible. */ save?: () => void | Promise<void>; as: As }
const held = new Map<string, Held>()
export const atRisk = (): Held | undefined => [...held.values()].sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind))[0]
/** They chose to let it go. */
export const letGoOfWork = () => held.clear()

/** Says that this part of a page holds work that's kept nowhere else. Bishop asks before anyone leaves it (`leaving.tsx`), and the browser before the tab closes. */
export function useWork(kind: Work | false, save?: Held['save'], as: As = 'csv') {
  const id = useId(), latest = useRef(save), saves = !!save
  latest.current = save
  useLayoutEffect(() => { // Not later: a form that closes because it was saved has nothing left to lose when the page changes with it.
    if (!kind) return
    held.set(id, { kind, save: saves ? () => latest.current?.() : undefined, as })
    return () => { held.delete(id) }
  }, [id, kind, saves, as])
}
addEventListener('beforeunload', e => { if (atRisk()) e.preventDefault() })
