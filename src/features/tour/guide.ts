import { setTouring } from '../../api/examples'
import { clamp } from '../../art/relief'
import type { Text } from '../../data/services'
import { calm } from '../../lib/motion'
import { pageShown, partsOf, pause, type, until, watchPage, type PlaceId } from '../../lib/places'

/** What the tour can do on a page: only what someone could do there with a mouse and a keyboard. */
export interface Hand { /** `inside` picks something in it. */ press: (place: PlaceId, inside?: string) => Promise<void>; type: (place: PlaceId, words: string) => Promise<void> }
export interface Act { /** What the button in the note says it will do. */ label: Text; run: (hand: Hand) => Promise<void>; /** Whether it's done, by the tour or by the person. */ done: () => boolean; /** It takes a while, and there's something to see. */ busy?: () => boolean }
export interface Stop {
  page: string
  /** What it's about. Each one gets its own opening, and the bishop stands at the last one that's there. */
  at: PlaceId[]
  title: Text; body: Text
  act?: Act
  /** Whether it makes sense yet. Without a photo there's nothing to start, for example. */
  ready?: () => boolean
  /** Left out when it isn't on the page. */
  maybe?: boolean
  /** Shown even when there's nothing left to do. The others are passed over. */
  keep?: boolean
}
export type State = 'off' | 'going' | 'here' | 'away'

interface Spot { x: number; y: number }
export interface Box extends Spot { w: number; h: number }
interface Parts { stage: HTMLElement; canvas: HTMLCanvasElement; piece: HTMLElement; note: HTMLElement }
/** A place on the way the bishop took. Its lines show there for a moment. */
interface Step extends Spot { from: number; far: number }
/** A ring that goes out from what was pressed. */
interface Ripple { box: Box; from: number }

const root = document.documentElement
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const both = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const wider = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by })
/** Adds a box to a list. Together with those next to it, it becomes one, unless that would take in a lot of other things. */
function join(list: Box[], box: Box, near: number, most: number) {
  for (let i = list.length - 1; i >= 0; i--) { const b = list[i], one = both(box, b); if (shared(wider(b, near), box) && one.w * one.h <= most * (b.w * b.h + box.w * box.h)) { box = one; list.splice(i, 1) } }
  list.push(box)
}
/** How large the bishop's round tile is. */
const side = () => 2.8 * parseFloat(getComputedStyle(root).fontSize)
const ease = (k: number) => k * k * (3 - 2 * k)
const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
const barEnd = () => document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
/** The logo in the top bar. The bishop comes from there, and goes back into it. */
const home = (): Spot => { const r = document.querySelector('.topbar a svg')?.getBoundingClientRect(), s = side(); return r ? { x: Math.round(r.left + r.width / 2 - s / 2), y: Math.round(r.top + r.height / 2 - s / 2) } : { x: s, y: s } }

/** Where the parts of a place are. Those next to each other count as one. What has gone under the bar at the top doesn't count. */
export function boxesOf(id: PlaceId): Box[] {
  const list: Box[] = [], near = side()
  for (const el of partsOf(id)) {
    const r = el.getBoundingClientRect(), top = el.closest('.topbar') ? r.top : Math.max(r.top, Math.min(barEnd(), r.bottom))
    join(list, { x: r.left, y: top, w: r.width, h: r.bottom - top }, near, Infinity)
  }
  return list
}

