import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../../api'
import { config } from '../../config'
import { onlyPoints } from '../../data/tour'
import type { Key } from '../../i18n'
import { useLeaving } from '../../leaving'
import { pageShown, until } from '../../lib/places'
import { useMe, useSession } from '../../session'
import { Guide } from './guide'
import { Stage } from './Stage'
import { useStops, type TourId } from './stops'

/** Starts a tour. The piece comes out of `from`, or else out of the logo. */
type Start = (id: TourId, from?: Element | null) => void
const Ctx = createContext<Start>(() => {}), OnCtx = createContext(false)
export const useTour = () => useContext(Ctx)
/** Whether someone is being shown around now. */
export const useTouring = () => useContext(OnCtx)
export { type TourId }
/** What a button says that starts the tour of a page. */
export const tourOf = (id: TourId): Key => (id === 'welcome' || onlyPoints.includes(id) ? 'tour_show' : 'tour_with')

/** Shows people around, if they like. Everything it does, it does on the page itself: see `guide.ts`. What it says is in `data/tour.ts`. */
export function Tours({ children }: { children: ReactNode }) {
  const [guide] = useState(() => new Guide()), stops = useStops(), go = useNavigate(), { leave } = useLeaving(), seen = useSeen()
  useEffect(() => { guide.visit = page => new Promise(done => leave(() => { go(page); until(() => pageShown() === page, 3000).then(done) }, () => done(false))) }, [guide, go, leave])
  const start = useCallback<Start>((id, from) => { if (id === 'welcome') seen(['tour']); guide.start(id, stops(id), from?.getBoundingClientRect()) }, [guide, stops, seen])
  const on = useSyncExternalStore(guide.watch, () => guide.state !== 'off')
  return <Ctx value={start}><OnCtx value={on}>{children}</OnCtx>{config.features.tour && <Stage guide={guide} />}</Ctx>
}

/** Remembers that this person has been shown something, so it isn't offered again, on this computer or on another one. */
export function useSeen() {
  const me = useMe(), { refresh } = useSession()
  return useCallback((what: string[]) => { const fresh = what.filter(w => !me.seen.includes(w)); if (fresh.length) api.markSeen(fresh).then(refresh, () => {}) }, [me.seen, refresh])
}
