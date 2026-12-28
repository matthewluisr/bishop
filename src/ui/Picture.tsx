import { useEffect, useLayoutEffect, useRef } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Scene } from '../art/plates'
import type { Three } from '../art/press'
import { box, leave, show, type Want } from '../art/stage'
import { useI18n } from '../i18n'
import { useMode } from '../lib/mode'
import { calm } from '../lib/calm'
import { setStill, useStill } from '../lib/still'
import { useSession } from '../session'

/** Calm lines and nothing else; lines that part around a place where nothing stands yet; and the bishop, risen there. */
export const FLAT: Three = [0, 0, 0], PARTED: Three = [1, 1, 0], RISEN: Three = [1, 1, 1]
/**
 * Where the large picture stands on a page: an empty box as high as the logo's 120 units. `art/stage.ts` prints the picture behind the page and keeps it from one page to the next, so all of this only says what it should look like here.
 * The lines thin out into bare paper around everything that's marked with `data-clear`, and also on the sides that it names, as far as the edge: `left up down` for a column of words, `left right up` for a bar on top. `--clear` says how softly, and `--firm` the same for a piece, which stands closer to the words than the lines around it.
 */
export function Picture({ className = '', quiet, ...want }: Want & { className?: string }) {
  const ref = useRef<HTMLElement>(null), { me, ended } = useSession(), still = useStill() || quiet || (ended && !!me) // Nobody can see it behind the cover of `Again`.
  useLayoutEffect(() => { show(ref.current!, { ...want, quiet: still }) })
  useLayoutEffect(() => { const el = ref.current!; return () => leave(el) }, [])
  return <i ref={ref} aria-hidden="true" className={`spot ${want.full ? 'full' : ''} ${className}`} />
}

/** Stops the lines behind the page, and lets them move again. */
export function Still() {
  const { t } = useI18n(), still = useStill(), name = t(still ? 'letMove' : 'holdStill'), Icon = still ? Play : Pause
  return calm() ? null : <button type="button" data-ask="picture" onClick={() => setStill(!still)} aria-label={name} title={name} className="still"><Icon size={16} strokeWidth={2} aria-hidden="true" /></button>
}

/** A small print of its own, in a box on a page. It stands still. `room` says how much of the box's height the mark takes, and `x` how far to the right its middle is. */
export function Print({ scene = 'bishop', up, gray, room = 1.12, x = 0.5, bare = 0, className = '' }: { scene?: Scene; up?: Three; gray?: boolean; room?: number; x?: number; /** How much of it is left bare for words, from the left. */ bare?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), mode = useMode()
  useEffect(() => {
    const c = ref.current!, frame = c.parentElement!
    let turn = 0
    const fit = () => {
      const w = frame.clientWidth, h = frame.clientHeight, mine = ++turn, unit = (h * room) / 120
      if (w > 8 && h > 8) void box(c, w, h, scene, { mid: w * x, top: h * (1 - room) * 0.4, unit, ...(up && { up }), gray: gray ? 1 : 0, clear: bare ? [{ x0: -1e5, y0: -1e5, x1: w * bare, y1: 1e5, soft: w * 0.26, firm: w * 0.12 }] : [] }, () => mine === turn).then(() => { c.dataset.ready = '' })
    }
    const size = new ResizeObserver(fit)
    size.observe(frame)
    return () => { turn = -1; size.disconnect() }
  }, [scene, mode, up?.join(), gray, room, x, bare]) // eslint-disable-line react-hooks/exhaustive-deps
  return <i aria-hidden="true" className={`print ${className}`}><canvas ref={ref} /></i>
}
