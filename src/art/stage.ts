import { config } from '../config'
import { calm } from '../lib/calm'
import type { Scene } from './plates'
import { MOST, Press, printed, RING, RISES, SUNK, type Clear, type Inks, type Setting, type Three, type View } from './press'
import { clamp, step, type Relief } from './relief'
import { words } from './words'
import { slowly, Workshop } from './workshop'

/*
 * The large picture behind the pages. There's one for the whole site, and it stays from page to page: a page only says what should be printed and where its middle line is, and the lines bend there.
 * It's printed when something changes, and never when nothing does.
 */

/** What a page asks for. */
export interface Want {
  scene?: Scene
  /** How far the lines should have parted on the left and on the right, and how far the piece should have risen. */
  up?: Three
  /** Nobody has asked for an answer yet, or there isn't one: everything is gray. */
  gray?: boolean
  /** Two photos: when it's `no`, the place of the piece stays empty: the lines end at its outline. `look` is for a person to decide: there, the empty paper turns yellow. */
  answer?: 'yes' | 'no' | 'look'
  /** One photo: with `yes` the lines swing calmly on from it, and with `no` they break up into the dots of a printed picture. */
  one?: boolean
  /** An engine is at work, so the lines run. */
  works?: boolean
  /** It fills the window and stays where it is, and the page scrolls over it. Without this it lies at the top of the page and goes with it. */
  full?: boolean
  /** Nothing moves by itself. */
  quiet?: boolean
  /** Right after signing in: what isn't there yet rises, one after the other. */
  opening?: boolean
}

const root = document.documentElement
/** How fast the lines drift, in radians a second. */
const DRIFT = 0.13, RUN = 0.6
/** How long it takes until one picture has become another. */
const BEND = 1050, SOFT = 'cubic-bezier(.35, 0, .2, 1)', RISE = 'cubic-bezier(.25, .6, .2, 1)'
/** How far from the middle an answer goes, in units: beyond any edge. */
const FAR = 480
/** Only for looking at a movement step by step, on a computer without a graphics card: it prints with WebGL all the same, and every step of it. */
const film = config.demo && new URLSearchParams(location.search).has('film')

/** A number on its way from one value to another. An animation of the browser without any keyframes keeps the time, so whatever skips or stops the animations on a page does that here too. */
class Slide {
  private clock: Animation | null = null; private from: number
  constructor(private on: Element, public goal: number) { this.from = goal }
  get now() { const k = this.clock?.effect?.getComputedTiming().progress ?? 1; return this.from + (this.goal - this.from) * k }
  get moving() { return !!this.clock && this.clock.playState !== 'finished' && this.clock.playState !== 'idle' }
  to(goal: number, ms = 0, delay = 0, easing = SOFT) {
    if (goal === this.goal) return
    this.from = this.now; this.goal = goal; this.clock?.cancel()
    this.clock = ms ? this.on.animate(null, { duration: ms, delay, easing, fill: 'both' }) : null
  }
  set(value: number) { this.clock?.cancel(); this.clock = null; this.from = this.goal = value }
}

/** The colors of a mode, from `index.css`. */
export function inks() {
  const css = getComputedStyle(root), x = document.createElement('canvas').getContext('2d')!, of = (name: string) => { x.fillStyle = css.getPropertyValue(`--${name}`).trim(); return x.fillStyle.match(/[\da-f]{2}/g)!.map(v => parseInt(v, 16)) }
  return { left: of('ink-left'), middle: of('ink-middle'), turn: of('ink-turn'), right: of('ink-right'), deep: of('ink-deep'), dull: of('ink-dull'), secret: of('ink-secret'), paper: of('paper'), yes: of('ink-yes'), no: of('ink-no'), look: of('ink-look'), night: root.dataset.mode === 'dark' }
}
export type Colors = Inks & { yes: number[]; no: number[]; look: number[]; night: boolean }

const canvas = (name: string) => { const c = document.createElement('canvas'); c.className = name; c.ariaHidden = 'true'; c.hidden = true; return c }
const scaleFor = (most = 2) => Math.min(devicePixelRatio || 1, most)
const inverse = (y: number) => 0.5 - Math.sin(Math.asin(clamp(1 - 2 * y, -1, 1)) / 3) // Where a soft step has this height.

