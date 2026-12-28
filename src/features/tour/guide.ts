import { setTouring } from '../../api/examples'
import { clamp, luck, side, SKY } from '../../art/board'
import type { Text } from '../../data/services'
import { calm } from '../../lib/motion'
import { pageShown, partsOf, pause, type, until, watchPage, type PlaceId } from '../../lib/places'

/** What the tour can do on a page: only what someone could do there with a mouse and a keyboard. */
export interface Hand { /** `inside` picks something in it. */ press: (place: PlaceId, inside?: string) => Promise<void>; type: (place: PlaceId, words: string) => Promise<void> }
export interface Act { /** What the button in the note says it will do. */ label: Text; run: (hand: Hand) => Promise<void>; /** Whether it's done, by the tour or by the person. */ done: () => boolean; /** It takes a while, and there's something to see. */ busy?: () => boolean }
export interface Stop {
  page: string
  /** What it's about. Each one gets its own opening, and the piece stands at the last one that's there. */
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
/** A square that shows for a moment: the trail of the piece, and the ring around what it presses. */
interface Spark extends Spot { size: number; from: number; to: number }

const root = document.documentElement
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const both = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } }
const wider = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by })
/** Adds a box to a list. Together with those next to it, it becomes one, unless that would take in a lot of other things. */
function join(list: Box[], box: Box, near: number, most: number) {
  for (let i = list.length - 1; i >= 0; i--) { const b = list[i], one = both(box, b); if (shared(wider(b, near), box) && one.w * one.h <= most * (b.w * b.h + box.w * box.h)) { box = one; list.splice(i, 1) } }
  list.push(box)
}
const same = (a: Box, b: Box) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h
const barEnd = () => document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
/** The logo in the top bar. The piece comes from there, and goes back into it. */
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

/** Squares that turn over one after the other, each at its own moment. */
class Patch {
  on: Uint8Array; private at: Float64Array; private to = 0; private left = 0
  constructor(readonly cols: number, readonly rows: number, on = 0) { this.on = new Uint8Array(cols * rows).fill(on); this.at = new Float64Array(cols * rows); this.to = on }
  /** `when` says after how many milliseconds a square has its turn. Less than 0 is never. */
  turn(to: 0 | 1, now: number, when: (c: number, r: number) => number) {
    this.to = to; this.left = 0
    for (let i = 0; i < this.on.length; i++) { const ms = this.on[i] === to ? -1 : when(i % this.cols, (i / this.cols) | 0); this.at[i] = ms < 0 ? 0 : now + ms; if (this.at[i]) this.left++ }
  }
  /** Says whether there's still something to come. */
  tick(now: number) { if (this.left) for (let i = 0; i < this.on.length; i++) if (this.at[i] && now >= this.at[i]) { this.on[i] = this.to; this.at[i] = 0; this.left-- } return this.left > 0 }
  get empty() { return !this.left && !this.on.some(Boolean) }
}
const RING = [0.3, 0.08, 0.03]
/** An opening in the veil, with loose squares around it. It's a whole number of squares wide, and it goes along with what it's about. */
class Hole {
  private squares: Patch; private salt: number; leaving = false
  constructor(public box: Box, private u: number, from: Spot, now: number, at: number) {
    const cols = Math.round(box.w / u) + 6, rows = Math.round(box.h / u) + 6
    this.salt = at
    this.squares = new Patch(cols, rows, calm() ? 1 : 0)
    if (calm()) for (let i = 0; i < cols * rows; i++) { if (this.ring(i % cols, (i / cols) | 0) && !this.loose(i % cols, (i / cols) | 0)) this.squares.on[i] = 0 }
    else { const far = Math.max(1, Math.hypot(box.w, box.h)); this.squares.turn(1, now, (c, r) => (this.ring(c, r) && !this.loose(c, r) ? -1 : 170 * (Math.hypot(box.x + (c - 2.5) * u - from.x, box.y + (r - 2.5) * u - from.y) / far) + 110 * luck(c, r, at))) }
  }
  /** How far outside the opening a square is. */
  private ring(c: number, r: number) { return Math.max(3 - c, c - this.squares.cols + 4, 3 - r, r - this.squares.rows + 4, 0) }
  private loose(c: number, r: number) { return luck(c, r, this.salt + 7) < RING[this.ring(c, r) - 1] }
  close(now: number) { this.leaving = true; this.squares.turn(0, now, (c, r) => (calm() ? 0 : 150 * luck(c, r, this.salt + 3))) }
  tick(now: number) { return this.squares.tick(now) }
  get gone() { return this.leaving && this.squares.empty }
  /** Once for the loose squares of every opening, and then for the openings themselves, so none of the squares lands on what's shown. */
  draw(loose: boolean, fill: (b: Box) => void, sky: (b: Box) => void) {
    const { box, u, squares } = this, { cols, rows, on } = squares, bar = barEnd(), top = box.y + box.h / 2 > bar ? bar : 0
    // What isn't in the bar at the top doesn't open it either.
    const below = (f: (b: Box) => void) => (b: Box) => { if (b.y >= top) f(b); else if (b.y + b.h > top) f({ ...b, y: top, h: b.y + b.h - top }) }, clear = below(fill), light = below(sky)
    let whole = !loose
    for (let r = 3; r < rows - 3 && whole; r++) for (let c = 3; c < cols - 3; c++) if (!on[r * cols + c]) { whole = false; break }
    if (whole) { clear(box); return }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const out = this.ring(c, r)
      if (!on[r * cols + c] || loose === !out) continue
      const at = { x: box.x + (c - 3) * u, y: box.y + (r - 3) * u, w: u, h: u }
      if (loose && luck(c, r, this.salt + 5) < 0.24) light(at); else clear(at)
    }
  }
}

