import { clamp, step, TALL } from '../../../art/numbers'
import { calm } from '../../../lib/motion'
import { between, fresh, load, luck, mix, NUM, Photo, Scene, type Box } from '../scene'
import { inDigits, patch, tenDigits } from '../signs'
import { asked, COLS, CUTOFF, digitsAsked, digitsOf, file, HIGH, LONG, ON_FILE, own, ranked, scores, shots, WIDE } from './data'
import { DOTS, map, walk, type Walk } from './walk'

/** The picture beside the text of “How face search works”: a photo and everyone on file, all of them as lists, everyone around the photo by likeness, a map of thousands, and the few that are left. */
export interface Words { photo: string; file: string; numbers: string; looked: (n: number, all: number) => string; cutoff: string; num: (n: number, digits?: number) => string }
const WALL = 8, ROWS = ON_FILE / WALL, ACROSS = 24, LINES = Math.ceil(LONG / ACROSS), SHOWN = 5
const WALK = 3600 // Milliseconds for the whole walk over the map.

/** How far from the middle a score is, with room for the photo itself. */
const reach = (s: number) => clamp(1 - 0.72 * clamp(s))
/** Around the photo everyone stands exactly as far away as their score says. The direction is free, so each takes the one with the most room, the closest first. Straight down is left to the numbers on the rings. */
const around = scores.map((s, who) => {
  const at: [number, number][] = [], put: [number, number][] = []
  for (const i of ranked[who]) {
    const r = reach(s[i]); let best = -1, turn = 0
    for (let k = 0; k < 144; k++) { const a = -0.9 + (k / 144) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; if (y > 0 && Math.abs(x) < 0.1) continue; let room = 9; for (const [p, q] of put) room = Math.min(room, (p - x) ** 2 + (q - y) ** 2); if (room > best + 1e-6) { best = room; turn = a } }
    put.push((at[i] = [Math.cos(turn) * r, Math.sin(turn) * r]))
  }
  return at
})

export class Stage extends Scene {
  private ready = false; private sheet = load(file); private six = load(asked); private photos: Photo[] = []; private small: HTMLCanvasElement[] = []
  private faces: HTMLCanvasElement[] = []; private lists: HTMLCanvasElement[] = []; private glyphs: HTMLCanvasElement | null = null; private field: HTMLCanvasElement | null = null
  private who = 5; private before = 5; private change = 1 // Who is looked for, who it was before that, and how far the change is.
  private spots = around[5].map(p => [...p]); private known = 1; private wantKnown = 1 // 1 while that person is on file.
  private rows = new Map<number, { y: number; on: number }>()
  private from = [0.42, 0.36]; private side = [1, -1]; private way: Walk | null = null; private gone = 0; private dots = Array.from({ length: ON_FILE }, (_, i) => Math.floor(luck(i, 9) * DOTS))
  constructor(canvas: HTMLCanvasElement, private words: Words, private onWalk: (looked: number) => void) {
    super(canvas)
    Promise.all([this.sheet.decode(), this.six.decode()]).then(() => {
      const n = this.sheet.naturalWidth / COLS
      this.small = Array.from({ length: ON_FILE }, (_, i) => { const c = fresh(n, n), x = c.getContext('2d')!; x.beginPath(); x.roundRect(0, 0, n, n, n * 0.13); x.clip(); x.drawImage(this.sheet, (i % COLS) * n, Math.floor(i / COLS) * n, n, n, 0, 0, n, n); return c })
      this.photos = shots.map((s, i) => { const c = fresh(WIDE, HIGH); c.getContext('2d')!.drawImage(this.six, (i % 3) * WIDE, Math.floor(i / 3) * HIGH, WIDE, HIGH, 0, 0, WIDE, HIGH); return new Photo(c, s) })
      this.ready = true; this.remake(); this.wake()
    }, () => {})
  }
  say(words: Words) { this.words = words; this.wake() }
  /** Looks for someone else. */
  ask(who: number) { if (who === this.who) return; this.before = this.who; this.who = who; this.change = 0; if (this.goal === 4) this.look(); this.wake() }
  /** Whether the person who's looked for is on file. */
  enrolled(yes: boolean) { this.wantKnown = +yes; this.wake() }
  /** Starts the walk over the map again, from anywhere. */
  look(x?: number, y?: number, at = 0) {
    if (x === undefined || y === undefined) { const a = Math.random() * 6.283, d = 0.35 + 0.5 * Math.random(); x = Math.cos(a) * d; y = Math.sin(a) * d }
    this.from = [x, y]; this.way = walk(x, y); this.side = this.corner(x, y, this.way); this.gone = calm() ? 1 : at; this.onWalk(this.way.seen.length); this.wake()
  }
  /** On which side of the place the photo hides the least of the walk. */
  private corner(x: number, y: number, { seen, path }: Walk) {
    const { X, Y } = map(), inside = (i: number, [a, b]: number[]) => { const p = (X[i] - x) * a, q = (Y[i] - y) * b; return p > 0 && p < 0.24 && q > 0 && q < 0.24 }
    return [[1, -1], [-1, -1], [1, 1], [-1, 1]].map(c => ({ c, hides: seen.filter(i => inside(i, c)).length + 3 * path.filter(h => inside(h.i, c)).length })).sort((a, b) => a.hides - b.hides)[0].c
  }
  override get draggable() { return this.goal === 4 }
  override drag(e: PointerEvent) { const { cx, cy, R } = this.plan(); let x = (e.offsetX - cx) / R, y = (e.offsetY - cy) / R; const d = Math.hypot(x, y); if (d > 0.97) { x *= 0.97 / d; y *= 0.97 / d } this.look(x, y, e.type === 'pointermove' ? 1 : 0) }

