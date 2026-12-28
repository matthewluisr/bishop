import { clamp, step } from '../../art/numbers'
import { calm } from '../../lib/motion'

/*
 * What the pictures beside the explanations have in common. One number says how far the story is: 0 is the first step, 1 the second and so on, and everything in between is on its way from one to the other.
 * So each picture grows out of the one before, forwards and backwards.
 */
const TURN = 1600 // Milliseconds from one step to the next.
export const FONT = '"Hanken Grotesk", sans-serif', NUM = '"Narrow Marks", "Azeret Mono", monospace'

export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const load = (url: string) => { const i = new Image(); i.src = url; return i }
export const fresh = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
export interface Box { x: number; y: number; w: number; h: number }
export const between = (a: Box, b: Box, k: number): Box => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k) })
/** A small deterministic bit of chance for each number, so everything goes the same way back. */
export const luck = (i: number, k = 0) => { const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

/** The part of a photo that's shown, the five points (eyes, nose, corners of the mouth), and the turn, size and shift that bring them to their places in a square of 112. All in its own pixels. */
export interface Spots { view: number[]; points: number[][]; at: number[] }
/** One of the photos, with its size and turn both as it was taken and once it's straight. */
export class Photo {
  private c: [number, number]; private turn: number; private size: number; private home: [number, number]
  constructor(readonly image: HTMLImageElement | HTMLCanvasElement, readonly shot: Spots) {
    const [a, b, x, y] = shot.at, n = shot.points.length
    this.c = [0, 1].map(k => shot.points.reduce((s, p) => s + p[k], 0) / n) as [number, number]
    this.turn = Math.atan2(b, a); this.size = Math.hypot(a, b); this.home = [a * this.c[0] - b * this.c[1] + x, b * this.c[0] + a * this.c[1] + y]
  }
  /** How the photo lies in a frame, `k` of the way to being straight. It returns where a point of the photo is on the canvas. */
  place(f: Box, k: number) {
    const { view: [vx, vy, vw] } = this.shot, s0 = f.w / vw, s1 = (this.size * f.w) / 112, s = Math.exp(mix(Math.log(s0), Math.log(s1), k)), r = this.turn * k
    const x = mix(f.x + (this.c[0] - vx) * s0, f.x + (this.home[0] * f.w) / 112, k), y = mix(f.y + (this.c[1] - vy) * s0, f.y + (this.home[1] * f.w) / 112, k), cos = Math.cos(r) * s, sin = Math.sin(r) * s
    return { x, y, r, s, at: ([px, py]: number[]) => [x + (px - this.c[0]) * cos - (py - this.c[1]) * sin, y + (px - this.c[0]) * sin + (py - this.c[1]) * cos] }
  }
  draw(x: CanvasRenderingContext2D, f: Box, k: number, round: number) {
    const p = this.place(f, k)
    x.save(); x.beginPath(); x.roundRect(f.x, f.y, f.w, f.h, round); x.clip(); x.translate(p.x, p.y); x.rotate(p.r); x.scale(p.s, p.s); x.imageSmoothingQuality = 'high'; x.drawImage(this.image, -this.c[0], -this.c[1]); x.restore()
  }
}

/** One canvas and the clock that drives it. It only runs while something moves and someone can see it. */
export abstract class Scene {
  protected x: CanvasRenderingContext2D; protected w = 0; protected h = 0; protected scale = 1; private frame = 0; private last = 0
  protected at = 0; protected goal = 0; protected still = false; protected night = false; private seen = true
  protected colors = { ink: '', quiet: '', paper: '', line: '', edge: '', yes: '', no: '' }
  constructor(protected canvas: HTMLCanvasElement) { this.x = canvas.getContext('2d')!; document.fonts.ready.then(() => { this.remake(); this.wake() }) }

  /** What's drawn once for a size and a mode. */
  protected abstract make(): void
  protected abstract paint(): void
  /** What moves besides the steps. It says whether there's more to come. */
  protected advance(_ms: number) { return false }
  /** For people who don't want movement: everything goes where it was going. */
  protected settle() {}
  /** What can be dragged, what already follows the pointer without a press, and what happens then. */
  get draggable() { return false }
  get follows() { return false }
  drag(_e: { offsetX: number; offsetY: number; movementX: number; movementY: number }) {}

  protected remake() {
    if (!this.w) return
    const style = getComputedStyle(this.canvas); for (const k of Object.keys(this.colors) as (keyof typeof this.colors)[]) this.colors[k] = style.getPropertyValue(`--${k}`).trim()
    this.make()
  }
  fit() {
    const { clientWidth: w, clientHeight: h } = this.canvas, scale = Math.min(devicePixelRatio || 1, 2)
    if (!w || !h || (w === this.w && h === this.h && scale === this.scale)) return
    Object.assign(this, { w, h, scale }); this.canvas.width = Math.round(w * scale); this.canvas.height = Math.round(h * scale); this.remake(); this.show()
  }
  mode(night: boolean) { this.night = night; this.remake(); this.wake() }
  /** Goes to a step. */
  to(n: number) { this.goal = n; this.wake() }
  move(when: { seen?: boolean; still?: boolean }) { Object.assign(this, when); this.wake() }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0; this.seen = false }
  protected wake() { if (!this.frame && this.seen) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick) } }
  private tick = (now: number) => {
    this.frame = 0
    const dt = Math.min(50, Math.max(1, now - this.last)); this.last = now
    let more = false
    if (calm()) { this.at = this.goal; this.settle() }
    else {
      const far = this.goal - this.at
      if (far) { const by = (dt / TURN) * Math.max(1, Math.abs(far)); this.at = Math.abs(far) <= by ? this.goal : this.at + Math.sign(far) * by; more = true }
      more = this.advance(dt) || more
    }
    this.show()
    if (more && this.seen) this.frame = requestAnimationFrame(this.tick)
  }
  private show() { if (this.w) { this.x.setTransform(this.scale, 0, 0, this.scale, 0, 0); this.x.clearRect(0, 0, this.w, this.h); this.paint() } }

  /** How far the story is, slowing down toward every step. */
  protected get story() { const n = Math.floor(this.at); return n + step(0, 1, this.at - n) }
  protected get rem() { return parseFloat(getComputedStyle(document.documentElement).fontSize) }
  protected text(s: string, x: number, y: number, { size = 0.95, weight = 500, color = this.colors.quiet, font = FONT, align = 'center' as CanvasTextAlign, alpha = 1 } = {}) {
    const c = this.x
    if (alpha <= 0.01) return
    c.globalAlpha = clamp(alpha); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.font = `${weight} ${size * this.rem}px ${font}`; c.fillText(s, x, y); c.globalAlpha = 1
  }
  /** Words on a patch of paper, so whatever is behind them doesn't get in the way. */
  protected tag(s: string, x: number, y: number, { size = 1.1, color = this.colors.ink, ground = this.colors.paper, alpha = 1 } = {}) {
    const c = this.x, rem = this.rem
    if (alpha <= 0.01) return
    c.font = `600 ${size * rem}px ${FONT}`; const wide = c.measureText(s).width / 2 + size * rem * 0.5, high = size * rem * 0.86
    c.globalAlpha = clamp(alpha); c.fillStyle = ground; c.beginPath(); c.roundRect(x - wide, y - high, wide * 2, high * 2, high); c.fill(); this.text(s, x, y + 1, { size, weight: 600, color, alpha })
  }
}
