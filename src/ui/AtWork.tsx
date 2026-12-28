import { Pause, Play } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'
import { calm } from '../lib/motion'
import { setStill, useStill } from '../lib/still'
import { scanTo } from '../table/Table'

/*
 * An engine at work: a thin bar of light passes over what's being checked. It covers nothing, and a photo under it stays as it is.
 * It means one thing only: an engine is working right now. Don't use it as decoration.
 */
const PASS = 1700
/** Where the bar is after so many milliseconds, from 0 to 1 and back. It slows down at either end, as a hand with a lamp would. */
const swing = (ms: number) => 0.5 - 0.5 * Math.cos((ms / PASS) * Math.PI)
let bars: { el: HTMLElement; scene: HTMLElement | null }[] = [], frame = 0, from = 0
function pass(now: number) {
  frame = bars.length ? requestAnimationFrame(pass) : 0
  if (!frame) { from = 0; return }
  from ||= now
  const k = swing(now - from), wide = new Map<HTMLElement, number>()
  // On a check it's one bar for everything on the board: it goes from the first photo over the bishop to the second.
  for (const { el, scene } of bars) {
    const box = el.parentElement!.getBoundingClientRect(), prints = scene ? [...scene.querySelectorAll('.print')].map(p => p.getBoundingClientRect()) : [box], left = Math.min(...prints.map(r => r.left)) - (scene ? 40 : 0), right = Math.max(...prints.map(r => r.right)) + (scene ? 40 : 0), x = left + (right - left) * k
    el.style.translate = `${x - box.left}px 0`
    if (scene) wide.set(scene, x)
  }
  for (const x of wide.values()) scanTo(x)
}
/** Lies over something with a box of its own. */
export function Reading({ on }: { on: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!on || calm()) return
    const bar = { el: ref.current!, scene: ref.current!.closest<HTMLElement>('.scene') }
    bars.push(bar); frame ||= requestAnimationFrame(pass)
    return () => { bars = bars.filter(b => b !== bar) }
  }, [on])
  return on && <span aria-hidden="true" className="reading"><i ref={ref} style={calm() ? { left: '50%' } : { translate: '-9999px 0' }} /></span>
}

/** The small version, for a heading or a row: a chess clock whose hand is running. It stands where the sign of the result will be. */
export const AtWork = ({ className = 'size-[1.4em]' }: { className?: string }) => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className={`at-work shrink-0 ${className}`}>
    <path className="fill-strong" d="M8.500 4.600h5.400v3.800H8.500zM18.100 2.600h5.400v5.800h-5.400zM4 7.900h24a2.600 2.600 0 0 1 2.600 2.600v14.700a2.600 2.600 0 0 1-2.600 2.600H4a2.600 2.600 0 0 1-2.600-2.600V10.500A2.600 2.600 0 0 1 4 7.900Z" />
    <circle cx="9.800" cy="17.900" r="6.100" className="fill-ground" /><circle cx="22.200" cy="17.900" r="6.100" className="fill-ground" />
    <g className="stroke-strong" strokeWidth="1.800" strokeLinecap="round"><path className="runs" style={{ transformOrigin: '9.800px 17.900px' }} d="M9.800 17.900V13.700" /><path d="M22.200 17.900l2.900-2.700" /></g>
  </svg>
)

/** Stops the slow movement of the camera, and starts it again. */
export function Still() {
  const { t } = useI18n(), still = useStill(), name = t(still ? 'letMove' : 'holdStill'), Icon = still ? Play : Pause
  return calm() ? null : <button type="button" data-ask="picture" onClick={() => setStill(!still)} aria-label={name} title={name} className="still btn btn-paper"><Icon size={16} strokeWidth={2.2} aria-hidden="true" /></button>
}