  private plan() {
    const { w: W, h: H } = this, gap = clamp(W * 0.07, 26, 120), foot = this.rem * 2.2, high = H - foot, tile = Math.min((W * 0.64 - gap) / (WALL * 1.09), high / (ROWS * 1.09)), wall = tile * 1.09, wide = wall * WALL, w = Math.min(W - wide - gap - 8, high * 0.5, 420), left = (W - w - gap - wide) / 2
    const cy = high / 2, cx = W / 2, taken: Box = { x: left, y: cy - (w * HIGH) / WIDE / 2, w, h: (w * HIGH) / WIDE }
    const cell = Math.min(w / ACROSS, (high * 0.6) / (LINES * TALL)), tall = cell * TALL, block = tall * LINES, face = Math.min(w * 0.5, high * 0.26), top = cy - (face + face * 0.12 + block) / 2
    const R = Math.min(W, H) * 0.475, me = R * 0.27, row = Math.min(high / (SHOWN + 0.6), w * 0.42), x0 = left + w + gap
    return { cx, cy: H / 2, mid: cy, w, wall, tile, taken, right: x0, wide, face: { x: left + (w - face) / 2, y: top, w: face, h: face } as Box, cell, tall, list: { x: left + (w - cell * ACROSS) / 2, y: top + face * 1.12 }, R, me, row, bars: { x: x0 + row * 1.0, w: W - left - x0 - row * 1.0 - this.rem * 4.2 }, foot: high + foot * 0.5 }
  }
  private home = (i: number, p: ReturnType<Stage['plan']>): [number, number] => [p.right + ((i % WALL) + 0.5) * p.wall, p.mid + (Math.floor(i / WALL) - (ROWS - 1) / 2) * p.wall]