const usable = 'a[href], button:not(:disabled), input:not(:disabled), select, textarea'
/** Puts the focus on a part of the page, on the first thing in it that can be used, or else at the start of the page. */
const focusOn = (part?: HTMLElement | null) => { (part?.matches(usable) ? part : part?.querySelector<HTMLElement>(usable) ?? document.getElementById('content'))?.focus({ preventScroll: true }) }
/** Whether there's something on the page for a step to point at. */
const shows = (stop: Stop) => stop.at.some(p => partsOf(p).length > 0) && (stop.ready?.() ?? true)

/** Two diagonals from one spot to another, the way a bishop moves. Where it would leave the board, it takes more and shorter ones. */
function moves(a: Spot, b: Spot, s: number): Spot[] {
  const dx = b.x - a.x, dy = b.y - a.y, u = (dx + dy) / 2, v = (dx - dy) / 2, w = root.clientWidth - s, h = innerHeight - s
  for (let k = 1; k <= 6; k++) for (const first of [u, v]) {
    const one = first === u ? { x: u / k, y: u / k } : { x: v / k, y: -v / k }, two = first === u ? { x: v / k, y: -v / k } : { x: u / k, y: u / k }, corners: Spot[] = [a]
    for (let i = 0; i < k; i++) for (const leg of [one, two]) { const p = corners.at(-1)!; corners.push({ x: p.x + leg.x, y: p.y + leg.y }) }
    if (k < 6 && corners.slice(1, -1).some(p => p.x < 0 || p.y < 0 || p.x > w || p.y > h)) continue
    const points: Spot[] = []
    for (let i = 1; i < corners.length; i++) { const p = corners[i - 1], q = corners[i], n = Math.round(Math.abs(q.x - p.x) / s); for (let j = 1; j <= n; j++) points.push({ x: Math.round(p.x + ((q.x - p.x) * j) / n), y: Math.round(p.y + ((q.y - p.y) * j) / n) }) }
    return [...points.filter((p, i) => i < points.length - 1 || Math.hypot(p.x - b.x, p.y - b.y) > s / 2), b]
  }
  return [b]
}

