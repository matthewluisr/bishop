import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'
import { landscape } from '../art/landscape'
import { config } from '../config'
import { useMode } from '../lib/mode'
import { calm } from '../lib/motion'
import { useStill } from '../lib/still'
import { useSession } from '../session'
import type { Square } from './board'
import { baked, stills, stone } from './pictures'
import { coarse } from './print'
import { squareOf, stops } from './squares'
import { Stage, type Between, type Scene, type View } from './stage'
import type { ThingName } from './things'
import { views, type Look, type ViewName } from './views'

const picture = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i }
/** The two pieces with a picture in them. Neither shows a person: one has a view of hills, and the other the bishop itself. */
const prints: Partial<Record<ThingName, () => Promise<TexImageSource>>> = { screening: async () => landscape(), image: async () => coarse(await picture(stills.print!)) }
const art = (name: ThingName) => ({ bake: baked[name]!, map: baked[`${name}-table`]!, picture: prints[name] })

export type Stop = keyof typeof stops
/** What a page asks for. Sizes come from the place it keeps free, and the rest from what's usual for that kind of page: see `views.ts`. */
export interface Place extends Pick<Scene, 'at' | 'tone' | 'light' | 'scan' | 'groups' | 'rests' | 'rise' | 'calm'> { view: ViewName; /** It stays where it is in the window while the page scrolls over it. Otherwise it goes along with the page. */ fixed?: boolean; /** Another word for each place it can have on a page, so it notices when it has moved. */ where?: string }
interface Wanted extends Place, Scene {}
let stage: Stage | null = null, wanted: Wanted | null = null, live = false, over = false, scrolled = 0, way: { from: Stop; to: Stop; gone: number } | null = null
/** A computer that draws too slowly gets still pictures until this tab is closed, so nobody waits twice. Tests write `moves` there, to see the board move without a graphics card. */
const memory = { get: () => { try { return sessionStorage.getItem('bishop-board') } catch { return null } }, still: () => { try { sessionStorage.setItem('bishop-board', 'still') } catch { /* The next page finds out again. */ } } }
const watchers = new Set<() => void>(), tell = () => watchers.forEach(f => f()), watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f) } }
/** Whether someone scrolls the start page or an engine moves its light, only the drawing changes. The page itself needs to know when the still picture is another one. */
function want(w: Wanted | null, fresh = false) {
  const same = !fresh && w?.view === wanted?.view && w?.fixed === wanted?.fixed && w?.x === wanted?.x && w?.foot === wanted?.foot && w?.tall === wanted?.tall
  wanted = w
  stage?.show(w, w && way ? between(w) : null)
  if (!same) tell()
}

/** Next to a group's piece the camera looks between the two, and the board is lost in the haze where the words are. */
const byPiece = (w: Wanted): View => ({ x: w.x + innerHeight * 0.03, foot: w.foot - innerHeight * 0.025, tall: w.tall * 0.69, rise: w.rise, calm: [0.88, 0.6] })
const mixed = (a: number, b: number, k: number) => a + (b - a) * k
function between(w: Wanted): Between {
  const { from, to, gone } = way!, near = (s: Stop) => +(s !== ''), k = mixed(near(from), near(to), gone * gone * (3 - 2 * gone)), a: View = w, b = byPiece(w), open = w.calm ?? [2, 1.7]
  return { from: stops[from], to: stops[to], gone, beside: [-4.5 * k, 0], view: { x: mixed(a.x, b.x, k), foot: mixed(a.foot, b.foot, k), tall: mixed(a.tall, b.tall, k), rise: w.rise, calm: [mixed(open[0], b.calm![0], k), mixed(open[1], b.calm![1], k)] } }
}
/** The bishop goes along with someone who scrolls through the start page: from the piece of one group to that of the next. */
export function along(from: Stop, to: Stop, gone: number) {
  if (way && way.from === from && way.to === to && way.gone === gone) return
  const fresh = !way
  way = { from, to, gone }
  // Someone who comes back to the middle of the page sees it go there from the page they were on, in one move.
  if (wanted) fresh ? stage?.show(wanted, between(wanted)) : stage?.follow(between(wanted))
}
/** The same in one move, for someone who picks a group or points at its name. */
export function leap(to: Stop) {
  way = { from: to, to, gone: 1 }
  if (wanted) stage?.show(wanted, between(wanted))
}
/** Someone walks around the board to the other side. Says no when there's no board to be seen, or nothing that could move. */
export function around(dark: boolean) { if (!stage || !live || !wanted || calm()) return false; stage.walk(dark); return true }
/** Moves the bar of light that passes over photos while an engine works. */
export const scanTo = (x: number) => stage?.scan(x)

