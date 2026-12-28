import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { calm } from '../lib/motion'

const FIRST = 90, EACH = 26, BEAT = 45
/** Words that start as digits and settle into letters, one after another. Every letter has its own room from the start, so nothing around it moves. It's read out as plain text. */
export function Settle({ children: text }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (calm()) return
    const all = [...ref.current!.children] as HTMLElement[], began = performance.now(), pace = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pace')) || 1
    let frame = 0, beat = -1
    const step = (now: number) => {
      const n = Math.floor((now - began) / BEAT), at = Math.floor(((now - began) / pace - FIRST) / EACH)
      if (n !== beat) { beat = n; all.forEach((el, i) => { if (i < at || !el.textContent!.trim()) delete el.dataset.digit; else el.dataset.digit = String(Math.floor(Math.random() * 10)) }) }
      if (at <= all.length) frame = requestAnimationFrame(step)
    }
    step(began)
    return () => { cancelAnimationFrame(frame); all.forEach(el => delete el.dataset.digit) }
  }, [text])
  return <><span className="sr-only">{text}</span><span ref={ref} aria-hidden="true" className="settle">{[...text].map((c, i) => <span key={i}>{c}</span>)}</span></>
}

/** A headline that comes in letter by letter. Once it's all there, it's plain text again. See `.spell` in `index.css`. */
export function Spell({ children: text }: { children: string }) {
  const [done, setDone] = useState(calm), all = [...text]
  if (done) return text
  return <><span className="sr-only">{text}</span><span aria-hidden="true" className="spell">{all.map((c, i) => <span key={i} style={{ '--i': i } as CSSProperties} onAnimationEnd={i < all.length - 1 ? undefined : () => setDone(true)}>{c}</span>)}</span></>
}
