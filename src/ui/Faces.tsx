import { useLayoutEffect, useRef } from 'react'
import { Board, cells, face, fill, side, type Paint } from '../art/board'
import { standsAt, useMode } from '../lib/mode'
import { calm } from '../lib/motion'

/** What the faces say: nothing yet, yes, or no. When an answer is unclear they stay as they are, and the space between them turns yellow. */
export type Says = 'nothing' | 'yes' | 'no'
const inks: Record<Says, string> = { nothing: '--tint', yes: '--says-yes', no: '--says-no' }

interface Props { says?: Says; /** Two of them, for two photos. */ pair?: boolean; /** How alike the photos are, from 0 to 1. The more alike, the closer the faces stand. */ near?: number; /** A person has to look. */ look?: boolean }
/**
 * The face of the logo that holds what's being checked, or both of them. They lie behind it, cut in quarter squares, and fill the box around them.
 * They take the color of the answer square by square, once it's known. Moving earlier would promise one. The size comes from `--u` in `index.css`.
 * When two photos are very much alike, the faces meet over the head of the bishop, and the piece is whole.
 */
export function Faces({ says = 'nothing', pair, near = 0.5, look }: Props) {
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), board = useRef<Board>(null), night = useMode() === 'dark', state = [says, near, look, night].join(), last = useRef(''), draw = useRef<() => Paint>(null!), piece = useRef<{ faces: Uint8Array; cols: number; shift: number; head: number; foot: number } | null>(null)
  draw.current = () => {
    const el = box.current!, w = el.clientWidth, h = el.clientHeight, u = (el.firstElementChild as HTMLElement).offsetWidth / 100, q = side() / 4, cols = Math.ceil(w / q), rows = Math.ceil(h / q), css = getComputedStyle(el), color = (name: string) => css.getPropertyValue(name).trim()
    // For two faces, a square lies exactly in the middle, so both sides of the bishop are the same.
    const top = Math.round((h - 120 * u) / q) * q, gap = pair ? (1 - near) * (el.children[1] as HTMLElement).offsetWidth : 0, shift = pair ? ((w / 2 + q / 2) % q) - q : 0, whole = pair && says === 'yes' && gap < 1.6 * side(), m = w / 2
    const on = cells(cols + 1, rows, x => {
      x.scale(1 / q, 1 / q); x.translate(-shift, 0)
      if (!pair) { face(w, top, u)(x); return }
      face(m - gap / 2, top, u)(x); face(m + gap / 2, top, u, true)(x)
      // Its ball is five squares wide, without the corners, and stands one square above the tip.
      if (whole) { const tip = Math.round((top + 20.8 * u) / q) * q; x.fillRect(m - gap, -h, 2 * gap, h + tip); x.clearRect(m - 2.5 * q, tip - 5 * q, 5 * q, 3 * q); x.clearRect(m - 1.5 * q, tip - 6 * q, 3 * q, 5 * q) }
    })
    el.parentElement!.style.setProperty('--gap', `${gap}px`)
    // The edge of the band leaves the ball free. From light to dark, this is the bishop that turns first.
    const page = el.closest('.pair-box')?.parentElement
    piece.current = whole && page ? { faces: on, cols: cols + 1, shift, head: top + 20.8 * u - 6 * q, foot: top + 107 * u } : null
    if (whole) page?.style.setProperty('--hole', `${Math.round((m - side()) / (side() / 2)) * (side() / 2)}px`); else page?.style.removeProperty('--hole')
    return x => { if (look) { x.fillStyle = color('--marker'); x.fillRect(0, 0, w, h) } x.translate(shift, 0); x.fillStyle = color(inks[says]); fill(x, on, cols + 1, q) }
  }
  // Drawn before the page shows, and again when it gets another size. Only an answer turns the squares one by one.
  useLayoutEffect(() => {
    const el = box.current!, b = (board.current ??= new Board(canvas.current!)), now = () => { if (b.fit(el.clientWidth, el.clientHeight)) b.set(draw.current()) }, size = new ResizeObserver(now)
    now(); size.observe(el)
    const gone = pair ? standsAt(() => { const p = piece.current, r = el.getBoundingClientRect(); return p && r.top + p.head > 1.4 * side() && r.top + p.foot < innerHeight ? { left: r.left + p.shift, top: r.top, cols: p.cols, faces: p.faces } : null }) : null
    return () => { size.disconnect(); b.stop(); gone?.() }
  }, [])
  useLayoutEffect(() => {
    const was = last.current
    last.current = state
    if (!was || was === state) return
    if (calm() || was.split(',')[3] !== String(night)) board.current!.set(draw.current())
    else board.current!.turn(draw.current(), (across, down, chance) => (pair ? 0.55 * (1 - Math.abs(across - 0.5) * 2) + 0.1 * down : 0.62 * across) + 0.36 * chance)
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps
  return <i ref={box} aria-hidden="true" className="faces"><i className="invisible absolute w-[calc(100*var(--u))]" /><i className="invisible absolute w-[var(--most,0px)]" /><canvas ref={canvas} /></i>
}
