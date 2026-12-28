import { calm } from '../lib/motion'
import { main, Outline, tones, Waves, write } from './field'
import { blank, clamp, colorOf, digit, digits, each, FAINT, gray, luck, Slate, spotOf, step, TALL, type Cells, type Grid, type Stir } from './numbers'
import { drawable, photoOf, picture, type Picture, type Scene } from './scenes'

const CHANGE = 950 // Milliseconds from one picture to the next.
const SLOW = 7 // Milliseconds. If drawing takes longer, a changing picture is drawn in every other frame, so the page itself still scrolls smoothly.
const ACROSS = 132 // Signs at most. A larger screen gets larger ones, not more, so it stays quick.
const BEAT = 40 // The slow change: this many milliseconds from one step to the next. Digits change with every third.
const LATE = 40 // Milliseconds from one frame to the next. A computer that needs longer than that gets fewer steps, and in the end none.
/** The bishop stands on the lower edge, with a little of its foot below that. HEAD is what stays free above it, as a part of the height, and MOST how tall it gets, as a part of the square. */
const LOW = 1.05, HEAD = 0.04, MOST = 1.7, BALL = 8.8 / 120
const ROOM = 0.35 // How far the digits stay away from the outline, in cells of the field.

/** The time for the slow change, in seconds. All pictures share it, so one page blends into the next without a jump. It starts at a moment that looks good standing still. */
let clock = 12.5, ticked = 0
/** How far the slow change may take a digit: a pale one goes from half as strong to twice as strong, a heavy one hardly moves. */
const sway = (ink: number) => Math.min(ink * 0.5, 0.14 - ink * 0.1)
/** How much of the next picture there is at a height from 0 to 1, `t` of the way there. The change is a wide band that runs from the foot up, or from the top down. */
const part = (t: number, up: boolean) => (v: number) => step(0, 1, t * 1.9 - 0.9 * (up ? 1 - v : v))

/** Takes the color out of the digits, and some of the difference between light and dark, so the words in front come first. */
const drain = (p: Picture, night: boolean) => {
  const rgb = p.digits?.rgb, middle = main(gray, night ? 'dark' : 'light')[1]
  if (rgb) for (let q = 0; q < rgb.length; q += 3) rgb.fill(0.66 * (0.3 * rgb[q] + 0.59 * rgb[q + 1] + 0.11 * rgb[q + 2]) + 0.34 * middle, q, q + 3)
  return p
}

/**
 * A picture: a field of signs with something cut out of it, and digits inside that. The field goes on to every edge of the space it has, a page or a card. What it shows stands in `.spot`.
 * It's drawn in two halves, so the second face can come in after someone signs in. While nothing else happens, it changes slowly.
 */
export class Plate {
  private g: Grid | null = null; private inner!: Grid; private halves: { slate: Slate; first: number }[] = []; private inside!: Slate; private waves!: Waves; private color = new Uint32Array(); private crown = new Float32Array()
  private kept = new Map<Scene, Picture>(); private goal!: Picture; private now!: Picture; private old: Picture | null = null; private mid!: Required<Picture>
  private key = ''; private began = 0; private up = true; private frame = 0; private last = 0; private drawn = 0; private cost = 0; private when = { seen: false, still: false }; private moving = false; private beat = 0; private rest = BEAT; private lag = 0; private mesh = 1
  private at = { left: 0, top: 0, width: 1, height: 1 }; private spot = { x: 0.5, y: 0.5, on: 0, toX: 0.5, toY: 0.5, want: 0 }
  /** `canvases`: the left-hand half, the right-hand half and the digits. `quiet`: all of it is gray. */
  constructor(private box: HTMLElement, private canvases: HTMLCanvasElement[], private scene: Scene, private night: boolean, private quiet = false) {}