  protected make() {
    if (!this.ready) return
    const { scale, night } = this, p = this.plan()
    this.faces = this.photos.map(f => inDigits(f, p.face.w, scale, night))
    this.glyphs = tenDigits('orange', Math.ceil(p.cell * scale), Math.ceil(p.tall * scale), night)
    // Everyone on file as the first twenty of their numbers.
    const cw = Math.max(5, Math.round((p.tile * scale) / 5)), ch = Math.round((p.tile * scale) / 4), ten = tenDigits('blue', cw, ch, night)
    this.lists = Array.from({ length: ON_FILE }, (_, i) => { const c = fresh(cw * 5, ch * 4), x = c.getContext('2d')!, d = digitsOf(i); for (let k = 0; k < 20; k++) x.drawImage(ten, d[k] * cw, 0, cw, ch, (k % 5) * cw, Math.floor(k / 5) * ch, cw, ch); return c })
    this.field = patch(p.R, scale, night, (x, y) => { const r = Math.hypot(x, y); return r > 0.985 || r < 0.17 ? 0 : clamp(0.78 * (1 - r) ** 1.15 + 0.05) }, (x, y) => clamp(Math.hypot(x, y) * 1.1))
  }

  protected override settle() { this.change = 1; this.spots = around[this.who].map(p => [...p]); this.known = this.wantKnown; this.gone = 1; if (this.goal === 4 && !this.way) this.look(0.42, 0.36); this.order(1e4) }
  protected override advance(dt: number) {
    let more = false
    if (this.change < 1) { this.change = Math.min(1, this.change + dt / 420); more = true }
    const k = 1 - Math.exp(-dt / 190)
    around[this.who].forEach(([x, y], i) => { const s = this.spots[i], dx = x - s[0], dy = y - s[1]; if (Math.abs(dx) + Math.abs(dy) > 1e-3) { s[0] += dx * k; s[1] += dy * k; more = true } })
    if (this.known !== this.wantKnown) { this.known = clamp(this.known + Math.sign(this.wantKnown - this.known) * (dt / 420)); more = true }
    more = this.order(dt) || more
    if (this.at < 3.3 && this.goal < 4) this.way = null
    if (this.goal === 4) { if (!this.way) { this.look(0.42, 0.36); more = true } if (this.at > 3.9 && this.gone < 1) { this.gone = Math.min(1, this.gone + dt / WALK); more = true } }
    return more
  }
  /** Moves the few that are left to their lines. */
  private order(dt: number) {
    const list = ranked[this.who].filter(i => this.wantKnown || i !== own[this.who]).slice(0, SHOWN), k = 1 - Math.exp(-dt / 150); let more = false
    list.forEach((i, y) => { const r = this.rows.get(i); if (!r) { this.rows.set(i, { y, on: this.goal < 4.5 ? 1 : 0 }); more = true } })
    for (const [i, r] of this.rows) { const y = list.indexOf(i), on = y < 0 ? 0 : 1, to = y < 0 ? r.y : y; if (Math.abs(to - r.y) + Math.abs(on - r.on) > 4e-3) { r.y += (to - r.y) * k; r.on += (on - r.on) * k; more = true } else { r.y = to; r.on = on; if (!on) this.rows.delete(i) } }
    return more
  }

