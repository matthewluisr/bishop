import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Pause, Play } from 'lucide-react'
import { alive, onAlive, want, type Picture } from '../art/stage'
import { useI18n } from '../i18n'
import { setStill, useStill } from '../lib/still'

/** What the water behind the site shows while this part of a page is there. It's decoration, so it isn't read out. */
export function useWater(picture: Picture | null) {
  const key = useRef({}).current
  useLayoutEffect(() => { want(key, picture) }, [JSON.stringify(picture)]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => () => want(key, null), [key])
}

/** Whether ink can flow on this computer. */
export const useAlive = () => useSyncExternalStore(onAlive, alive)

/** Stops the slow flow of the ink, and starts it again. It's only there where something flows. */
export function Still() {
  const { t } = useI18n(), still = useStill(), name = t(still ? 'letMove' : 'holdStill'), Icon = still ? Play : Pause
  return !useAlive() ? null : <button type="button" data-ask="picture" onClick={() => setStill(!still)} aria-label={name} title={name} className="still"><Icon size={16} strokeWidth={2} aria-hidden="true" /></button>
}
