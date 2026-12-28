import { BLACK, BLUE, canvas, clamp, luck, middle, side, SKY } from './board'
import { drawable, front, stand, view, type Room, type Scene, type View } from './scenes'

/*
 * The wall: one board of squares over the whole screen, behind the words. It opens up to whatever is shown, in the outline of that.
 * The squares stay where they are while the page scrolls. When a part of the page passes them, or something else is shown, they turn over, some of them by way of another color.
 * Only squares that change are drawn again.
 */

/** What a square can show. A picture has its number on top. */
const PAGE = 0, RISE = 1, ON_BLUE = 2, ON_BLACK = 3, LIGHT = 4, LOOSE = 5, PICTURE = 6, MORE = 7, EACH = 8
/** How likely a square is part of the wall, in the columns around its left edge: two before it, then the first two of it. */
const EDGE = [0, 0.16, 0.55, 0.86]
/** How many rows ahead of a part of the page its first squares come. Few are far ahead, and most are close. */
const ahead = (l: number) => clamp(-Math.log(l / 0.95) / 0.74, -0.05, 4.6)

interface Stage { scene: Scene; no: number; view: View; picture: HTMLCanvasElement; /** How much of each square is open, from 0 to 1. */ share: Float32Array }
export interface Look { night: boolean; /** The color of the page beside the wall, and of its first squares. */ page: string; rise: string; /** The opening is closing: only the foot of what's shown is whole, and nothing is left of its head. */ shut?: boolean }

export class Wall {
  private x: CanvasRenderingContext2D; private room!: Room; private stage!: Stage; private kept: Stage[] = []; private no = 0
  private shown = new Int32Array(); private next = new Int32Array(); private due = new Float64Array(); private by = new Uint8Array(); private lit = new Float64Array()
  private xs: number[] = []; private ys: number[] = []; private from = 0; private scale = 1
  private frame = 0; private timer = 0; private wave: { way: 'up' | 'down' | 'left'; ms: number } | null = null; private list: [number, number] | null = null; private gap = Infinity
  private calm = false; private clock = 0; private last = 0
  constructor(private el: HTMLCanvasElement, private scene: Scene, private look: Look, /** In a box, with the picture on the right of it or in the middle. */ private boxed: false | 'side' | 'middle' = false) { this.x = el.getContext('2d', { alpha: false })! }

  /** Measures the screen and draws everything at once. */
  fit() {
    const w = this.el.parentElement!.clientWidth, h = this.el.parentElement!.clientHeight, s = side(), q = s / 4, scale = Math.min(devicePixelRatio || 1, 2), cols = Math.ceil(w / s), rows = Math.ceil(h / s), x0 = this.boxed === 'middle' ? 0 : this.boxed ? Math.round(cols * 0.66) : Math.min(middle(), cols - 4), bar = this.boxed ? 0 : s * 1.5
    if (!w || !h) return
    if (this.room && this.room.w === w && this.room.h === h && this.room.s === s && this.scale === scale) return
    this.room = { w, h, bar, s, q, cols, rows, x0, fine: { cols: cols * 4, rows: rows * 4 }, cx: Math.round((x0 * s + (w - x0 * s) / 2) / q) * q }
    this.scale = scale; this.xs = Array.from({ length: cols + 1 }, (_, c) => Math.round(c * s * scale)); this.ys = Array.from({ length: rows + 1 }, (_, r) => Math.round(r * s * scale)); this.from = this.xs[Math.max(0, x0 - 5)]
    this.el.width = Math.round(w * scale); this.el.height = Math.round(h * scale); Object.assign(this.el.style, { width: `${this.el.width / scale}px`, height: `${this.el.height / scale}px` })
    const n = cols * rows
    this.shown = new Int32Array(n).fill(-1); this.next = new Int32Array(n).fill(-1); this.due = new Float64Array(n); this.by = new Uint8Array(n); this.lit = new Float64Array(n)
    this.kept = []; this.stage = this.make(this.scene); this.all()
  }
  /** Where the bishop stands, if that's what is shown. */
  stand() { return this.room && (this.scene === 'faces' || this.scene === 'one') && !this.look.shut && !(this.list && this.list[0] < this.room.h * 0.4) ? stand(this.room) : null }
  /** Light or dark, or people whose photos have only just loaded. */
  again(look = this.look) { this.look = look; this.kept = []; if (this.room) { this.stage = this.make(this.scene); this.all() } }
  /** Turns into something else. `way` says which side it comes from. */
  show(scene: Scene, way: 'up' | 'down' | 'left' = 'up', ms = 640) {
    if (scene === this.scene || !this.room) { this.scene = scene; return }
    this.scene = scene; this.stage = this.make(scene); this.wave = calmly() ? null : { way, ms }; if (calmly()) this.all(); else this.go()
  }
  /** Gets another picture ready while there's nothing else to do. */
  prepare(scene: Scene) { if (this.room && drawable(scene)) this.make(scene) }
  /** Where the part of the page with its own color begins and ends on the screen, and how far above it the last words stand. Without one, the wall is everywhere. */
  move(list: [number, number] | null, gap = Infinity) { this.list = list; this.gap = gap; if (this.room) this.go() }
  hold(on: boolean) { this.calm = on; if (on) clearTimeout(this.timer); else this.wait() }
  /** The pointer opens squares, and they close again behind it. */
  point(x: number, y: number) {
    if (!this.room || calmly()) return
    const { s, cols, rows, x0 } = this.room, c = Math.floor(x / s), r = Math.floor(y / s), now = performance.now()
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (c + i > x0 + 1 && c + i < cols && r + j >= 0 && r + j < rows && (!i && !j || luck(c + i, r + j, Math.floor(now / 240)) < 0.16)) this.lit[(r + j) * cols + c + i] = now + 260 + luck(c, r) * 340
    this.go()
  }
  stop() { cancelAnimationFrame(this.frame); clearTimeout(this.timer); this.frame = this.timer = -1; this.kept = [] }