const SEEN = 240, TRAIL = 420
/** The rim of an opening, from the inside out, in pixels: a line, a braid, and a finer line. */
const RIM = { line: 2, braid: 10, swing: 4.6, waves: 27, fine: 19, all: 24 }
/** The inks from the left to the right. The veil is dark in both modes, so they're the ones that glow under the lamp. */
let glow: string[] = []
const across = (x: CanvasRenderingContext2D, from: number, to: number) => { const g = x.createLinearGradient(from, 0, to, 0); glow.forEach((c, i) => g.addColorStop(i / (glow.length - 1), c)); return g }
/** A box with round corners. */
const round = (x: CanvasRenderingContext2D, b: Box, r: number) => { x.beginPath(); x.roundRect(b.x, b.y, Math.max(0, b.w), Math.max(0, b.h), Math.max(0, Math.min(r, b.w / 2, b.h / 2))) }
/** Goes once around such a box in even steps. For each one: how far it has come, the place, and the way out from there. */
function* around(b: Box, r: number, by: number): Generator<[far: number, x: number, y: number, dx: number, dy: number]> {
  const w = b.w - 2 * r, h = b.h - 2 * r, arc = (Math.PI / 2) * r, whole = 2 * (w + h) + 4 * arc, n = Math.ceil(whole / by)
  for (let i = 0; i < n; i++) {
    let far = (whole * i) / n
    const at = far, sides: [number, number, number, number][] = [[w, b.x + r, b.y, 0], [h, b.x + b.w, b.y + r, 1], [w, b.x + b.w - r, b.y + b.h, 2], [h, b.x, b.y + b.h - r, 3]]
    for (const [long, x, y, turn] of sides) {
      const a = (turn * Math.PI) / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a))
      if (far <= long) { yield [at / whole, x + c * far, y + s * far, s, -c]; break }
      far -= long
      if (far <= arc) { const t = a + far / r, ox = x + c * long - s * r, oy = y + s * long + c * r; yield [at / whole, ox + Math.sin(t) * r, oy - Math.cos(t) * r, Math.sin(t), -Math.cos(t)]; break }
      far -= arc
    }
  }
}

/** An opening in the veil. It has the rim of a loupe: a braid of three fine lines between two others. It goes along with what it's about. */
class Hole {
  private was: Box | null = null; private moved = 0; private left = 0; private rim: HTMLCanvasElement | null = null; readonly high: boolean
  constructor(public box: Box, private r: number, private born: number, private scale: number) { this.high = box.y + box.h / 2 <= barEnd(); this.dress() }
  private dress() {
    const { box, scale } = this, r = Math.min(this.r, box.w / 2, box.h / 2), c = document.createElement('canvas'), x = c.getContext('2d')!, w = box.w + 2 * RIM.all, h = box.h + 2 * RIM.all, own = { x: RIM.all, y: RIM.all, w: box.w, h: box.h }, path = [...around(wider(own, RIM.braid), r + RIM.braid, 2)], n = Math.max(6, Math.round((path.length * 2) / RIM.waves))
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale); x.scale(scale, scale); x.strokeStyle = across(x, 0, w)
    for (let k = 0; k < 3; k++) { x.beginPath(); for (const [far, px, py, dx, dy] of path) { const out = RIM.swing * Math.sin(Math.PI * 2 * (far * n + k / 3)); x.lineTo(px + dx * out, py + dy * out) } x.closePath(); x.lineWidth = 1.1; x.stroke() }
    x.globalAlpha = 0.75; x.lineWidth = 1; round(x, wider(own, RIM.fine), r + RIM.fine); x.stroke()
    this.rim = c
  }
  close(now: number) { if (!this.left) this.left = now }
  get leaving() { return this.left > 0 }
  gone(now: number) { return this.left > 0 && now - this.left > SEEN * 0.6 }
  moving(now: number) { return this.left > 0 || now - this.born < SEEN || (!!this.was && now - this.moved < SEEN) }
  /** Goes along at once when it only moves, and grows or shrinks when what's in it does. */
  to(box: Box, now: number) { const sized = box.w !== this.box.w || box.h !== this.box.h; if (sized && !calm()) { this.was = this.at(now); this.moved = now } else if (!sized && this.was) { this.was.x += box.x - this.box.x; this.was.y += box.y - this.box.y } this.box = box; if (sized) this.dress() }
  private at(now: number): Box { const { was: a, box: b } = this, k = a ? ease(clamp((now - this.moved) / SEEN)) : 1; if (!a || k === 1) return { ...b }; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k } }
  level(now: number) { return calm() ? (this.left ? 0 : 1) : ease(clamp((now - this.born) / SEEN)) * (this.left ? 1 - ease(clamp((now - this.left) / (SEEN * 0.6))) : 1) }
  /** First the rims of all openings, and then the openings, so no line lands on what's shown. */
  draw(x: CanvasRenderingContext2D, now: number, dim: number, part: 'rim' | 'opening') {
    const k = this.level(now), top = this.high ? 0 : barEnd(), at = wider(this.at(now), -9 * (1 - k)), { box } = this
    if (!k) return
    x.save(); x.beginPath(); x.rect(0, top, innerWidth, innerHeight); x.clip() // What isn't in the bar at the top doesn't open it either.
    if (part === 'rim') { x.globalAlpha = k * dim * (this.was && now - this.moved < SEEN ? ease(clamp((now - this.moved) / SEEN)) : 1); x.drawImage(this.rim!, box.x - RIM.all, box.y - RIM.all, box.w + 2 * RIM.all, box.h + 2 * RIM.all) }
    else {
      x.globalCompositeOperation = 'destination-out'; x.globalAlpha = k; x.fillStyle = '#000'; round(x, at, this.r); x.fill()
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = k * dim; x.strokeStyle = across(x, at.x, at.x + at.w); x.lineWidth = RIM.line; round(x, wider(at, RIM.line / 2 - 0.5), this.r + RIM.line / 2); x.stroke()
    }
    x.restore()
  }
}