  protected paint() {
    if (!this.ready) return
    const { x, words, scale, colors: { ink, paper, edge, yes, no } } = this, P = this.story, p = this.plan(), { cx, cy, R } = p, rem = this.rem, s = scores[this.who], best = ranked[this.who]
    const listed = step(1.15, 1.75, P), out = step(2.2, 2.85, P), dots = step(3.1, 3.7, P), end = step(4.15, 4.75, P)

    /* Around the photo: the field, and rings that say how far away a score is. */
    const near = step(2.45, 2.95, P) * (1 - step(3.05, 3.4, P))
    if (near && this.field) {
      x.globalAlpha = near; x.drawImage(this.field, cx - R, cy - R, R * 2, R * 2)
      x.strokeStyle = edge; x.lineWidth = 1; for (const v of [0.75, 0.5, 0.25]) { x.beginPath(); x.arc(cx, cy, R * reach(v), 0, 7); x.stroke() }
      x.globalAlpha = 1
    }

    /* The map, and the walk to the closest dot. */
    const flat = step(3.25, 3.85, P) * (1 - step(4.05, 4.4, P))
    if (flat) {
      const { X, Y } = map(), dot = Math.max(1.1, R * 0.0042), way = this.way, [qx, qy] = this.from, at = (i: number): [number, number] => [cx + X[i] * R, cy + Y[i] * R]
      x.fillStyle = edge; x.globalAlpha = flat; x.beginPath(); for (let i = 0; i < DOTS; i++) { const [a, b] = at(i); x.moveTo(a + dot, b); x.arc(a, b, dot, 0, 7) } x.fill()
      if (way) {
        const looked = Math.round(way.seen.length * step(0, 1, this.gone) ** 0.9), size = clamp(R * 0.05, 10, 26)
        x.strokeStyle = yes; x.lineWidth = Math.max(2, R * 0.008); x.lineJoin = 'round'; x.lineCap = 'round'; x.globalAlpha = flat * 0.9; x.beginPath(); way.path.filter(h => h.by <= looked).forEach((h, n) => { const [a, b] = at(h.i); if (n) x.lineTo(a, b); else x.moveTo(a, b) }); x.stroke()
        x.font = `700 ${size}px ${NUM}`; x.textAlign = 'center'; x.textBaseline = 'middle'
        way.seen.slice(0, looked).forEach(i => { const [a, b] = at(i); x.globalAlpha = flat; x.fillStyle = paper; x.beginPath(); x.arc(a, b, dot * 3.4, 0, 7); x.fill(); x.fillStyle = yes; x.beginPath(); x.arc(a, b, dot * 2.2, 0, 7); x.fill() })
        const [bx, by] = at(way.best), found = this.gone === 1
        if (found) { x.globalAlpha = flat; x.strokeStyle = paper; x.lineWidth = 6; x.beginPath(); x.arc(bx, by, dot * 6, 0, 7); x.stroke(); x.strokeStyle = yes; x.lineWidth = 3; x.stroke() }
        const a = cx + qx * R, b = cy + qy * R, r = size * 0.42; x.globalAlpha = flat; for (const [c, wide] of [[paper, 7], [no, 3.2]] as const) { x.strokeStyle = c; x.lineWidth = wide; x.beginPath(); x.moveTo(a - r, b - r); x.lineTo(a + r, b + r); x.moveTo(a + r, b - r); x.lineTo(a - r, b + r); x.stroke() }
        x.globalAlpha = 1; this.tag(words.looked(looked, DOTS), cx, cy + R * 0.9, { size: 1.1, alpha: flat })
      }
      x.globalAlpha = 1
    }

    /* The few that are left, each on a line as long as their score. */
    if (end) {
      const { bars, row, mid } = p, line = bars.x + bars.w * CUTOFF, top = mid - (row * SHOWN) / 2
      for (const [i, r] of this.rows) {
        const y = top + (r.y + 0.5) * row, over = s[i] >= CUTOFF, high = row * 0.3, wide = bars.w * clamp(s[i]) * step(0, 1, clamp(end * 1.4 - r.y * 0.08)), alpha = end * r.on * (i === own[this.who] ? this.known : 1)
        x.globalAlpha = alpha * (over ? 1 : 0.32); x.fillStyle = !over ? ink : i === own[this.who] ? yes : no; x.beginPath(); x.roundRect(bars.x, y - high / 2, wide, high, high * 0.28); x.fill()
        this.text(words.num(s[i], 2), bars.x + bars.w + rem * 3.6, y + 1, { align: 'right', size: 1.25, weight: 600, font: NUM, color: ink, alpha })
      }
      x.globalAlpha = end; x.strokeStyle = ink; x.lineWidth = 2; x.setLineDash([2, 6]); x.lineCap = 'round'; x.beginPath(); x.moveTo(line, top); x.lineTo(line, top + row * SHOWN); x.stroke(); x.setLineDash([]); x.globalAlpha = 1
      this.text(`${words.cutoff} ${words.num(CUTOFF, 2)}`, line, top + row * SHOWN + rem * 1.1, { size: 1.05, weight: 600, color: ink, alpha: end })
    }

    /* Everyone on file: on the wall, as their numbers, around the photo, as dots, and the last few at their lines. */
    const order = [...Array(ON_FILE).keys()].sort((a, b) => s[a] - s[b])
    for (const i of order) {
      const [hx, hy] = this.home(i, p), late = luck(i, 3) * 0.3, digits = step(0.15 + late, 0.6 + late, P) * (1 - step(2.25 + late, 2.6 + late, P)), row = this.rows.get(i), absent = i === own[this.who] ? this.known : 1
      const px = cx + this.spots[i][0] * R, py = cy + this.spots[i][1] * R, big = p.tile * (P > 2 ? mix(1, clamp((R * 0.115) / p.tile, 0.4, 1.4) * (i === best[0] ? 1.35 : 1), out) : 1)
      let a = mix(hx, px, out), b = mix(hy, py, out), size = big, alpha = listed ? mix(1, 0.4, listed * (1 - out)) : 1
      if (dots) { const { X, Y } = map(), d = this.dots[i]; a = mix(a, cx + X[d] * R, dots); b = mix(b, cy + Y[d] * R, dots); size = mix(size, R * 0.012, dots); alpha *= 1 - step(0.75, 1, dots) }
      if (end) { if (!row) continue; const { X, Y } = map(), d = this.dots[i], y = p.mid - (p.row * SHOWN) / 2 + (row.y + 0.5) * p.row; a = mix(cx + X[d] * R, p.right + p.row * 0.42, end); b = mix(cy + Y[d] * R, y, end); size = mix(R * 0.012, p.row * 0.8, end); alpha = step(0.05, 0.3, end) * row.on * absent }
      if (alpha <= 0.01) continue
      if (digits < 1) { x.globalAlpha = alpha * (1 - digits); x.drawImage(this.small[i], a - size / 2, b - size / 2, size, size) }
      if (digits) { x.globalAlpha = alpha * digits; x.drawImage(this.lists[i], a - size * 0.46, b - size * 0.46, size * 0.92, size * 0.92) }
      if (near && i === best[0]) { x.globalAlpha = near * this.change; x.strokeStyle = paper; x.lineWidth = 7; x.beginPath(); x.roundRect(a - size / 2, b - size / 2, size, size, size * 0.14); x.stroke(); x.strokeStyle = yes; x.lineWidth = 3.5; x.stroke() }
      x.globalAlpha = 1
    }
    if (near) {
      for (const v of [0.75, 0.5, 0.25]) this.tag(words.num(v, 2), cx, cy + R * reach(v), { size: 0.9, color: this.colors.quiet, alpha: near })
      best.slice(0, 2).forEach((i, n) => { const size = p.tile * clamp((R * 0.115) / p.tile, 0.4, 1.4) * (n ? 1 : 1.35); this.tag(words.num(s[i], 2), cx + this.spots[i][0] * R, cy + this.spots[i][1] * R + size / 2 + rem * 0.85, { size: 1.1, ground: n ? paper : yes, color: n ? ink : paper, alpha: near * this.change }) })
    }

    /* The photo that's looked for. */
    const straight = step(1.05, 1.5, P), sweep = step(1.42, 1.72, P), meet: Box = { x: cx - p.me / 2, y: cy - p.me / 2, w: p.me, h: p.me }, tiny = R * 0.17, aside = (k: 0 | 1) => (k ? cy : cx) + this.from[k] * R + (this.side[k] > 0 ? R * 0.05 : -tiny - R * 0.05), pin: Box = { x: aside(0), y: aside(1), w: tiny, h: tiny }
    const f = end ? between(pin, p.taken, end) : dots ? between(meet, pin, dots) : out ? between(p.face, meet, out) : between(p.taken, p.face, straight), up = 1 - end, turn = Math.min(straight, up), round = mix(rem * 0.6, f.w * 0.13, Math.min(1, out + dots) * up), asDigit = sweep && out < 1
    const show = (who: number, alpha: number) => {
      if (alpha <= 0) return
      x.globalAlpha = alpha
      if (dots && end < 1) { x.fillStyle = paper; x.beginPath(); x.roundRect(f.x - 3, f.y - 3, f.w + 6, f.h + 6, round + 3); x.fill() }
      if (!asDigit || sweep < 1 || out) this.photos[who].draw(x, f, turn, round)
      if (asDigit) { const cut = f.h * sweep; x.globalAlpha = alpha * (1 - out); x.save(); x.beginPath(); x.rect(f.x - 1, f.y - 1, f.w + 2, cut + 1); x.clip(); x.fillStyle = paper; x.fillRect(f.x - 1, f.y - 1, f.w + 2, f.h + 2); x.drawImage(this.faces[who], f.x, f.y, f.w, f.h); x.restore(); if (sweep < 1) { x.fillStyle = no; x.fillRect(f.x, f.y + cut - 1, f.w, 2) } }
      x.globalAlpha = 1
    }
    show(this.before, this.change < 1 ? 1 : 0); show(this.who, this.change)
    if (near) { x.globalAlpha = near; x.strokeStyle = no; x.lineWidth = 3.5; x.beginPath(); x.roundRect(f.x, f.y, f.w, f.h, round); x.stroke(); x.globalAlpha = 1 }

    /* Its numbers come out of the face, and go to the middle when the comparing starts. */
    if (P > 1.4 && P < 2.6 && this.glyphs) {
      const d = digitsAsked(this.who), beat = Math.floor(performance.now() / 55), cw = Math.ceil(p.cell * scale), ch = Math.ceil(p.tall * scale)
      for (let m = 0; m < LONG; m++) {
        const line = Math.floor(m / ACROSS), after = (line / LINES) * 0.25 + luck(m, 2) * 0.08, come = step(1.45 + after, 1.66 + after, P), go = step(2.02 + luck(m, 3) * 0.2, 2.4 + luck(m, 3) * 0.15, P)
        if (!come || go === 1) continue
        const a = mix(mix(p.face.x + luck(m) * p.face.w, p.list.x + (m % ACROSS) * p.cell, come), cx, go), b = mix(mix(p.face.y + luck(m, 1) * p.face.h, p.list.y + line * p.tall, come), cy, go), size = 1 - 0.6 * go, digit = come < 1 && !calm() ? Math.floor(luck(m, 5 + (beat % 97)) * 10) : d[m]
        x.globalAlpha = Math.min(1, come * 2) * (1 - step(0.6, 1, go)); x.drawImage(this.glyphs, digit * cw, 0, cw, ch, a, b, p.cell * size, p.tall * size)
      }
      x.globalAlpha = 1
    }

    /* What stands where. */
    const first = 1 - step(1.05, 1.25, P), last = step(4.75, 5, P), under = p.wall * ROWS / 2 + rem * 1.1
    this.text(words.photo, p.taken.x + p.w / 2, p.taken.y + p.taken.h + rem * 1.4, { alpha: Math.max(first, last), size: 1.05 })
    this.text(words.numbers, p.taken.x + p.w / 2, p.list.y + p.tall * LINES + rem * 1.1, { alpha: step(1.88, 2, P) * (1 - step(2.02, 2.15, P)), size: 1.05 })
    this.text(words.file, p.right + p.wide / 2, p.mid + under, { alpha: 1 - step(2.02, 2.2, P), size: 1.05 })
  }
}
