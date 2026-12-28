import type { ReactNode } from 'react'
import { useMode } from '../lib/mode'
import { Piece } from '../ui/Brand'
import { called, route, SQUARE, spotOf, type Square } from './board'
import { stone } from './pictures'
import { squareOf } from './squares'

export interface MapPage { path: string; name: string; icon: ReactNode; /** Someone still has to ask for it. */ shut?: boolean; /** It isn't what was typed. */ off?: boolean }
const all = [...'87654321'].flatMap((rank, y) => [...'abcdefgh'].map((file, x) => ({ at: `${file}${rank}` as Square, x, y })))
/** Every square is its own cut of marble. */
const cut = ({ x, y }: { x: number; y: number }) => `${(x * 37 + y * 61) % 100}% ${(x * 71 + y * 29) % 100}%`
/**
 * The board from above, as a map of the site: every page's sign stands on its square, and the bishop on the page that's open. Pointing at a page, here or in the list beside it, shows the bishop's way there.
 * Whoever sits on Black's side sees the letters and numbers from there, as on the board itself.
 * It's only for the pointer. The list has the same pages, and works with a keyboard and a screen reader.
 */
export function BoardMap({ pages, here, lit, onPoint, onPick }: { pages: MapPage[]; /** The page that's open. */ here: string; /** The page someone points at. */ lit?: string; onPoint: (path?: string) => void; onPick: (path: string) => void }) {
  const dark = useMode() === 'dark', place = (s: Square) => { const [x, z] = spotOf(s); return { left: `${50 + (x / SQUARE - 0.5) * 12.5}%`, top: `${50 + (z / SQUARE - 0.5) * 12.5}%` } }
  const at = squareOf(here), to = lit !== undefined ? squareOf(lit) : at, way = to === at ? null : route(spotOf(at), spotOf(to)), shown = pages.find(p => p.path === lit) ?? pages.find(p => p.path === here)
  const signs = (list: string, side: string) => <span className={`map-${side}`}>{(dark ? [...list].reverse() : [...list]).map(c => <i key={c}>{c}</i>)}</span>
  return (
    <div aria-hidden="true" className="map" onPointerLeave={() => onPoint()}>
      <div className="map-frame">{signs('87654321', 'ranks')}{signs('abcdefgh', 'files')}
        <div className="map-board on-light">
          {all.map(s => <i key={s.at} style={{ ...place(s.at), backgroundImage: `url("${(s.x + s.y) % 2 ? stone.dark : stone.light}")`, backgroundPosition: cut(s) }} className={(s.x + s.y) % 2 ? 'dark' : undefined} />)}
          {pages.map(p => <span key={p.path} data-here={squareOf(p.path) === at || undefined} data-lit={p.path === lit || undefined} data-shut={p.shut || undefined} data-off={p.off || undefined} style={place(squareOf(p.path))} onPointerEnter={() => onPoint(p.path)} onMouseDown={e => e.preventDefault()} onClick={() => onPick(p.path)}>{p.icon}</span>)}
          {way && <svg key={to} viewBox="-36 -36 72 72">{['under', ''].map(c => <polyline key={c} className={c} points={way.join(' ')} pathLength={1} />)}</svg>}
          <b style={place(at)}><Piece /></b>
        </div>
      </div>
      <p>{shown && <><span className="square-name">{called(to, dark)}</span>{shown.name}</>}</p>
    </div>
  )
}
