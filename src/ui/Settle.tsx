import { useLayoutEffect, useRef, useState } from 'react'
import { canvas } from '../art/board'
import { calm } from '../lib/motion'

/** How coarse the words are, step by step, as parts of the size of their letters. */
const STEPS = [0.3, 0.2, 0.13, 0.08, 0.05], BEAT = 85
/** Words that start as coarse squares, which get finer until they can be read. They have their own room from the start, so nothing around them moves. They're read out as plain text. */
export function Settle({ children: text, wait = 0 }: { children: string; /** How long nothing shows yet, in milliseconds. A click or a key ends that. */ wait?: number }) {
  const box = useRef<HTMLSpanElement>(null), [done, setDone] = useState(calm)
  useLayoutEffect(() => {
    if (done) return
    const el = box.current!, word = el.firstElementChild!.firstChild as Text, c = el.lastElementChild as HTMLCanvasElement, css = getComputedStyle(el), size = parseFloat(css.fontSize), scale = Math.min(devicePixelRatio || 1, 2), pad = Math.ceil(size * 0.4), room = el.getBoundingClientRect(), w = room.width + 2 * pad, h = room.height + 2 * pad
    const plain = canvas(w * scale, h * scale, x => {
      x.scale(scale, scale); x.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; x.letterSpacing = css.letterSpacing; x.fillStyle = css.color; x.textBaseline = 'alphabetic'
      const up = x.measureText('H').fontBoundingBoxAscent, down = x.measureText('H').fontBoundingBoxDescent, range = document.createRange()
      for (const m of text.matchAll(/\S+/g)) { range.setStart(word, m.index); range.setEnd(word, m.index + m[0].length); const r = range.getClientRects()[0]; if (r) x.fillText(m[0], r.left - room.left + pad, r.top - room.top + pad + (r.height - up - down) / 2 + up) }
    })
    c.width = plain.width; c.height = plain.height; Object.assign(c.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${w}px`, height: `${h}px` })
    const x = c.getContext('2d')!, began = performance.now()
    let frame = 0, at = -1
    const step = (now: number) => {
      const k = Math.floor((now - began - wait) / BEAT)
      if (k >= STEPS.length) { setDone(true); return }
      if (k !== at && k >= 0) { at = k; const u = Math.max(2, Math.round(size * STEPS[k] * scale)), small = canvas(Math.ceil(c.width / u), Math.ceil(c.height / u), y => { y.imageSmoothingQuality = 'high'; y.drawImage(plain, 0, 0, c.width / u, c.height / u) }); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = false; x.drawImage(small, 0, 0, small.width * u, small.height * u) }
      frame = requestAnimationFrame(step)
    }
    const skip = () => setDone(true)
    step(began); addEventListener('pointerdown', skip); addEventListener('keydown', skip)
    return () => { cancelAnimationFrame(frame); removeEventListener('pointerdown', skip); removeEventListener('keydown', skip) }
  }, [text, wait, done])
  return done ? text : <span ref={box} data-coarse className="settle"><span>{text}</span><canvas aria-hidden="true" /></span>
}