const usable = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea'
/** Puts the focus on a part of the page, on the first thing in it that can be used, or else at the start of the page. */
const focusOn = (part?: HTMLElement | null) => { (part?.matches(usable) ? part : part?.querySelector<HTMLElement>(usable) ?? document.getElementById('content'))?.focus({ preventScroll: true }) }
/** Whether there's something on the page for a step to point at. */
const shows = (stop: Stop) => stop.at.some(p => partsOf(p).length > 0) && (stop.ready?.() ?? true)

/**
 * Shows people around. The chess bishop from the logo goes to the real parts of a page, opens the veil around them and stands beside them with a note.
 * It never gets in the way: the page works as usual, someone who does a step themselves is simply a step further, and someone who goes somewhere else can come back to it later.
 */
export class Guide {
  id = ''; stops: Stop[] = []; n = 0; state: State = 'off'
  /** This step was done before the tour got here. */
  was = false
  /** The note came without taking the focus, so it has to be read out some other way. */
  aloud = false
  /** Goes to another page. Says whether that worked out: someone with unsaved work may want to stay. `index.tsx` knows how. */
  visit: (page: string) => Promise<boolean> = async () => false
  private parts: Parts | null = null; private x: CanvasRenderingContext2D | null = null; private scale = 1
  private spot: Spot | null = null; private key = ''; private laid = ''
  private veil = { from: 0, to: 0, at: 0 }; private holes: Hole[] = []; private trail: Step[] = []; private ripples: Ripple[] = []; private path: { from: Spot; to: Spot; bend: number; start: number; ms: number; end: () => void } | null = null
  private mesh: CanvasPattern | null = null; private frame = 0; private turn = 0; private looked = 0; private missed = 0; private touched = -Infinity; private acted = false; private since = 0; private quiet = false; private stale = true; private covered = false
  private version = 0; private watchers = new Set<() => void>(); private off: (() => void)[] = []
  watch = (f: () => void) => { this.watchers.add(f); return () => { this.watchers.delete(f) } }
  seen = () => this.version
  private tell() { this.version++; this.watchers.forEach(f => f()) }
  get stop(): Stop | undefined { return this.stops[this.n] }
  get last() { return this.n === this.stops.length - 1 }
  /** What the main button does: the step itself, or going on. */
  get act() { return this.was ? undefined : this.stop?.act }

  use(parts: Parts | null) {
    this.parts = parts; this.x = parts?.canvas.getContext('2d') ?? null
    if (!parts) this.end(true)
  }