  /** Takes the size of the space it has. If that's a new one, everything is drawn again at once. */
  fit() {
    const { box } = this, spot = box.querySelector<HTMLElement>('.spot')!, size = Math.min(spot.offsetWidth, spot.offsetHeight)
    const scale = Math.min(devicePixelRatio || 1, 2), key = [size, spot.offsetLeft, spot.offsetTop, box.clientWidth, box.clientHeight, scale].join()
    if (size < 80 || key === this.key) return
    this.key = key
    // Two digits fit side by side in a cell of the field, and the square is a number of dozens wide, so the larger digits of one picture always fit.
    const cw = 2 * Math.max(3, Math.round(0.5 * Math.max(parseFloat(getComputedStyle(document.documentElement).fontSize) * 0.62, size / ACROSS) * scale)), w = Math.max(24, Math.floor((size * scale) / cw / 12) * 12)
    const middle = Math.round((spot.offsetLeft + spot.offsetWidth / 2) * scale), top = Math.round((spot.offsetTop + spot.offsetHeight / 2) * scale - (w * cw) / 2)
    const before = Math.ceil(middle / cw), after = Math.ceil((box.clientWidth * scale - middle) / cw), above = Math.max(0, Math.ceil(top / cw)), rows = above + Math.ceil((box.clientHeight * scale - top) / cw)
    const one = w * cw, edge = (box.clientHeight * scale - top) / one, tall = Math.min((edge - ((spot.offsetTop + HEAD * box.clientHeight) * scale - top) / one) / (LOW - 0.03), MOST), ball = (edge - tall * (LOW - BALL)) * w, foot = Math.round(ball) / w + tall * (1 - BALL) // The middle of its ball lies between two rows, so that's as round as it can be.
    const g = (this.g = { cols: before + after, rows, cw, ch: cw, scale, spot: { x: before - w / 2, y: above, w, h: w }, stand: { foot, tall } }), dw = cw / 2, dh = Math.round(dw * TALL), inner = (this.inner = { cols: w * 2, rows: Math.ceil(((rows - above) * cw) / dh), cw: dw, ch: dh, scale, spot: { x: 0, y: 0, w: w * 2, h: (w * cw) / dh } })
    const place = (c: HTMLCanvasElement, left: number, top: number, cols: number, rows: number, w: number, h: number) => { Object.assign(c.style, { left: `${left / scale}px`, top: `${top / scale}px`, width: `${(cols * w) / scale}px`, height: `${(rows * h) / scale}px` }); return new Slate(c.getContext('2d')!, cols, rows, w, h) }, [l, r, d] = this.canvases
    this.halves = [{ slate: place(l, middle - before * cw, top - above * cw, before, rows, cw, cw), first: 0 }, { slate: place(r, middle, top - above * cw, after, rows, cw, cw), first: before }]
    this.inside = place(d, middle - (w / 2) * cw, top, inner.cols, inner.rows, dw, dh)
    this.at = { left: (middle - (w / 2) * cw) / scale, top: top / scale, width: (w * cw) / scale, height: (w * cw) / scale }
    for (const [k, v] of Object.entries(this.at)) box.style.setProperty(`--${k}`, `${v}px`)
    this.crown = new Float32Array(g.cols * g.rows)
    each(g, (q, u, v) => { this.crown[q] = 1 - step(0.3, 1, Math.hypot((u - 0.5) / tall / 0.32, Math.max(0, (v - foot) / tall + 1.04) / 0.13)) })
    this.waves = new Waves(g); this.color = new Uint32Array(g.cols * g.rows); this.mid = { outline: new Outline(g), digits: blank(inner.cols * inner.rows) }
    this.kept.clear(); this.old = null; this.paintColor(); this.goal = this.make(); this.settle(); if (this.mesh < 1) this.wake()
  }
  /** How close together the two halves are now, from 0 to 1. While there's only one of them, 0. */
  private near() { if (this.alone) return 0; const [l, r] = this.canvases.map(c => c.getBoundingClientRect()); return r.width ? clamp(1 - (r.left - l.right) / r.width) : 1 }
  private get alone() { return this.box.classList.contains('alone') }
  private paintColor() { if (this.quiet) { this.color.fill(colorOf(main(gray, this.night ? 'dark' : 'light'))); return } this.mesh = this.near(); tones(this.g!, this.night, this.mesh, this.color) }
  private make() {
    let had = this.kept.get(this.scene)
    if (!had) { had = picture(this.scene, this.g!, this.inner, this.night); if (this.quiet) drain(had, this.night) }
    if (drawable(this.scene)) this.kept.set(this.scene, had)
    return had
  }
  /** Writes whatever is different now. */
  private paint(p: Picture, { field = true, stir }: { field?: boolean; stir?: Stir } = {}) {
    const g = this.g!, { spot: s } = this
    this.now = p
    if (field) {
      const strength = this.waves.at(clock, p.outline), { x, y, w, h } = spotOf(g)
      // The field gathers around the pointer as well.
      if (s.on > 0.01 && !photoOf[this.scene]) for (let j = 0, q = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++, q++) { const d = ((i + 0.5 - x) / w - s.x) ** 2 + ((j + 0.5 - y) / h - s.y) ** 2; if (d < 0.03) strength[q] = clamp(strength[q] + 0.34 * s.on * Math.exp(-d / 0.006)) }
      // A face on its own fades away over its forehead. Otherwise it would end there in a straight line, halfway across the page.
      if (this.mesh < 1) for (let q = 0; q < this.crown.length; q++) strength[q] *= 1 - this.crown[q] * (1 - this.mesh)
      for (const { slate, first } of this.halves) write(slate, g, first, strength, this.color, p.outline)
    }
    this.fill(p, stir)
  }
  /** Writes the digits inside the outline, each one a little lighter or heavier as the waves go by. */
  private fill({ digits: c, outline }: Picture, stir?: Stir) {
    const { inner: { cols, rows, cw, ch }, g, inside: slate, waves: { tide } } = this, { x, y } = spotOf(g!), big = g!.cw
    for (let j = 0, q = 0; j < rows; j++) for (let i = 0; i < cols; i++, q++) {
      const k = c?.size[q] ?? 1, a = i % k, b = j % k // The middle of a digit decides for all of it, so none is cut.
      if (!c?.ink[q] || outline.at(x + (i - a + k / 2) / 2, y + ((j - b + k / 2) * ch) / big) + ROOM >= 0) { if (!slate.has(i, j, 0, 0)) slate.put(i, j, 0, 0); continue }
      const first = q - b * cols - a, was = c.ink[q], ink = clamp(was + sway(was) * tide[(y + ((((j - b + 0.5) * ch) / big) | 0)) * g!.cols + x + ((i - a) >> 1)])
      const n = digit(first, ink, stir), key = ink < FAINT ? 0 : (n + 1) * 16 + k, rgb = key ? colorOf(c.rgb, q * 3) : 0
      if (slate.has(i, j, key, rgb)) continue
      if (key) slate.put(i, j, key, rgb, digits(cw * k, ch * k), n * cw * k * ch * k + b * ch * cw * k + a * cw, cw * k); else slate.put(i, j, 0, 0)
    }
    slate.hand()
  }