  private make(scene: Scene): Stage {
    const old = this.kept.find(k => k.scene === scene)
    if (old) { this.kept = [...this.kept.filter(k => k !== old), old]; return old }
    const { room, scale, from } = this, { cols, rows, fine } = room, v = view(scene, room, this.look.night), share = new Float32Array(cols * rows)
    const picture = canvas(this.el.width - from, this.el.height, x => { x.translate(-from, 0); x.scale(scale, scale); v.draw(x) })
    for (let i = 0; i < v.open.length; i++) if (v.open[i]) share[Math.floor(i / fine.cols / 4) * cols + Math.floor((i % fine.cols) / 4)] += 1 / 16
    const stage = { scene, no: ++this.no, view: v, picture, share }
    if (drawable(scene)) this.kept = [...this.kept.slice(-3), stage]
    return stage
  }

  /** Which of its colors a square has right now. It rolls again every ten seconds or so, each at its own time. */
  private want(i: number, now: number): number {
    const { stage: { view: v, share, no }, list, look } = this, { cols, x0, s, fine } = this.room, c = i % cols, r = (i / cols) | 0, turn = Math.floor(this.clock / 11 + luck(c, r, 77)), key = (color: string) => (color === BLACK ? ON_BLACK : ON_BLUE)
    const beside = c - x0
    if (beside < 2 && (beside < -2 || luck(c, r, 11 + turn) >= EDGE[beside + 2])) { // Beside the wall.
      if (!list) return key(front(look.night))
      const y = (r + 0.5) * s, d = Math.max(list[0] - y, y - list[1]) / s, l = luck(c, r, 5)
      return d < Math.min(ahead(l), this.gap / s - 0.5) ? (d > -1.6 && luck(c, r, 6) < 0.13 ? LIGHT : d > 0 ? RISE : PAGE) : key(front(look.night))
    }
    if (list && beside >= 0 && beside < 2 && luck(c, r, 12 + turn) > 0.92) { const y = (r + 0.5) * s; if (Math.max(list[0] - y, y - list[1]) / s < 1) return LIGHT }
    if (this.lit[i] > now && share[i] < 1) return no * EACH + MORE
    if (look.shut && share[i] && luck(c, r, 31) < 1.45 - 1.9 * ((r + 0.5) / this.room.rows)) return key(v.wall)
    const l = this.roll(c, r)
    if (l < 0.2) {
      const d = v.far[(r * 4 + 2) * fine.cols + c * 4 + 2] / 4, blue = luck(c, r, 22) < 0.42, alone = !this.near(c, r, l)
      // A light blue one may touch the outline. One in the color of what's shown would change its shape, so that keeps away.
      if (alone && !share[i] && beside >= 0 && d > (blue ? 0.4 : 1.35) && d < 3 && l < 0.2 * (1 - d / 3.6)) return blue ? LIGHT : no * EACH + (v.loose ? LOOSE : MORE)
      if (alone && v.inside && share[i] > 0.99 && d < -0.9 && l < 0.05) return blue ? LIGHT : key(v.wall)
    }
    return share[i] ? no * EACH + PICTURE : key(v.wall)
  }
  private roll(c: number, r: number) { return luck(c, r, 21 + Math.floor(this.clock / 11 + luck(c, r, 77))) }
  /** Whether a square beside this one is more likely to be a loose one, so two never make a bar. */
  private near(c: number, r: number, l: number) { return this.roll(c - 1, r) < l || this.roll(c + 1, r) < l || this.roll(c, r - 1) < l || this.roll(c, r + 1) < l }
  private color(key: number) { const v = this.stage.view, kind = key < EACH ? key : key % EACH; return kind === PAGE ? this.look.page : kind === RISE ? this.look.rise : kind === ON_BLUE ? BLUE : kind === ON_BLACK ? BLACK : kind === LIGHT ? SKY : kind === LOOSE ? v.loose : kind === PICTURE ? '' : v.wall }
  private put(i: number, key: number) {
    const { x, xs, ys, stage: { view: v, picture }, room: { cols, s }, scale } = this, c = i % cols, r = (i / cols) | 0, l = xs[c], t = ys[r], a = xs[c + 1] - l, b = ys[r + 1] - t, kind = key < EACH ? key : key % EACH
    x.fillStyle = this.color(key) || v.wall
    if (kind === MORE) {
      if (v.more) { x.save(); x.scale(scale, scale); const ok = v.more(x, c * s, r * s, s); x.restore(); if (ok) return; x.fillStyle = SKY } else x.fillStyle = v.loose
    }
    x.fillRect(l, t, a, b)
    if (kind === PICTURE) x.drawImage(picture, l - this.from, t, a, b, l, t, a, b)
  }
  private all() { const now = performance.now(); this.wave = null; for (let i = 0; i < this.shown.length; i++) { const k = this.want(i, now); this.next[i] = this.shown[i] = k; this.put(i, k) } this.wait() }