  start(id: string, stops: Stop[], from?: DOMRect) {
    this.off.forEach(f => f())
    Object.assign(this, { id, stops, n: 0, spot: from ? { x: Math.round(from.left), y: Math.round(from.top) } : home(), holes: [], trail: [], ripples: [], path: null, key: '' })
    setTouring(true)
    if (this.parts) this.parts.stage.hidden = false
    const touch = (e: Event) => { if (e.isTrusted && !(e.target as Element).closest?.('.tour')) this.touched = performance.now() }, resize = () => this.fit()
    addEventListener('pointerdown', touch, true); addEventListener('keydown', touch, true); addEventListener('resize', resize)
    this.off = [() => removeEventListener('pointerdown', touch, true), () => removeEventListener('keydown', touch, true), () => removeEventListener('resize', resize), watchPage(() => this.turned())]
    this.fit()
    this.to(0)
  }
  /** `now`: everything goes at once, because the page goes too. */
  end(now = false) {
    if (this.state === 'off') return
    const here = this.state !== 'away', turn = ++this.turn, held = !now && !!document.activeElement?.closest('.tour'), about = this.stop?.at.flatMap(partsOf)[0]
    this.off.forEach(f => f()); this.off = []
    setTouring(false)
    this.state = 'off'; this.tell()
    this.aside(true); this.cover(false)
    if (held) focusOn(about && here ? about : null) // Whoever works with the keys goes on from what was just explained.
    if (now || !here || !this.parts) { this.clear(); return }
    this.walk(home()).then(() => { if (turn === this.turn) this.clear() }) // Back into the logo.
  }
  back() { this.to(this.n - 1, { back: true }) }
  resume() { this.to(this.n) }
  /** Does the step, or goes on to the next one. */
  async next() {
    const act = this.act
    if (!act) { if (this.last) this.end(); else this.to(this.n + 1); return }
    const turn = ++this.turn, on = () => turn === this.turn && !!this.parts
    this.state = 'going'; this.tell()
    this.aside(); this.acted = true
    if (act.busy) this.cover(false) // There's something to see, so the whole page is lit until the answer has been there for a moment.
    await act.run({ press: (p, inside) => this.press(p, inside, on), type: async (p, words) => { const f = partsOf(p)[0], field = f instanceof HTMLInputElement ? f : f?.querySelector('input'); if (field) await type(field, words, on, !calm()) } })
    if (!on()) return
    this.since = performance.now(); this.state = 'here'; this.quiet = true; this.run() // Then it looks whether that worked, as it does when someone else did it.
  }

  /** Goes to a step. `focus` is off when someone did the last one themselves, because then their hands are on the page. */
  private async to(n: number, { focus = true, back = false } = {}) {
    const turn = ++this.turn, on = () => turn === this.turn && !!this.parts
    this.aside(); this.holes.forEach(h => { if (!h.leaving) h.close(performance.now()) })
    this.state = 'going'; this.n = n; this.acted = false; this.tell(); this.run()
    const page = this.stops[n].page
    if (pageShown() !== page) {
      const there = await this.visit(page)
      if (!on()) return
      if (!there) { this.pause(); return }
    }
    if ('change' in root.dataset) { await pause(300); if (!on()) return } // The new page is still blending in.
    const k = await this.find(n, back, on)
    if (!on()) return
    if (k < 0) { this.pause(); return }
    const stop = this.stops[k]
    this.n = k; this.was = !!stop.act?.done(); this.tell()
    await this.bring(stop)
    if (!on()) return
    await pause(0) // The note has its new words, so it can be measured.
    if (!on()) return
    this.key = ''
    const spot = this.lay()
    if (!spot) { this.pause(); return }
    this.cover(true)
    await this.walk(spot)
    if (!on()) return
    this.state = 'here'; this.quiet = false; this.missed = 0; this.laid = ''; this.tell()
    this.open(); this.follow()
    const { note } = this.parts!
    note.inert = false; note.dataset.on = 'in'
    this.aloud = !focus; this.tell()
    if (focus) note.querySelector<HTMLElement>('[data-main]')?.focus({ preventScroll: true })
    this.run()
  }
  /** The nearest step that can be shown now: this one, or one before or after it that has something to point at. What has been done already is passed over on the way forward. */
  private async find(n: number, back: boolean, on: () => boolean) {
    const there = (i: number) => this.stops[i].page === pageShown() && shows(this.stops[i])
    for (let i = n; i >= 0 && i < this.stops.length && this.stops[i].page === this.stops[n].page; i += back ? -1 : 1) {
      if (!back && !this.stops[i].keep && i < this.stops.length - 1 && this.stops[i].act?.done()) { n = i + 1; continue }
      if (await until(() => there(i), back || this.stops[i].maybe ? 350 : 1600)) return i
      if (!on()) return -1
      if (!back && !this.stops[i].maybe) break
    }
    // Something before it has to be done first, or at least there's something to see.
    for (let i = 0; i < n; i++) if (there(i) && this.stops[i].act && !this.stops[i].act!.done()) return i
    for (let i = n - 1; i >= 0; i--) if (there(i)) return i
    return -1
  }
  /** Something else has their attention. It waits in a corner until they want to go on. */
  private pause() { this.turn++; this.state = 'away'; this.aside(); this.cover(false); this.clear(); this.tell() }