  /** Once the photos are there. */
  again() { if (this.scene === 'faces' || !this.g) return; this.kept.clear(); this.goal = this.make(); this.settle() }
  /** Shows the picture that's wanted. */
  private settle() { this.old = null; this.paint(this.goal) }

  mode(night: boolean) { if (night === this.night) return; this.night = night; this.kept.clear(); if (this.g) { this.paintColor(); this.goal = this.make(); this.settle() } }
  /** Changes into another picture. `up`: the change runs from the foot to the top, which suits scrolling down. */
  show(scene: Scene, up: boolean) {
    if (scene === this.scene) return
    this.scene = scene
    // The pointer may not have moved while the page scrolled on to a photo.
    if (!this.fits(this.spot.toX, this.spot.toY)) this.spot.want = this.spot.on = 0
    if (!this.g) return
    const from = this.old ? this.still(this.mid) : this.now
    this.goal = this.make(); this.up = up
    if (calm()) { this.settle(); return }
    this.old = from; this.began = performance.now(); this.wake()
  }
  /** A picture of its own, as it is now. */
  private still({ outline, digits: { ink, rgb, size } }: Required<Picture>): Picture { const own = new Outline(this.g!); own.between(outline, outline, () => 0); return { outline: own, digits: { ink: ink.slice(), rgb: rgb.slice(), size: size.slice() } } }
  /** Somewhere between two pictures. The outline of one turns into the outline of the other, and the digits run while they change. */
  private change(t: number, time: number) {
    const { mid, old, goal, inner: { cols, rows, ch }, up } = this, { y } = spotOf(this.g!), high = this.g!.rows, big = this.g!.cw, k = part(t, up), out = mid.digits, a = old!.digits, b = goal.digits, how = new Float32Array(rows), beat = Math.floor(time / 45)
    mid.outline.between(old!.outline, goal.outline, k)
    for (let j = 0, q = 0; j < rows; j++) {
      const s = (how[j] = k((y + ((j + 0.5) * ch) / big) / high))
      for (let i = 0; i < cols; i++, q++) {
        const wa = (a ? a.ink[q] + 1e-4 : 0) * (1 - s), wb = (b ? b.ink[q] + 1e-4 : 0) * s, from: Cells = !a || (b && s >= 0.5) ? b ?? out : a
        out.ink[q] = (a ? a.ink[q] : 0) * (1 - s) + (b ? b.ink[q] : 0) * s; out.size[q] = from.size[q]
        if (wa + wb > 0) for (let m = q * 3; m < q * 3 + 3; m++) out.rgb[m] = ((a ? a.rgb[m] * wa : 0) + (b ? b.rgb[m] * wb : 0)) / (wa + wb)
      }
    }
    this.paint(mid, { stir: q => { const s = how[(q / cols) | 0]; return (luck(q * 5 + beat * 131) - 0.5) * 26 * s * (1 - s) } })
  }