/** Tests say when time goes on, for pictures of any moment of a move. */
if (config.demo) Object.assign(window, { bishopTable: { hold: (on: boolean) => stage?.hold(on), go: (seconds: number, draw = true) => stage?.move(seconds, draw), get stage() { return stage } } })

/** Lays a still picture so that the bishop on it stands where the page has its place. Where words come to stand on its squares, the board ends before them. */
const laid = (w: Wanted) => {
  const { still: { foot, tall, reach }, calm: own }: Look = views[w.view], high = w.tall / tall, left = w.x - reach[0] * high, ends = !own && (w.calm ?? (over && w.groups ? [0.57, 0.38] : null)), maskImage = ends ? `linear-gradient(90deg, #0000 ${ends.map(v => `${w.x - v * w.tall - left}px`).join(', #000 ')})` : undefined
  return { left, top: w.foot - foot * high, height: high, maskImage }
}
/** The board stands behind every page, and stays there from one to the next. */
export function Table() {
  const box = useRef<HTMLDivElement>(null), dark = useMode() === 'dark', { me, ended } = useSession(), still = useStill() || (ended && !!me) /* Nobody can see it behind the cover of `Again`. */, now = useSyncExternalStore(watch, () => wanted), on = useSyncExternalStore(watch, () => live), kept = useRef(now)
  if (now) kept.current = now
  const w = kept.current, src = w && stills[`${w.view}-${dark ? 'dark' : 'light'}`]
  useEffect(() => {
    const canvas = document.createElement('canvas'), holder = box.current!, root = document.documentElement, only = () => { canvas.remove(); over = true; tell() }
    if (memory.get() === 'still') { only(); return }
    holder.append(canvas)
    try { stage = new Stage(canvas, art, { trust: memory.get() === 'moves', onSlow: memory.still, stone: [stone.dark!, stone.light!], dark: root.dataset.mode === 'dark', still, calm, onLive: (v, end) => { live = v; over ||= !!end; tell(); if (end) canvas.remove() }, onRoom: c => { if (c) root.style.setProperty('--room', c); else root.style.removeProperty('--room') } }) } catch { memory.still(); only(); return } // No WebGL, or no graphics card: the still pictures stay.
    const mine = stage, size = () => mine.size(holder.clientWidth, holder.clientHeight), back = () => { if (!document.hidden) mine.wake() }, point = (e: PointerEvent) => { if (e.pointerType === 'mouse') mine.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2) }, follow = () => { scrolled = scrollY }
    size(); if (wanted) want(wanted, true)
    const o = new ResizeObserver(size)
    o.observe(holder); document.addEventListener('visibilitychange', back); addEventListener('pointermove', point, { passive: true }); addEventListener('scroll', follow, { passive: true })
    return () => { o.disconnect(); document.removeEventListener('visibilitychange', back); removeEventListener('pointermove', point); removeEventListener('scroll', follow); mine.close(); canvas.remove(); stage = null; live = over = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage?.rest(still) }, [still])
  useEffect(() => { if (stage && !stage.walking(dark)) stage.walk(dark) }, [dark])
  return <div ref={box} aria-hidden="true" className="table-top" data-fixed={w?.fixed || undefined} data-live={on || undefined} data-empty={!now || undefined}>{src && <img key={src} src={src} alt="" style={laid(w!)} />}</div>
}

/** Keeps a place free on a page. The bishop stands on its lower edge, in the middle, and is as high as the place is. */
export function Stand({ className, at, ...place }: { className?: string; at?: Square } & Omit<Place, 'at'>) {
  const ref = useRef<HTMLDivElement>(null), { pathname } = useLocation(), { still: _, ...usual }: Look = views[place.view], scene = { ...usual, ...place, at: at ?? squareOf(pathname) }, now = useRef(scene), key = JSON.stringify(scene)
  now.current = scene
  const measure = () => {
    const r = ref.current?.getBoundingClientRect(), { fixed } = now.current
    if (!r?.width) { if (wanted) want(null); return } // There's no room for it in a narrow window.
    want({ ...now.current, x: r.left + r.width / 2, foot: r.bottom + (fixed ? 0 : scrollY), tall: r.height })
  }
  // What stands beside it can change with the same step, and a picture there has its size only a moment later.
  useLayoutEffect(() => { measure(); const id = requestAnimationFrame(measure); return () => cancelAnimationFrame(id) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const o = new ResizeObserver(measure), el = ref.current!
    o.observe(el); if (el.offsetParent) o.observe(el.offsetParent); addEventListener('resize', measure)
    return () => {
      o.disconnect(); removeEventListener('resize', measure)
      if (wanted && !wanted.fixed) stage?.shift(-scrolled) // The next page starts at its top, and what's on the board goes there from where it was seen last.
      scrolled = 0; wanted = null; way = null; queueMicrotask(() => { if (!wanted) want(null, true) }) // The next page may have a place for it as well.
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} aria-hidden="true" className={className} />
}
