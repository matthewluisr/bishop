import { useEffect, useRef, useState } from 'react'
import { dyed, dyes } from '../../art/dye'
import type { Says } from '../../art/inks'
import { BOX, drops } from '../../art/maps'
import { Stream } from '../../art/stream'
import { useMode } from '../../lib/mode'
import { calm } from '../../lib/motion'
import { onStill, stopped } from '../../lib/still'
import { Still, useAlive } from '../../ui/Water'

export type Answer = 'nothing' | 'yes' | 'look' | 'no' | 'failed'
const inks: Record<Answer, Says> = { nothing: 'plain', failed: 'plain', yes: 'yes', look: 'look', no: 'no' }
/** How long a part takes to change its color, and over which part of a step two colors run into each other. */
const TURN = 1100, SOFT = 0.5
/** The pieces of the stream: which picture, where its middle is (as a part of the width and of the height), how large it is, and whether it's turned to the other side or upside down. The thick ones are where there's room between two photos, and the curls of the others go over and under them. */
const pieces: [picture: 0 | 1 | 2 | 3, x: number, y: number, size: number, other: boolean, down: boolean][] = [
  [1, 0.01, 0, 1.05, true, false], [0, 0.18, 0.02, 1.02, false, true], [0, 0.29, -0.02, 1.12, false, false], [1, 0.45, 0.02, 1.12, true, true], [1, 0.58, -0.02, 1, true, false], [0, 0.735, 0, 1.1, false, true], [1, 0.835, 0.02, 1.12, true, false], [0, 0.995, -0.02, 1.05, false, false],
  [2, 0.24, -0.1, 1.15, false, false], [3, 0.6, 0.12, 1.2, true, false], [2, 0.77, -0.1, 1.15, false, true], [3, 0.12, 0.1, 1.1, true, true],
]
/** How many pixels it takes to dissolve at both ends, and above and below. */
const ENDS = 60, SIDES = 44
/** The stream in gray, as large as `el` on this screen, or `null` while there's no room for it. */
function sizeOf(el: HTMLElement) { const scale = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(el.clientWidth * scale), h = Math.round(el.clientHeight * scale); return w < 20 || h < 20 ? null : { w, h, scale } }
async function pieced(w: number, h: number) {
  const pictures = await drops(), x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.globalCompositeOperation = 'lighten'
  for (const [i, px, py, size, other, down] of pieces) { const u = (size * h) / BOX.h; x.setTransform(other ? -u : u, 0, 0, down ? -u : u, px * w, h * (0.5 + py)); x.drawImage(pictures[i], BOX.x - 60, BOX.y - 48, BOX.w, BOX.h) }
  x.resetTransform(); return x
}
const dyesOf = (a: Answer, night: boolean) => dyes(inks[a], 0, night, a === 'nothing' || a === 'failed' ? 0.5 : 1)

/**
 * The stream that carries a photo through the four steps, made of the same ink as everything else.
 * It's gray until a step has its answer. Then that part takes the color of the answer, from left to right, because that's how the check goes.
 * It flows the same way for as long as someone can see it. Where nothing can flow, it's a still picture.
 */
export function Way({ answers }: { answers: Answer[] }) {
  const alive = useAlive(), [lost, setLost] = useState(false)
  return alive && !lost ? <><Flowing answers={answers} onLost={() => setLost(true)} /><Still /></> : <Standing answers={answers} />
}

const order = Object.keys(inks) as Answer[], numbers = (all: Answer[]) => all.map(a => order.indexOf(a))
function Flowing({ answers, onLost }: { answers: Answer[]; onLost: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), night = useMode() === 'dark', all = answers.join(), dark = useRef(night), paint = useRef(() => {}), turn = useRef((_: Answer[]) => {}), lost = useRef(onLost); lost.current = onLost
  useEffect(() => {
    // Every canvas gives out only one of these, and it goes away with the canvas.
    const el = canvas.current!, stream = Stream.on(el); if (!stream) { lost.current(); return }
    let gone = false, ready = false, seen = true, frame = 0, last = 0, time = 40, pace = stopped() ? 0 : 1, latest = 0, from = answers, to = answers, change = 1
    const draw = () => { if (ready) stream.show(time, numbers(from), numbers(to), change) }
    const go = () => { if (!frame && ready && seen && !gone && (!stopped() || pace > 0 || change < 1)) { last = 0; frame = requestAnimationFrame(tick) } }
    const tick = (now: number) => {
      const gap = last ? now - last : 33; frame = requestAnimationFrame(tick)
      if (gap < 26 && change === 1) return // Slow ink looks the same at half the pictures.
      last = now; const s = Math.min(gap, 50) / 1000
      pace = Math.min(1, Math.max(0, pace + (stopped() ? -s : s) / 0.9)); time += s * pace; change = Math.min(1, change + (s * 1000) / TURN); draw() // It comes to rest slowly, not all at once.
      if (!seen || (stopped() && !pace && change === 1)) { cancelAnimationFrame(frame); frame = 0 }
    }
    const fit = async () => {
      const mine = ++latest, room = sizeOf(el); if (!room) { ready = false; return }
      const x = await pieced(room.w, room.h); if (gone || mine !== latest) return
      stream.fill(x.canvas, order.map(a => dyesOf(a, dark.current)), SOFT, ENDS * room.scale); ready = true; draw(); go()
    }
    paint.current = () => void fit()
    turn.current = next => { if (next.join() === to.join()) return; from = to; to = next; change = calm() ? 1 : 0; draw(); go() }
    const size = new ResizeObserver(() => void fit()), sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go() }), off = onStill(go), end = (e: Event) => { e.preventDefault(); if (!gone) lost.current() }
    size.observe(el); sight.observe(el); el.addEventListener('webglcontextlost', end)
    return () => { gone = true; cancelAnimationFrame(frame); size.disconnect(); sight.disconnect(); off(); el.removeEventListener('webglcontextlost', end) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (dark.current !== night) { dark.current = night; paint.current() } }, [night])
  useEffect(() => turn.current(answers), [all]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} aria-hidden="true" className="way-field" />
}

