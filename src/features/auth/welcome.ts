import { useEffect, useState } from 'react'
import type { Me } from '../../api'
import { enter } from '../../lib/motion'
import { useSession } from '../../session'

const HOLD = 1200
/** "Sari" for Sari Wulandari. Skips titles and initials, and what comes after a comma: "Dr. M. Rizky Pratama, M.Kom." is Rizky. */
const firstName = (name: string) => { const words = name.split(',')[0].trim().split(/\s+/); return words.find(w => !/\.|^\p{Lu}{1,2}$/u.test(w)) ?? name }

/** Greets someone who just signed in, then lets them in. It lasts just over a second, and a click or a key goes straight on. */
export function useWelcome() {
  const { setMe } = useSession(), [who, greet] = useState<Me | null>(null)
  useEffect(() => {
    if (!who) return
    const stop = () => { clearTimeout(id); removeEventListener('pointerdown', go); removeEventListener('keydown', key) }
    const go = () => { stop(); enter(() => setMe(who)) }, key = (e: KeyboardEvent) => { if (!e.repeat) go() }, id = setTimeout(go, HOLD)
    addEventListener('pointerdown', go); addEventListener('keydown', key)
    return stop
  }, [who, setMe])
  return [who && firstName(who.displayName), greet] as const
}