  /** There's only a photo behind the square itself, and the lens stays where all of it fits. */
  private fits(x: number, y: number) { return !photoOf[this.scene] || Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) <= 0.29 }
  /** Where someone points. Nothing: they left. */
  point(e?: { clientX: number; clientY: number }) {
    const s = this.spot, r = this.box.getBoundingClientRect(), x = e ? (e.clientX - r.left - this.at.left) / this.at.width : 0, y = e ? (e.clientY - r.top - this.at.top) / this.at.height : 0
    if (!e || !this.fits(x, y)) s.want = 0
    else { if (s.on < 0.02) { s.x = x; s.y = y } s.toX = x; s.toY = y; s.want = 1 }
    this.wake()
  }
  /** The slow change only runs while the picture is in view and nobody stopped it. */
  move(when: { seen?: boolean; still?: boolean }) { Object.assign(this.when, when); this.moving = this.when.seen && !this.when.still && !calm(); this.rest = BEAT; this.lag = 0; if (this.moving) this.wake() }
  stop() { cancelAnimationFrame(this.frame); this.frame = 0 }
  private wake() { if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick) } }

  private tick = (time: number) => {
    this.frame = 0
    if (!this.g) return
    const s = this.spot, dt = Math.min(64, Math.max(1, time - this.last)), toward = (ms: number) => (calm() ? 1 : 1 - Math.exp(-dt / ms)); this.last = time
    let more = this.moving, due = false
    if (more) { clock += clamp(time - ticked, 0, 100) / 1000; ticked = time; if (time - this.beat > this.rest) { this.beat = time; due = true } }
    if (this.mesh < 1 && !this.alone) { // The colors run into each other as the second face arrives.
      more = true
      if (time - this.drawn > 28) { this.drawn = time; this.paintColor(); due = true }
    }
    const before = s.on
    s.on += (s.want - s.on) * toward(90); s.x += (s.toX - s.x) * toward(45); s.y += (s.toY - s.y) * toward(45)
    if (Math.abs(s.want - s.on) < 0.004) s.on = s.want
    if (s.on || before) {
      const { style } = this.box
      if (photoOf[this.scene]) { style.setProperty('--x', `${(s.x * 100).toFixed(2)}%`); style.setProperty('--y', `${(s.y * 100).toFixed(2)}%`); style.setProperty('--r', (this.old ? 0 : s.on).toFixed(3)) } else { style.setProperty('--r', '0'); due = true }
      if (s.on !== s.want || Math.abs(s.toX - s.x) + Math.abs(s.toY - s.y) > 0.001) more = true
    }
    if (this.old) {
      const t = (time - this.began) / CHANGE
      if (t >= 1) this.settle()
      else {
        more = true
        if (this.cost < SLOW || time - this.drawn > 28) { const start = performance.now(); this.drawn = time; this.change(t, time); this.cost += (performance.now() - start - this.cost) * 0.2 }
      }
    } else if (due) this.paint(this.now)
    if (this.moving) {
      this.lag += (dt - this.lag) * 0.01
      if (this.lag > LATE) { this.rest *= 2; this.lag = 0; if (this.rest > BEAT * 8) this.moving = false }
    }
    if (more) this.wake()
  }
}