class Stage {
  private press: Press | null = null; private starts = false; private tries = 0
  /** Two sheets, so a print from the processor can fade in over the one before it. The press only needs the first. */
  private sheets = [canvas('picture'), canvas('picture')]; private top = 0; private glass = canvas('loupe'); private veil = canvas('veil')
  private workshop = new Workshop(scene => { if (scene === this.scene) { this.bend(); this.stale = true; this.wake() } }); private scene: Scene | null = null
  private place: { el: HTMLElement; want: Want; key: string } | null = null; private at = { mid: 0, top: 0, unit: 1 }; private size = { w: 0, h: 0 }; private clear: Clear[] = []
  private from: Relief | null = null; private to: Relief | null = null
  private s = Object.fromEntries((['part', 'left', 'right', 'piece', 'gray', 'much', 'far', 'broken', 'swing', 'yellow', 'bare', 'pace'] as const).map(k => [k, new Slide(this.sheets[0], k === 'part' ? 1 : 0)])) as Record<'part' | 'left' | 'right' | 'piece' | 'gray' | 'much' | 'far' | 'broken' | 'swing' | 'yellow' | 'bare' | 'pace', Slide>
  private ink: Colors = inks(); private answer: number[] = [0, 0, 0]; private time = Math.random() * 40
  private frame = 0; private last = 0; private drawn = 0; private stale = false; private proof = 0; private proved = ''; private first = true; private seen = true
  /** How long a step takes on this computer, in milliseconds. With a slow one, nothing moves by itself, and in the end everything changes at once. */
  private ms = 16
  private ring: { was: Setting; x: number; y: number; reach: () => number | null } | null = null
  private over: { x: number; y: number } | null = null

  constructor() {
    document.body.prepend(...this.sheets); document.body.append(this.glass, this.veil)
    this.start()
    void document.fonts.load("650 52px 'Hanken Grotesk'")
    const watch = new ResizeObserver(() => this.look())
    watch.observe(document.body); addEventListener('resize', () => this.look())
    new IntersectionObserver(l => { this.seen = l.at(-1)!.isIntersecting; if (this.seen) this.wake() }).observe(this.sheets[0])
    addEventListener('pointermove', this.point, { passive: true }); root.addEventListener('pointerleave', () => this.point()); addEventListener('scroll', () => this.point(), { passive: true }); addEventListener('pointerdown', () => this.point())
  }
  private start() {
    if (this.starts || this.tries++ > 2) return
    try {
      const press = new Press(() => { this.press = null; this.workshop.clear(); this.from = this.to = null; this.glass.hidden = true; if (this.scene) this.workshop.want(this.scene) }, words, film)
      this.starts = true
      void press.ready.then(() => { this.press = press }, () => {}).then(() => {
        this.starts = false; root.toggleAttribute('data-still', !this.moves); this.stale = true; this.wake()
        if (this.place) { this.place.key = ''; this.show(this.place.el, this.place.want) }
      })
    } catch { /* This computer has no graphics card to print with. */ }
    root.toggleAttribute('data-still', !this.moves && !this.starts)
  }
  /** Whether this computer can show a movement. */
  get moves() { return !!this.press && !calm() && (film || this.ms < 70) }

  show(el: HTMLElement, want: Want) {
    const { up = [1, 1, 1], scene = 'bishop', answer, one } = want, was = this.place, key = JSON.stringify(want), goes = this.moves && (was?.el === el || !!want.opening), { s } = this
    if (was?.el === el && was.key === key) return this.look() // Something on the page may still have come or gone.
    if (!was && !this.press) this.start()
    this.place = { el, want, key }; this.look(true)
    const ms = goes ? 700 : 0, move = (k: keyof typeof s, v: number, t = ms, delay = 0, how?: string) => (t ? s[k].to(v, t, delay, how) : s[k].set(v))
    if (want.opening && goes) { const wait = s.left.goal ? 120 : 400; move('left', up[0], 1000, 150, RISE); move('right', up[1], 1000, 150, RISE); move('piece', up[2], 900, wait, RISE) }
    else { move('left', up[0], goes ? 900 : 0); move('right', up[1], goes ? 900 : 0); move('piece', up[2], goes ? 900 : 0) }
    move('gray', want.gray ? 1 : 0)
    const ink = answer && (answer !== 'look' || one)
    if (ink) { this.answer = this.ink[answer]; if (!s.much.goal) s.far.set(0) }
    move('much', ink ? 1 : 0); move('far', ink ? FAR : 0, goes ? 1100 : 0); move('broken', answer === 'no' && one ? 1 : 0, goes ? 1100 : 0); move('swing', want.works || (one && answer && answer !== 'no') ? 1 : 0, goes ? 900 : 0)
    move('bare', (answer === 'look' || answer === 'no') && !one ? 1 : 0); move('yellow', answer === 'look' && !one ? 1 : 0)
    move('pace', want.quiet || !this.moves || this.ms > 34 ? 0 : want.works ? RUN : want.full ? DRIFT : 0, was ? 700 : 0)
    if (this.scene !== scene) { this.scene = scene; this.workshop.want(scene); if (this.workshop.get(scene) !== undefined) this.bend(goes) }
    this.stale = true; this.wake()
  }
  leave(el: HTMLElement) { if (this.place?.el === el) { this.place = null; this.stale = true; this.wake() } }
  /** Has the pictures of these ready before someone gets to them. */
  prepare(scenes: Scene[]) { this.workshop.later(scenes) }
  /** Light has become dark, or the other way around. */
  turned() { const { answer } = this.place?.want ?? {}; this.ink = inks(); if (answer) this.answer = this.ink[answer]; this.stale = true; this.wake() }
  /** Prints what has changed right away, for a change of page that begins with this picture. */
  now() { if (this.stale) { this.look(true); this.print() } }
  /** Nobody wants to wait for it. */
  finish() { for (const x of Object.values(this.s)) x.set(x.goal); this.stale = true; this.wake() }

