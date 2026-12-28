import { useLayoutEffect, useRef } from 'react'
import { Board, type Paint } from '../art/board'
import { calm } from '../lib/motion'
import { cellFor, made } from './Reading'

/**
 * Covers a picture that may be explicit. The squares are made up, so they say nothing about it: hide the picture itself as well while this is on.
 * Once someone chooses to look, the squares turn away. The other way around, it's covered at once.
 */
export function Veil({ on }: { on: boolean }) {
  const box = useRef<HTMLElement>(null), board = useRef<Board>(null), now = useRef(on), first = useRef(true)
  now.current = on
  const paint: Paint = x => { const el = box.current!, w = el.clientWidth, h = el.clientHeight, s = cellFor(w); for (let r = 0; r * s < h; r++) for (let c = 0; c * s < w; c++) { x.fillStyle = made(c, r); x.fillRect(c * s, r * s, s, s) } }
  useLayoutEffect(() => {
    const el = box.current!, b = (board.current ??= new Board(el.firstElementChild as HTMLCanvasElement)), size = new ResizeObserver(() => fit())
    const fit = () => { if (el.clientWidth && b.fit(el.clientWidth, el.clientHeight, cellFor(el.clientWidth))) b.set(now.current ? paint : () => {}) }
    fit(); size.observe(el)
    return () => { size.disconnect(); b.stop() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return }
    if (on || calm()) board.current!.set(on ? paint : () => {}); else board.current!.turn(() => {}, (across, down, chance) => 0.5 * (across + down) * 0.5 + 0.5 * chance, 420, 0)
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return <i ref={box} aria-hidden="true" className="reading"><canvas /></i>
}