  /** The page has changed. What it was about isn't there anymore, and this runs before the new page is drawn. */
  private turned() {
    this.holes = []; this.trail = []; this.ripples = []; this.veil = { from: 0, to: 0, at: 0 }; this.covered = false
    this.aside(true); this.stale = true; this.draw(performance.now())
  }

  /** Twice a second or more often: whether the step has been done, and whether what it's about is still there. */
  private look(now: number) {
    if (now - this.looked < 110 || this.state !== 'here') return
    this.looked = now
    const modal = !!document.querySelector('dialog:modal'), stop = this.stop!, { stage, note } = this.parts!, back = stage.hidden && !modal
    stage.hidden = modal
    if (modal) return
    if (back && document.activeElement === document.body) note.querySelector<HTMLElement>('[data-main]')?.focus({ preventScroll: true })
    const rests = now - this.touched > 700, by = !this.acted, seen = this.covered || now - this.since > (calm() ? 600 : 1200)
    if (stop.act && !this.was && stop.act.done()) {
      if (!seen || (by && !rests)) return
      if (this.last) this.end(); else this.to(this.n + 1, { focus: !by })
      return
    }
    if (pageShown() !== stop.page) { const later = this.stops.findIndex((s, i) => i > this.n && s.page === pageShown()); if (later > 0) this.to(later, { focus: !by }); else this.pause(); return }
    const busy = !!stop.act?.busy?.()
    if (busy) { if (this.covered) this.cover(false); this.aside(); this.quiet = true; this.since = now; return }
    if (this.quiet) { if (now - this.since > 2600) this.to(this.n, { focus: !by }); return } // Nothing came of it, so it says it again.
    if (shows(stop)) this.missed = 0
    else if (++this.missed > 4) this.to(this.n, { back: true, focus: !by })
  }

  private frameOf = (now: number) => {
    this.frame = 0
    if (!this.parts) return
    if (this.path) this.stride(now)
    if (this.state === 'here' && !this.quiet) this.follow()
    this.look(now)
    const n = this.holes.length + this.trail.length + this.ripples.length, more = now - this.veil.at < SEEN || this.holes.some(h => h.moving(now))
    this.holes = this.holes.filter(h => !h.gone(now)); this.trail = this.trail.filter(p => now - p.from < TRAIL); this.ripples = this.ripples.filter(p => now - p.from < TRAIL)
    if (more || this.stale) this.draw(now)
    this.stale = more || !!this.trail.length || !!this.ripples.length || n !== this.holes.length
    if (this.state === 'here' || more || this.stale || this.path) this.run()
    else if (this.state === 'off') this.parts.stage.hidden = true // Nothing is left on it.
  }
  private run() { if (!this.frame && this.parts) this.frame = requestAnimationFrame(this.frameOf) }