  /** One picture sinks into the lines, and the wanted one rises. If that changes on the way, it goes on from there. */
  private bend(goes = true) {
    const { part } = this.s, next = this.workshop.get(this.scene!) ?? null, p = part.now
    if (next === this.to && !(p < 1 && next === this.from)) return
    if (!goes || !this.moves) { this.from = null; this.to = next; part.set(1); return }
    // Both show for a moment around the middle. Then it's taken up again a little later: see `tick`.
    if (p > RISES && p < SUNK && part.moving) return
    const high = p >= SUNK ? this.to : this.from, level = p >= SUNK ? step(RISES, 1, p) : 1 - step(0, SUNK, p)
    if (next === high) { this.from = null; part.set(RISES + (1 - RISES) * inverse(level)) } else { this.from = high; part.set(high ? SUNK * inverse(1 - level) : RISES) }
    this.to = next
    if (this.from) part.to(1, BEND * (1 - part.now)); else part.to(1, 1150, 0, RISE)
  }

  /** Reads from the page where everything is. */
  private look(quietly = false) {
    if (!this.place) return
    const { el, want: { full } } = this.place, r = el.getBoundingClientRect(), dx = full ? 0 : scrollX, dy = full ? 0 : scrollY, unit = r.height / 120, w = root.clientWidth, css = getComputedStyle(el), foot = r.bottom + dy + unit * +css.getPropertyValue('--foot')
    if (!unit) { if (this.at.unit) { this.at.unit = 0; this.stale = true; if (!quietly) this.wake() } return } // Too narrow for a picture.
    const at = { mid: r.left + r.width / 2 + dx, top: r.top + dy, unit }, size = { w, h: full ? innerHeight : Math.ceil(foot) }, clear: Clear[] = full ? [] : [{ x0: -1e5, x1: 1e5, y0: foot, y1: 1e5, soft: unit * +css.getPropertyValue('--soft'), firm: unit * 8 }]
    for (const e of document.querySelectorAll<HTMLElement>('[data-clear]')) {
      if (clear.length === MOST) break
      if (!full && e.closest('.topbar')) continue // It comes along when the page scrolls, and it has paper of its own.
      const b = e.getBoundingClientRect(), on = (side: string) => e.dataset.clear!.includes(side), css = getComputedStyle(e), length = (name: string) => parseFloat(css.getPropertyValue(name)), soft = length('--clear') || 60
      if (b.width && b.height) clear.push({ x0: on('left') ? -1e5 : b.left + dx, x1: on('right') ? 1e5 : b.right + dx, y0: on('up') ? -1e5 : b.top + dy, y1: on('down') ? 1e5 : b.bottom + dy, soft, firm: length('--firm') || soft })
    }
    const key = (o: unknown) => JSON.stringify(o)
    if (key([at, size, clear]) === key([this.at, this.size, this.clear])) return
    Object.assign(this, { at, size, clear }); this.stale = true
    if (!quietly) this.wake()
  }
  private setting(): Setting {
    const { s, at } = this
    return { x: 0, y: 0, ...at, from: this.from, to: this.to, part: s.part.now, up: [s.left.now, s.right.now, s.piece.now], gray: s.gray.now, answer: { ink: this.answer, much: s.much.now, far: s.far.now }, broken: s.broken.now, swing: s.swing.now, bare: s.bare.now, between: { paper: this.ink.look, much: s.yellow.now }, clear: this.clear }
  }
  private view(now = this.setting()): View { return { ...this.size, scale: scaleFor(), time: this.time, inks: this.ink, night: this.ink.night, now } }

