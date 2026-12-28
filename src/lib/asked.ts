import { useEffect, useRef } from 'react'

/** Things the assistant asks of another part of the site. If that isn't there yet, it takes them once it is. */
interface Wishes {
  /** The filters of the activity log. */
  filters: { search?: string; area?: string; outcome?: string; from?: string; to?: string }
  /** A question for the assistant itself, from somewhere on the page. */
  question: string
}
const held: Partial<Wishes> = {}, takers: { [K in keyof Wishes]?: (w: Wishes[K]) => void } = {}
export function wish<K extends keyof Wishes>(what: K, w: Wishes[K]) { const take = takers[what]; if (take) take(w); else held[what] = w }
export function useWish<K extends keyof Wishes>(what: K, take: (w: Wishes[K]) => void) {
  const latest = useRef(take)
  latest.current = take
  useEffect(() => {
    const mine = (w: Wishes[K]) => latest.current(w), waiting = held[what] as Wishes[K] | undefined
    Object.assign(takers, { [what]: mine })
    if (waiting !== undefined) { delete held[what]; mine(waiting) }
    return () => { if ((takers as Record<string, unknown>)[what] === mine) delete takers[what] }
  }, [what])
}