/**
 * Shows people around. A chess bishop goes to the real parts of a page, opens the veil around them and stands beside them with a note.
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
  private veil = new Patch(1, 1); private holes: Hole[] = []; private sparks: Spark[] = []; private path: { points: Spot[]; start: number; ms: number; at: number; end: () => void } | null = null
  private frame = 0; private turn = 0; private looked = 0; private missed = 0; private touched = -Infinity; private acted = false; private since = 0; private quiet = false; private stale = true; private covered = false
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
    Object.assign(this, { id, stops, n: 0, spot: from ? { x: Math.round(from.left), y: Math.round(from.top) } : home(), holes: [], sparks: [], path: null, key: '' })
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
      if (this.spot) document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: this.spot.x + side() / 2, clientY: this.spot.y + side() / 2 })) // The new page starts where the piece is.
      const there = await this.visit(page)
      if (!on()) return
      if (!there) { this.pause(); return }
    }
    if ('whole' in root.dataset) { await pause(300); if (!on()) return } // The new page is still turning up.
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
    this.holes = []; this.sparks = []; this.veil = new Patch(this.veil.cols, this.veil.rows); this.covered = false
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
    let more = this.veil.tick(now)
    for (const h of this.holes) if (h.tick(now)) more = true
    const n = this.holes.length + this.sparks.length
    this.holes = this.holes.filter(h => !h.gone); this.sparks = this.sparks.filter(s => s.to > now)
    if (more || this.stale || this.sparks.length || n) this.draw(now)
    this.stale = more || n !== this.holes.length + this.sparks.length
    if (this.state === 'here' || more || this.stale || this.path || this.sparks.length) this.run()
    else if (this.state === 'off') this.parts.stage.hidden = true // Nothing is left on it.
  }
  private run() { if (!this.frame && this.parts) this.frame = requestAnimationFrame(this.frameOf) }

  private fit() {
    if (!this.parts) return
    const { canvas, piece } = this.parts, w = root.clientWidth, h = innerHeight, s = side()
    this.scale = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * this.scale); canvas.height = Math.round(h * this.scale)
    Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` })
    piece.style.setProperty('--dot', `${Math.max(1, Math.round((s * 0.86 * this.scale) / 19)) / this.scale}px`)
    this.veil = new Patch(Math.ceil(w / s), Math.ceil(h / s), this.veil.on.some(Boolean) ? 1 : 0); this.laid = ''; this.stale = true
    this.run()
  }
  /** Dims the page around what it's about, square by square, or lights it again. */
  private cover(on: boolean) {
    const { cols } = this.veil, now = performance.now()
    if (on === this.covered) return
    this.covered = on
    if (calm()) { this.veil = new Patch(cols, this.veil.rows, on ? 1 : 0); if (!on) this.holes = [] } else this.veil.turn(on ? 1 : 0, now, (c, r) => 260 * luck(c, r, on ? 21 : 22))
    this.stale = true; this.run()
  }
  private draw(now: number) {
    const x = this.x!, k = this.scale, at = (b: Box, f: (l: number, t: number, w: number, h: number) => void) => { const l = Math.round(b.x * k), t = Math.round(b.y * k); f(l, t, Math.round((b.x + b.w) * k) - l, Math.round((b.y + b.h) * k) - t) }
    const s = side(), { veil } = this, clear = (b: Box) => at(b, (l, t, w, h) => x.clearRect(l, t, w, h)), sky = (b: Box) => { x.fillStyle = SKY; at(b, (l, t, w, h) => x.fillRect(l, t, w, h)) }
    x.clearRect(0, 0, x.canvas.width, x.canvas.height)
    x.fillStyle = root.dataset.mode === 'dark' ? 'rgb(18 38 98 / .62)' : 'rgb(20 44 122 / .64)'
    if (veil.on.every(Boolean)) x.fillRect(0, 0, x.canvas.width, x.canvas.height)
    else for (let i = 0; i < veil.on.length; i++) if (veil.on[i]) at({ x: (i % veil.cols) * s, y: ((i / veil.cols) | 0) * s, w: s, h: s }, (l, t, w, h) => x.fillRect(l, t, w, h))
    if (veil.on.some(Boolean)) for (const loose of [true, false]) for (const h of this.holes) h.draw(loose, clear, sky)
    for (const p of this.sparks) if (p.from <= now) sky({ x: p.x, y: p.y, w: p.size, h: p.size })
  }

  /** The openings for a step, a whole number of half squares wide. */
  private boxes(stop = this.stop!): Box[] {
    const s = side(), u = s / 2, pad = Math.round(s * 0.2), list: Box[] = []
    for (const b of stop.at.flatMap(boxesOf)) join(list, b, s, 1.35)
    return list.map(b => { const w = Math.ceil((b.w + 2 * pad) / u) * u, h = Math.ceil((b.h + 2 * pad) / u) * u; return { x: Math.round(b.x + b.w / 2 - w / 2), y: Math.round(b.y + b.h / 2 - h / 2), w, h } })
  }
  private open() { const now = performance.now(), from = this.spot!; this.holes = [...this.holes.filter(h => h.leaving), ...this.boxes().map((b, i) => new Hole(b, side() / 2, from, now, this.n * 10 + i))]; this.stale = true }
  /** Goes along with the page while it scrolls or changes. */
  private follow() {
    const boxes = this.boxes(), { note } = this.parts!, mode = root.dataset.mode, all = JSON.stringify(boxes) + [innerHeight, note.offsetHeight, mode]
    if (!boxes.length || all === this.laid) return
    const open = this.holes.filter(h => !h.leaving)
    if (this.laid || open.length !== boxes.length) {
      if (open.length === boxes.length && open.every((h, i) => h.box.w === boxes[i].w && h.box.h === boxes[i].h)) open.forEach((h, i) => { if (!same(h.box, boxes[i])) h.box = boxes[i] })
      else { const now = performance.now(); this.holes.forEach(h => { if (!h.leaving) h.close(now) }); this.open() }
    }
    this.laid = all; this.stale = true
    const spot = this.lay()
    if (spot) this.put(spot)
  }

  /** Finds the best place for the piece and the note, and puts the note there. The piece touches a corner of the opening, and the note a corner of the piece, like the squares a bishop can reach. */
  private lay(): Spot | null {
    const boxes = this.boxes(), o = boxes.at(-1), { note } = this.parts!
    if (!o) return null
    const s = side(), W = root.clientWidth, H = innerHeight, w = note.offsetWidth, h = note.offsetHeight, m = 14, high = !!partsOf(this.stop!.at.at(-1)!)[0]?.closest('.topbar'), top = high ? 0 : barEnd()
    const list: { key: string; piece: Spot; note: Box; cost: number }[] = []
    const add = (key: string, x: number, y: number, dx: number, dy: number, more: number) => {
      const at: Box = { x: dx > 0 ? x + s : x - w, y: dy > 0 ? y + s : y - h, w, h }, off = Math.max(0, m - at.x) + Math.max(0, at.x + w + m - W) + Math.max(0, top + m / 2 - at.y) + Math.max(0, at.y + h + m - H)
      const out = Math.max(0, -x) + Math.max(0, x + s - W) + Math.max(0, top - y) + Math.max(0, y + s - H)
      at.x = clamp(at.x, m, Math.max(m, W - w - m)); at.y = clamp(at.y, top + m / 2, Math.max(top + m / 2, H - h - m))
      const piece = { x: clamp(x, 0, W - s), y: clamp(y, top, H - s) }, own = { ...piece, w: s, h: s }
      list.push({ key, piece, note: at, cost: off * 260 + out * 900 + boxes.reduce((sum, b) => sum + shared(at, b) * 4 + shared(own, b) * 30, 0) + shared(at, own) * 60 + more - (key === this.key ? 9000 : 0) })
    }
    for (const dx of [1, -1]) for (const dy of [1, -1]) {
      const way = `${dx}${dy}`
      add(`c${way}`, dx > 0 ? o.x + o.w : o.x - s, dy > 0 ? o.y + o.h : o.y - s, dx, dy, dy > 0 ? 0 : 1500)
      for (let i = 0; i * s <= o.w - s; i++) add(`x${i}${way}`, o.x + i * s, dy > 0 ? o.y + o.h : o.y - s, dx, dy, 6000 + (dy > 0 ? 0 : 1500))
      for (let i = 0; i * s <= o.h - s; i++) add(`y${i}${way}`, dx > 0 ? o.x + o.w : o.x - s, o.y + i * s, dx, dy, 6000)
    }
    const best = list.reduce((a, b) => (b.cost < a.cost ? b : a))
    this.key = best.key
    note.style.translate = `${Math.round(best.note.x)}px ${Math.round(best.note.y)}px`
    return { x: Math.round(best.piece.x), y: Math.round(best.piece.y) }
  }
  private put(p: Spot) { this.spot = p; if (this.parts) this.parts.piece.style.translate = `${p.x}px ${p.y}px` }

  /** Takes the piece somewhere along two diagonals. It leaves squares behind for a moment. */
  private walk(to: Spot) {
    this.path?.end(); this.path = null
    const s = side(), from = this.spot ?? to, piece = this.parts?.piece
    if (!piece) return Promise.resolve()
    this.put(from); piece.dataset.on = ''
    if (calm() || Math.hypot(to.x - from.x, to.y - from.y) < s / 2) { this.put(to); return Promise.resolve() }
    const points = moves(from, to, s)
    return new Promise<void>(end => { this.path = { points, start: performance.now(), ms: clamp(points.length * 26, 130, 520), at: -1, end }; this.run() })
  }
  private stride(now: number) {
    const p = this.path!, s = side(), k = Math.min(p.points.length - 1, Math.floor(((now - p.start) / p.ms) * p.points.length))
    for (; p.at < k; p.at++) { this.sparks.push({ ...this.spot!, size: s, from: now, to: now + 190 }); this.put(p.points[p.at + 1]) }
    if (p.at >= p.points.length - 1) { this.path = null; p.end() }
  }

  /** Presses the real thing: squares light up around it, it turns as if someone pointed at it, and then it gets the click. */
  private async press(place: PlaceId, inside: string | undefined, on: () => boolean) {
    const part = partsOf(place).at(-1), el = inside ? part?.querySelector<HTMLElement>(inside) : part
    if (!el) return
    const r = el.getBoundingClientRect(), u = side() / 2, now = performance.now()
    if (!calm()) {
      const cols = Math.ceil(r.width / u) + 2, rows = Math.ceil(r.height / u) + 2, x0 = Math.round(r.left + r.width / 2 - (cols * u) / 2), y0 = Math.round(r.top + r.height / 2 - (rows * u) / 2)
      for (let c = 0; c < cols; c++) for (let j = 0; j < rows; j++) if ((!c || !j || c === cols - 1 || j === rows - 1) && luck(c, j, 31) < 0.55) { const from = now + 90 * luck(c, j, 32); this.sparks.push({ x: x0 + c * u, y: y0 + j * u, size: u, from, to: from + 150 }) }
      this.run(); el.classList.add('over')
      await pause(230)
    }
    if (on() && el.isConnected) { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerType: 'mouse' })); el.click() }
    setTimeout(() => el.classList.remove('over'), 160)
  }

  /** Scrolls until what it's about is in view, with room for the piece and the note. */
  private async bring(stop: Stop) {
    const list = this.boxes(stop), s = side()
    if (!list.length || partsOf(stop.at.at(-1)!)[0]?.closest('.topbar')) return
    const o = list.at(-1)!, all = list.reduce(both), top = barEnd() + (document.querySelector<HTMLElement>('.fringe')?.offsetHeight ?? 0) + s * 0.4, bottom = innerHeight - s * 0.75, box = all.h <= bottom - top ? all : o
    if (box.y >= top && box.y + box.h <= bottom) return
    const room = bottom - top, by = box.h < room ? box.y - top - (room - box.h) * 0.36 : box.y - top, from = scrollY, to = clamp(from + by, 0, root.scrollHeight - innerHeight), start = performance.now()
    if (Math.abs(to - from) < 2) return
    if (calm()) { scrollTo(0, to); await pause(40); return }
    await new Promise<void>(done => { const step = (now: number) => { const k = Math.min(1, (now - start) / 380); scrollTo(0, from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else done() }; requestAnimationFrame(step) })
  }

  /** Takes the note away. It goes in squares, unless the whole page goes. */
  private aside(now = false) { const note = this.parts?.note; if (!note) return; note.inert = true; if (note.dataset.on === 'in') note.dataset.on = now ? '' : 'out'; if (now) delete note.dataset.on }
  /** Takes the piece away too. */
  private clear() { this.path?.end(); this.path = null; if (this.parts) delete this.parts.piece.dataset.on; this.run() }
}