  private print() {
    this.stale = false
    const { sheets, place } = this, [one] = sheets
    if (!place || !this.at.unit) { sheets.forEach(c => { c.hidden = true }); return }
    const v = this.view()
    if (this.press) {
      this.fit(one, v); if (!this.press.print(v, one)) return
      one.hidden = false; sheets[1].hidden = true; this.top = 0
      if (this.first) { this.first = false; if (!calm()) one.animate({ opacity: [0, 1] }, { duration: 500, easing: 'ease-out' }) }
    } else if (!this.starts) void this.slow(v)
  }
  /** As many dots as the screen has there, so nothing gets blurred. */
  private fit(c: HTMLCanvasElement, v: View) { const w = Math.round(v.w * v.scale) / v.scale, h = Math.round(v.h * v.scale) / v.scale; c.classList.toggle('scrolls', !this.place?.want.full); c.style.width = `${w}px`; c.style.height = `${h}px` }
  /** Without a graphics card, the processor prints a still picture, and that fades in once it's done. */
  private async slow(v: View) {
    const where = JSON.stringify([this.at, this.size, this.ink.paper])
    if (this.workshop.get(this.scene!) === undefined && (this.first || where === this.proved)) return // The picture that's wanted isn't there yet.
    const mine = ++this.proof
    this.proved = where
    const image = await slowly(printed(v), () => mine === this.proof)
    if (!image) return
    const bitmap = await createImageBitmap(image)
    if (mine !== this.proof || !this.place) return bitmap.close()
    const [below, next] = [this.sheets[this.top], this.sheets[1 - this.top]], fresh = !this.first && !below.hidden && !calm()
    this.first = false; this.top = 1 - this.top
    next.width = image.width; next.height = image.height; next.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap); this.fit(next, v); next.hidden = false
    next.style.zIndex = '-1'; below.style.zIndex = '-2'
    if (fresh || !calm()) next.animate({ opacity: [0, 1] }, { duration: fresh ? 320 : 500, easing: 'ease-out' }).finished.then(() => { if (mine === this.proof) below.hidden = true }, () => {}); else below.hidden = true
  }

  private wake() { if (!this.frame) { this.last = 0; this.frame = requestAnimationFrame(this.tick) } }
  private tick = (t: number) => {
    this.frame = 0
    const { s } = this, passed = this.last ? t - this.last : 0, moving = Object.values(s).some(x => x.moving), pace = s.pace.now
    if (passed && passed < 400 && !film) { const was = this.ms; this.ms += (passed - this.ms) * 0.08; if (was < 34 && this.ms >= 34) s.pace.to(0, 400); if (was < 70 && this.ms >= 70) this.stop() }
    this.last = t
    if (this.ring) { if (this.sweep()) this.frame = requestAnimationFrame(this.tick); else { this.stale = true; this.wake() } return }
    this.time += (Math.min(passed, 100) / 1000) * pace
    if (s.part.moving && s.part.now >= SUNK && this.scene && (this.workshop.get(this.scene) ?? null) !== this.to) this.bend()
    // By themselves, the lines move so slowly that thirty steps a second are enough.
    if (this.stale || moving || (pace && this.seen && t - this.drawn > 30)) { this.drawn = t; this.print(); if (this.over) this.magnify() }
    if ((moving || pace) && this.press && this.place && (this.seen || moving)) this.frame = requestAnimationFrame(this.tick)
    else if (moving || this.stale) this.stop()
  }
  /** Everything is where it was going. */
  private stop() { for (const x of Object.values(this.s)) x.set(x.goal); this.s.pace.set(0); if (!this.press && this.scene) { this.from = null; this.to = this.workshop.get(this.scene) ?? null } this.stale = true; root.toggleAttribute('data-still', !this.moves); this.print() }

  /** The page as it is, for a change of page that starts with its lines. */
  before(): Setting { const now = this.setting(), full = !this.place || this.place.want.full; return this.place && this.at.unit ? { ...now, y: full ? 0 : scrollY } : { ...BARE_PAGE, mid: innerWidth / 2, unit: Math.max(4, innerHeight / 120) } }
  /** The lines close in a ring that goes out over the page. Ahead of it is the old page, and inside it the new one. `reach` says how large it is, until it has gone. */
  sweeps(was: Setting, x: number, y: number, reach: () => number | null) { this.ring = { was, x, y, reach }; this.veil.hidden = false; this.sweep(); this.wake() }
  private sweep() {
    const { ring, press } = this, size = ring?.reach() ?? null
    if (!ring || !press || size === null) { this.ring = null; this.veil.hidden = true; return false }
    const w = innerWidth, h = innerHeight, scale = Math.min(scaleFor(), Math.sqrt(4e6 / (w * h))), v: View = { w, h, scale, time: this.time, inks: this.ink, night: this.ink.night, now: ring.was, ring: { x: ring.x, y: ring.y, size, next: this.before() } }
    return press.print(v, this.veil) || (this.ring = null, this.veil.hidden = true, false)
  }

  /** The pointer is a loupe over the picture, and only there: not over words, or anything that can be pressed. */
  private point = (e?: PointerEvent) => {
    const { place, glass } = this, on = !!e && e.pointerType !== 'touch' && !!this.press && !!place?.want.full && !!this.at.unit && !this.ring && !(e.target as Element).closest?.('[data-clear], header, dialog, button, a, aside, .on-picture') && !document.querySelector('dialog[open]') && this.clear.every(c => c.x1 < 0 || e.clientX > c.x1 + c.soft * 0.4 || e.clientX < c.x0 || e.clientY > c.y1 + c.soft * 0.4 || e.clientY < c.y0)
    if (!on) { if (this.over) { this.over = null; root.removeAttribute('data-loupe') } return }
    if (!this.over) { glass.hidden = false; root.dataset.loupe = '' }
    this.over = { x: e!.clientX, y: e!.clientY }; this.magnify()
  }
  private magnify() {
    const { over, glass, press } = this, r = GLASS / 2
    if (!over || !press) return
    const x = Math.round(over.x - r), y = Math.round(over.y - r), v = this.view()
    glass.style.transform = `translate(${x}px, ${y}px)`
    press.print({ ...v, w: GLASS, h: GLASS, scale: scaleFor(3), zoom: 3.6, now: { ...v.now, x, y } }, glass)
  }

  /** A small print that stands still, in a box on a page. It says how wide the box is, and where the mark stands in it. */
  async box(c: HTMLCanvasElement, w: number, h: number, scene: Scene, more: Partial<Setting>, on: () => boolean) {
    if (this.workshop.get(scene) === undefined) { this.workshop.later([scene]); while (on() && this.workshop.get(scene) === undefined) await new Promise(go => setTimeout(go, 60)) }
    if (!on()) return
    const v: View = { w, h, scale: scaleFor(), time: 12, inks: this.ink, night: this.ink.night, now: { ...CALM_PAGE, between: { paper: this.ink.look, much: 0 }, to: this.workshop.get(scene) ?? null, ...more } }
    if (this.press) { this.press.print(v, c); return }
    const image = await slowly(printed(v), on)
    if (!image) return
    const bitmap = await createImageBitmap(image)
    if (!on()) return bitmap.close()
    c.width = image.width; c.height = image.height; c.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap)
  }
}
/** Calm lines and nothing else. */
const CALM_PAGE: Setting = { x: 0, y: 0, mid: 0, top: 0, unit: 6, from: null, to: null, part: 1, up: [1, 1, 1], gray: 0, answer: { ink: [0, 0, 0], much: 0, far: 0 }, broken: 0, swing: 0, bare: 0, between: { paper: [0, 0, 0], much: 0 }, clear: [] }
/** Not even those: a page without a picture. */
const BARE_PAGE: Setting = { ...CALM_PAGE, clear: [{ x0: -1e5, y0: -1e5, x1: 1e5, y1: 1e5, soft: 1, firm: 1 }] }
/** How wide the loupe is, as in `index.css`. */
const GLASS = 184

let stage: Stage | null = null
const the = () => (stage ??= new Stage())
export const show = (el: HTMLElement, want: Want) => the().show(el, want)
export const leave = (el: HTMLElement) => stage?.leave(el)
export const prepare = (scenes: Scene[]) => the().prepare(scenes)
/** Light has become dark, or the other way around. */
export const turned = () => stage?.turned()
export const printNow = () => stage?.now()
export const finish = () => stage?.finish()
export const box = (...a: Parameters<Stage['box']>) => the().box(...a)
/** Whether a change of page can go with the lines, and what they look like before it. */
export const before = () => (the().moves ? the().before() : null)
export const sweeps = (was: Setting, x: number, y: number, reach: () => number | null) => stage?.sweeps(was, x, y, reach)
/** How far the ring has to come from before it's there, and how far it has to go on until it's gone. */
export const REACH = { from: RING.front + RING.closed, on: RING.back + RING.closed }
