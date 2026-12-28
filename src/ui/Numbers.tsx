import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react'
import { pictures } from '../art/pictures'
import { Plate } from '../art/plate'
import { here, ready } from '../art/numbers'
import { peopleHere, peopleReady, photoOf, type Scene } from '../art/scenes'
import { Pause, Play } from 'lucide-react'
import { useI18n } from '../i18n'
import { useMode } from '../lib/mode'
import { calm } from '../lib/motion'
import { setStill, useStill } from '../lib/still'
import { useSession } from '../session'

/** What lies over the picture on a full page. While someone points at that, the picture stays as it is. */
const COVERS = '.glass, header, dialog, button, a'
/**
 * A picture made of signs and digits. It fills the box around it, or the full page behind everything else. It's decoration, so it isn't read out.
 * Point at a photo to see it behind its digits. Anywhere else the field gathers around the pointer.
 */
export function Numbers({ scene = 'faces', up = true, alone, quiet = false, full = false }: { scene?: Scene; /** Which way the next change runs. */ up?: boolean; /** Only the left-hand face, waiting. */ alone?: boolean; /** In gray, and nothing moves. */ quiet?: boolean; full?: boolean }) {
  const box = useRef<HTMLDivElement>(null), plate = useRef<Plate>(null), night = useMode() === 'dark', { me, ended } = useSession(), still = useStill() || quiet || (ended && !!me) /* Nobody can see it behind the cover of `Again`. */, photo = quiet ? undefined : photoOf[scene]
  // Drawn before the page shows, so the face that was already there never blinks.
  useLayoutEffect(() => {
    const el = box.current!, p = (plate.current = new Plate(el, [...el.querySelectorAll('canvas')], scene, night, quiet))
    let live = true
    const start = () => { if (!live) return; p.fit(); el.dataset.ready = '' }, size = new ResizeObserver(() => { if (here) p.fit() }), seen = new IntersectionObserver(l => p.move({ seen: l.at(-1)!.isIntersecting }))
    if (here) start(); else ready.then(start)
    if (!peopleHere()) peopleReady.then(() => { if (live && here) p.again() })
    size.observe(el); seen.observe(el)
    return () => { live = false; p.stop(); size.disconnect(); seen.disconnect() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { plate.current!.mode(night) }, [night])
  useEffect(() => { plate.current!.move({ still }) }, [still])
  useEffect(() => { plate.current!.show(scene, up) }, [scene]) // eslint-disable-line react-hooks/exhaustive-deps
  const point = (e: PointerEvent | globalThis.PointerEvent) => { if (e.pointerType !== 'touch') plate.current!.point(full && (e.target as Element).closest?.(COVERS) ? undefined : e) }, leave = () => plate.current!.point()
  useEffect(() => {
    if (!full || quiet) return
    const { documentElement: root } = document
    addEventListener('pointermove', point, { passive: true }); root.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', point); root.removeEventListener('pointerleave', leave) }
  }, [full, quiet]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} aria-hidden="true" {...(!full && !quiet && { onPointerMove: point, onPointerLeave: leave })} className={`numbers ${full ? 'field' : ''} ${alone ? 'alone' : ''}`}>
      <i className="spot" />
      <canvas className="h l" /><canvas className="h r" /><canvas />
      {photo && pictures[photo] && <img key={photo} src={pictures[photo]} alt="" className="lens" />}
    </div>
  )
}

/** Stops the slow change of the picture behind the page, and starts it again. */
export function Still() {
  const { t } = useI18n(), still = useStill(), name = t(still ? 'letMove' : 'holdStill'), Icon = still ? Play : Pause
  return calm() ? null : <button type="button" data-ask="picture" onClick={() => setStill(!still)} aria-label={name} title={name} className="still glass"><Icon size={16} strokeWidth={2.2} aria-hidden="true" /></button>
}