  private go() { if (!this.frame) this.frame = requestAnimationFrame(this.draw) }
  /** Something may have to change by itself: a loose square whose time has come. */
  private wait() { clearTimeout(this.timer); if (!this.calm && this.timer !== -1 && !calmly()) this.timer = window.setTimeout(() => this.go(), 420) }
  private draw = (now: number) => {
    this.frame = 0
    if (!this.room) return
    if (!this.calm) this.clock += Math.min(1, Math.max(0, (now - (this.last || now)) / 1000)); this.last = now
    const { cols, rows, x0 } = this.room, { shown, next, due, by, wave } = this
    let busy = false
    for (let i = 0; i < shown.length; i++) {
      const k = this.want(i, now)
      if (k !== next[i]) {
        const c = i % cols, r = (i / cols) | 0
        next[i] = k; due[i] = now; by[i] = 0
        if (wave) {
          const at = wave.way === 'left' ? 1 - (c - x0 + 3) / (cols - x0 + 3) : wave.way === 'up' ? 1 - r / rows : r / rows
          due[i] += (clamp(at) * 0.6 + luck(c, r, 40 + this.no) * 0.4) * wave.ms; by[i] = luck(c, r, 60 + this.no) < 0.5 ? (luck(c, r, 61) < 0.7 ? 1 : 2) : 0
        } else if (this.lit[i] <= now && luck(c, r, 41) < 0.3 && !calmly() && this.color(shown[i]) !== this.color(k)) by[i] = 1 // In dark the wall and the page are the same black, and turning over nothing would only flicker behind the words.
      }
      if (shown[i] === k) { if (by[i] === 0) continue }
      if (this.lit[i] > now) busy = true
      if (shown[i] === k && !by[i]) continue
      if (now < due[i]) { busy = true; continue }
      if (by[i]) { this.put(i, by[i] === 1 ? LIGHT : ON_BLUE); shown[i] = -2; by[i] = 0; due[i] = now + 70; busy = true; continue }
      this.put(i, k); shown[i] = k
    }
    this.wave = null
    for (let i = 0; i < this.lit.length && !busy; i++) if (this.lit[i] > now) busy = true
    if (busy) this.go(); else this.wait()
  }
}
const less = matchMedia('(prefers-reduced-motion: reduce)'), calmly = () => less.matches
