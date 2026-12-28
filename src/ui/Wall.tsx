import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { drawable, peopleReady, type Scene } from '../art/scenes'
import { Wall as Board, type Look } from '../art/wall'
import { useI18n } from '../i18n'
import { standsAt, useMode } from '../lib/mode'
import { calm } from '../lib/motion'
import { setStill, useStill } from '../lib/still'
import { useSession } from '../session'
import { Pause, Play } from './icons'

/** What lies over the wall. While someone points at that, no squares open. */
const COVERS = 'header, dialog, button, a, input, [data-page]'
interface Props {
  /** What it opens up to. */ scene?: Scene; /** Which way the next change runs. */ way?: 'up' | 'down'; /** The picture that probably comes after this one, so it's ready in time. */ next?: Scene
  /** The part of the page with a color of its own. The wall on the left turns into that as it passes. */ page?: RefObject<HTMLElement | null>
  /** The opening is closing, because there's nothing here. */ shut?: boolean
  /** In a box on the page, instead of behind all of it. That one is blue in both modes, and nothing moves. The picture is on the right of it, or in the middle. */ boxed?: 'side' | 'middle'
}
/** The wall of squares behind the start page, signing in and pages with one message. It's decoration, so it isn't read out. */
export function Wall({ scene = 'faces', way = 'up', next, page, shut, boxed }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), wall = useRef<Board>(null), was = useRef(scene), dark = useMode() === 'dark', night = dark && !boxed, { me, ended } = useSession(), still = useStill() || !!boxed || (ended && !!me) /* Nobody can see it behind the cover of `Again`. */
  const look: Look = { night, page: night ? '#141414' : '#ffffff', rise: night ? '#26282d' : '#ffffff', shut }
  // Drawn before the page shows, so it never blinks when one page turns into the next.
  useLayoutEffect(() => {
    const w = (wall.current = new Board(canvas.current!, scene, look, boxed ?? false)), size = new ResizeObserver(() => w.fit())
    let live = true
    w.fit(); size.observe(canvas.current!.parentElement!)
    if (!drawable('face')) peopleReady.then(() => { if (live) w.again() })
    const gone = boxed ? null : standsAt(() => w.stand())
    return () => { live = false; w.stop(); size.disconnect(); gone?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { wall.current!.again(look) }, [night, shut]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { wall.current!.hold(still) }, [still])
  // The second face comes in from its own side.
  useEffect(() => { if (was.current === 'one' && scene === 'faces') wall.current!.show(scene, 'left', 820); else wall.current!.show(scene, way); was.current = scene }, [scene]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!next) return; const id = setTimeout(() => wall.current!.prepare(next), 900); return () => clearTimeout(id) }, [next])
  useLayoutEffect(() => {
    if (!page) return
    let frame = 0
    const above = page.current?.parentElement?.querySelector('.open > div')
    const move = () => { frame = 0; const r = page.current?.getBoundingClientRect(), words = above?.getBoundingClientRect(); wall.current?.move(r ? [r.top, r.bottom] : null, r && words && r.top - words.bottom) }, later = () => { frame ||= requestAnimationFrame(move) }, size = new ResizeObserver(later)
    move(); size.observe(page.current!); if (above) size.observe(above) /* The page moves down when more comes in above it. */; addEventListener('scroll', later, { passive: true }); addEventListener('resize', later)
    return () => { cancelAnimationFrame(frame); size.disconnect(); removeEventListener('scroll', later); removeEventListener('resize', later) }
  }, [page])
  useEffect(() => {
    if (boxed) return
    const point = (e: PointerEvent) => { if (e.pointerType !== 'touch' && !(e.target as Element).closest?.(COVERS)) wall.current!.point(e.clientX, e.clientY) }
    addEventListener('pointermove', point, { passive: true }); return () => removeEventListener('pointermove', point)
  }, [boxed])
  return boxed ? <canvas ref={canvas} aria-hidden="true" /> : <div aria-hidden="true" className="wall"><canvas ref={canvas} /></div>
}

/** Stops the slow change of the squares around the opening, and starts it again. */
export function Still() {
  const { t } = useI18n(), still = useStill(), name = t(still ? 'letMove' : 'holdStill'), Icon = still ? Play : Pause
  return calm() ? null : <button type="button" data-ask="picture" onClick={() => setStill(!still)} aria-label={name} title={name} className="on-wall black still key"><Icon /></button>
}