  private fit() {
    if (!this.parts) return
    const { canvas } = this.parts, w = root.clientWidth, h = innerHeight, css = getComputedStyle(canvas)
    this.scale = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * this.scale); canvas.height = Math.round(h * this.scale)
    Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` })
    glow = ['left', 'middle', 'turn', 'right'].map(name => css.getPropertyValue(`--ink-${name}`).trim())
    // The veil: calm waves, one under the other. One piece of it is enough, because it goes on where it ends.
    const c = document.createElement('canvas'), x = c.getContext('2d')!, wide = 168, tall = 8, k = this.scale
    c.width = wide * k; c.height = tall * k; x.scale(k, k); x.strokeStyle = glow[0]; x.lineWidth = 0.9
    for (let n = -1; n < 3; n++) { x.beginPath(); for (let i = -4; i <= wide + 4; i += 4) x.lineTo(i, n * tall + 4 * Math.sin((i / wide) * Math.PI * 2)); x.stroke() }
    this.mesh = this.x!.createPattern(c, 'repeat'); this.mesh?.setTransform(new DOMMatrix().scale(1 / k))
    this.laid = ''; this.stale = true
    this.run()
  }
  private dim(now: number) { const { from, to, at } = this.veil; return calm() ? to : from + (to - from) * ease(clamp((now - at) / SEEN)) }
  /** Dims the page around what it's about, or lights it again. */
  private cover(on: boolean) {
    if (on === this.covered) return
    const now = performance.now()
    this.covered = on; this.veil = { from: this.dim(now), to: on ? 1 : 0, at: now }
    this.stale = true; this.run()
  }
  private draw(now: number) {
    const x = this.x!, dim = this.dim(now), s = side(), W = root.clientWidth
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    if (dim) {
      x.fillStyle = root.dataset.mode === 'dark' ? `rgb(5 2 12 / ${0.72 * dim})` : `rgb(34 21 51 / ${0.66 * dim})`; x.fillRect(0, 0, W, innerHeight)
      if (this.mesh) { x.globalAlpha = 0.2 * dim; x.fillStyle = this.mesh; x.fillRect(0, 0, W, innerHeight); x.globalAlpha = 1 }
      for (const part of ['rim', 'opening'] as const) for (const h of this.holes) h.draw(x, now, dim, part)
    }
    x.strokeStyle = across(x, 0, W); x.lineWidth = 1.4
    // Three lines that cross each other, along the way the bishop has just taken.
    const { trail } = this
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i], long = Math.hypot(b.x - a.x, b.y - a.y), k = 1 - (now - b.from) / TRAIL
      if (b.far < a.far || !long) continue
      const nx = -(b.y - a.y) / long, ny = (b.x - a.x) / long, off = (p: Step, n: number) => s * 0.2 * k * Math.sin(p.far / 17 + n * 2.094)
      x.globalAlpha = k; x.beginPath(); for (let n = 0; n < 3; n++) { x.moveTo(a.x + nx * off(a, n), a.y + ny * off(a, n)); x.lineTo(b.x + nx * off(b, n), b.y + ny * off(b, n)) } x.stroke()
    }
    for (const p of this.ripples) { const k = clamp((now - p.from) / TRAIL), out = 1 - (1 - k) ** 2; x.globalAlpha = 1 - k; for (const [by, wide] of [[2, 2], [6, 1]]) { x.lineWidth = wide; round(x, wider(p.box, by + 13 * out), 6 + 13 * out); x.stroke() } }
    x.globalAlpha = 1
  }

  /** The openings for a step. */
  private boxes(stop = this.stop!): Box[] {
    const s = side(), list: Box[] = []
    for (const b of stop.at.flatMap(boxesOf)) join(list, b, s * 0.8, 1.35)
    return list.map(b => { const o = wider(b, 9); return { x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.w), h: Math.round(o.h) } })
  }
  /** An opening is as round as what's in it. */
  private curve(b: Box) { const own = this.stop!.at.flatMap(partsOf).map(el => [el, el.getBoundingClientRect()] as const).filter(([, r]) => Math.abs(r.width + 18 - b.w) < 4 && Math.abs(r.height + 18 - b.h) < 4).map(([el]) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0); return Math.min(Math.max(12, ...own.map(r => r + 9)), b.h / 2) }
  private open() { const now = performance.now(); this.holes = [...this.holes.filter(h => h.leaving), ...this.boxes().map((b, i) => new Hole(b, this.curve(b), now + i * 60, this.scale))]; this.stale = true }
  /** Goes along with the page while it scrolls or changes. */
  private follow() {
    const boxes = this.boxes(), { note } = this.parts!, mode = root.dataset.mode, all = JSON.stringify(boxes) + [innerHeight, note.offsetHeight, mode]
    if (!boxes.length || all === this.laid) return
    const open = this.holes.filter(h => !h.leaving)
    if (this.laid || open.length !== boxes.length) {
      const now = performance.now()
      if (open.length === boxes.length) open.forEach((h, i) => { if (!same(h.box, boxes[i])) h.to(boxes[i], now) })
      else { this.holes.forEach(h => h.close(now)); this.open() }
    }
    this.laid = all; this.stale = true
    const spot = this.lay()
    if (spot) this.put(spot)
  }

  /** Finds the best place for the bishop and the note, and puts the note there. The bishop lies over a corner of the opening, and the note over a corner of the bishop, so the three hang together at a slant, the way it moves. */
  private lay(): Spot | null {
    const boxes = this.boxes(), o = boxes.at(-1), { note } = this.parts!
    if (!o) return null
    const s = side(), W = root.clientWidth, H = innerHeight, w = note.offsetWidth, h = note.offsetHeight, m = 14, high = !!partsOf(this.stop!.at.at(-1)!)[0]?.closest('.topbar'), top = high ? 0 : barEnd()
    const list: { key: string; piece: Spot; note: Box; cost: number }[] = []
    const add = (key: string, x: number, y: number, dx: number, dy: number, more: number) => {
      const at: Box = { x: dx > 0 ? x + s * 0.7 : x + s * 0.3 - w, y: dy > 0 ? y + s * 0.7 : y + s * 0.3 - h, w, h }, off = Math.max(0, m - at.x) + Math.max(0, at.x + w + m - W) + Math.max(0, top + m / 2 - at.y) + Math.max(0, at.y + h + m - H)
      const out = Math.max(0, -x) + Math.max(0, x + s - W) + Math.max(0, top - y) + Math.max(0, y + s - H)
      at.x = clamp(at.x, m, Math.max(m, W - w - m)); at.y = clamp(at.y, top + m / 2, Math.max(top + m / 2, H - h - m))
      const piece = { x: clamp(x, 0, W - s), y: clamp(y, top, H - s) }, own = { ...piece, w: s, h: s }
      list.push({ key, piece, note: at, cost: off * 260 + out * 900 + boxes.reduce((sum, b) => sum + shared(at, b) * 4 + shared(own, b) * 8, 0) + Math.max(0, shared(at, own) - s * s * 0.1) * 20 + more - (key === this.key ? 9000 : 0) })
    }
    for (const dx of [1, -1]) for (const dy of [1, -1]) {
      const way = `${dx}${dy}`
      const right = dx > 0 ? o.x + o.w - s * 0.36 : o.x - s * 0.64, down = dy > 0 ? o.y + o.h - s * 0.36 : o.y - s * 0.64
      add(`c${way}`, right, down, dx, dy, dy > 0 ? 0 : 1500)
      for (let i = 0; i * s <= o.w - s; i++) add(`x${i}${way}`, o.x + i * s, down, dx, dy, 6000 + (dy > 0 ? 0 : 1500))
      for (let i = 0; i * s <= o.h - s; i++) add(`y${i}${way}`, right, o.y + i * s, dx, dy, 6000)
    }
    const best = list.reduce((a, b) => (b.cost < a.cost ? b : a))
    this.key = best.key
    note.style.translate = `${Math.round(best.note.x)}px ${Math.round(best.note.y)}px`
    return { x: Math.round(best.piece.x), y: Math.round(best.piece.y) }
  }
  private put(p: Spot) { this.spot = p; if (this.parts) this.parts.piece.style.translate = `${p.x}px ${p.y}px` }

  /** Takes the bishop somewhere in a slight curve. It leaves lines behind for a moment. */
  private walk(to: Spot) {
    this.path?.end(); this.path = null
    const from = this.spot ?? to, piece = this.parts?.piece, far = Math.hypot(to.x - from.x, to.y - from.y)
    if (!piece) return Promise.resolve()
    this.put(from); piece.dataset.on = ''
    if (calm() || far < 6) { this.put(to); return Promise.resolve() }
    return new Promise<void>(end => { this.path = { from, to, bend: Math.min(far * 0.14, 80) * (to.x < from.x ? 1 : -1), start: performance.now(), ms: clamp(240 + far * 0.34, 300, 680), end }; this.run() })
  }
  private stride(now: number) {
    const p = this.path!, s = side(), k = clamp((now - p.start) / p.ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, dx = p.to.x - p.from.x, dy = p.to.y - p.from.y, far = Math.hypot(dx, dy), out = Math.sin(Math.PI * e) * p.bend, was = this.spot!
    this.put({ x: p.from.x + dx * e - (dy / far) * out, y: p.from.y + dy * e + (dx / far) * out })
    const gone = Math.hypot(this.spot!.x - was.x, this.spot!.y - was.y), n = Math.ceil(gone / 6), before = this.trail.at(-1)?.far ?? 0
    for (let i = 1; i <= n; i++) this.trail.push({ x: was.x + ((this.spot!.x - was.x) * i) / n + s / 2, y: was.y + ((this.spot!.y - was.y) * i) / n + s / 2, from: now, far: before + (gone * i) / n })
    if (k === 1) { this.path = null; p.end() }
  }

  /** Presses the real thing: a ring goes out from it, and then it gets the click. */
  private async press(place: PlaceId, inside: string | undefined, on: () => boolean) {
    const part = partsOf(place).at(-1), el = inside ? part?.querySelector<HTMLElement>(inside) : part
    if (!el) return
    const r = el.getBoundingClientRect()
    if (!calm()) { this.ripples.push({ box: { x: r.left, y: r.top, w: r.width, h: r.height }, from: performance.now() }); this.stale = true; this.run(); await pause(210) }
    if (on() && el.isConnected) { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse' })); el.click() }
  }

  /** Scrolls until what it's about is in view, with room for the bishop and the note. */
  private async bring(stop: Stop) {
    const list = this.boxes(stop), s = side()
    if (!list.length || partsOf(stop.at.at(-1)!)[0]?.closest('.topbar')) return
    const o = list.at(-1)!, all = list.reduce(both), top = barEnd() + s * 0.9, bottom = innerHeight - s * 0.75, box = all.h <= bottom - top ? all : o
    if (box.y >= top && box.y + box.h <= bottom) return
    const room = bottom - top, by = box.h < room ? box.y - top - (room - box.h) * 0.36 : box.y - top, from = scrollY, to = clamp(from + by, 0, root.scrollHeight - innerHeight), start = performance.now()
    if (Math.abs(to - from) < 2) return
    if (calm()) { scrollTo(0, to); await pause(40); return }
    await new Promise<void>(done => { const step = (now: number) => { const k = Math.min(1, (now - start) / 380); scrollTo(0, from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else done() }; requestAnimationFrame(step) })
  }

  /** Takes the note away. It fades, unless the whole page goes. */
  private aside(now = false) { const note = this.parts?.note; if (!note) return; note.inert = true; if (note.dataset.on === 'in') note.dataset.on = now ? '' : 'out'; if (now) delete note.dataset.on }
  /** Takes the bishop away too. */
  private clear() { this.path?.end(); this.path = null; if (this.parts) delete this.parts.piece.dataset.on; this.run() }
}