interface Picture { x: CanvasRenderingContext2D; w: number; h: number; /** The tinted stream, once for each color it has needed so far. */ of: (a: Answer) => OffscreenCanvas; shown: Answer[] }

/** The same as a still picture. */
function Standing({ answers }: { answers: Answer[] }) {
  const canvas = useRef<HTMLCanvasElement>(null), night = useMode() === 'dark', want = useRef(answers), now = useRef<Picture | null>(null), all = answers.join()
  want.current = answers
  /** Shows how it goes from one state to the next, up to a point in time from 0 to 1. Someone can leave the page at any moment, and then there's nothing to paint on. */
  const paint = (from: Answer[], to: Answer[], t = 1) => {
    if (!now.current) return
    const { x, w, h, of } = now.current, n = to.length, part = new OffscreenCanvas(w, h), y = part.getContext('2d')!
    /** Everything right of a point turns into another color, softly. */
    const onwards = (at: number, soft: number, a: Answer) => {
      const g = x.createLinearGradient(at - soft, 0, at + soft, 0); for (const k of [0, 0.25, 0.5, 0.75, 1]) g.addColorStop(k, `rgb(0 0 0 / ${k * k * (3 - 2 * k)})`)
      y.globalCompositeOperation = 'copy'; y.drawImage(of(a), 0, 0); y.globalCompositeOperation = 'destination-in'; y.fillStyle = g; y.fillRect(0, 0, w, h)
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; x.drawImage(part, 0, 0)
    }
    const wide = w / n, soft = (wide * SOFT) / 2
    x.globalCompositeOperation = 'copy'; x.drawImage(of(to[0]), 0, 0)
    // The parts from left to right. In one that's changing, the new color has only come this far.
    to.forEach((a, i) => {
      if (i && (a !== to[i - 1] || (t < 1 && from[i - 1] !== to[i - 1]))) onwards(i * wide, soft, a)
      if (t < 1 && from[i] !== a) onwards((i - 0.3 + 1.6 * t) * wide, soft, from[i])
    })
  }
  useEffect(() => {
    const el = canvas.current!; let latest = 0
    const fit = async () => {
      const mine = ++latest, room = sizeOf(el); if (!room) { now.current = null; return }
      const { w, h, scale } = room, x = await pieced(w, h), seen = new Map<Answer, OffscreenCanvas>(); if (mine !== latest) return
      // It dissolves before it gets to the edges.
      x.globalCompositeOperation = 'multiply'
      for (const [ax, ay, bx, by] of [[0, 0, ENDS * scale, 0], [w, 0, w - ENDS * scale, 0], [0, 0, 0, SIDES * scale], [0, h, 0, h - SIDES * scale]]) { const g = x.createLinearGradient(ax, ay, bx, by); for (const k of [0, 0.25, 0.5, 0.75, 1]) { const v = Math.round(255 * k * k * (3 - 2 * k)); g.addColorStop(k, `rgb(${v} ${v} ${v})`) } x.fillStyle = g; x.fillRect(0, 0, w, h) }
      const gray = x.getImageData(0, 0, w, h), of = (a: Answer) => { if (!seen.has(a)) seen.set(a, dyed(gray, dyesOf(a, night))); return seen.get(a)! }
      el.width = w; el.height = h; now.current = { x: el.getContext('2d')!, w, h, of, shown: want.current }; paint(want.current, want.current)
    }, size = new ResizeObserver(() => void fit())
    size.observe(el)
    return () => { latest = -1; now.current = null; size.disconnect() }
  }, [night]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const from = now.current?.shown, to = want.current
    if (!from || from.join() === all) return
    now.current!.shown = to
    if (calm()) { paint(to, to); return }
    const start = performance.now()
    let frame = requestAnimationFrame(function turn(time) { const t = Math.min(1, Math.max(0, (time - start) / TURN)); paint(from, to, t); if (t < 1) frame = requestAnimationFrame(turn) })
    return () => { cancelAnimationFrame(frame); paint(to, to) }
  }, [all]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} aria-hidden="true" className="way-field" />
}
