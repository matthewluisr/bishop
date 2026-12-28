import { clamp, step, TALL } from '../../art/numbers'
import { calm } from '../../lib/motion'
import { ALL, asDigits, ball, degrees, everyone, facing, LONG, personOf, places, score, shots, which } from './data'
import { between, FONT, load, luck, mix, NUM, Photo, Scene } from './scene'
import { inDigits, patch, tenDigits } from './signs'
import { homes, lead, MARGIN, trained, unit, type V3 } from './training'

/** The picture beside the text of “How face matching works”: two photos turn into digits, the digits into an arrow each, and the arrows into places on a ball. */
const TRAINING = 5200 // Milliseconds for the whole training.
const FROM = (-135 * Math.PI) / 180 // Where the first arrow points: up and to the left.

export interface Words { idPhoto: string; otherDay: string; score: string; size: string; numbers: string; num: (n: number, digits?: number) => string }
export type Second = 'again' | 'other' | 'free'

/** Dots spread evenly over a ball. */
const DOTS: V3[] = Array.from({ length: 760 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 760, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5)); return [Math.cos(a) * r, y, Math.sin(a) * r] })

export class Stage extends Scene {
  private first = new Photo(load(shots.first.url), shots.first); private again = new Photo(load(shots.again.url), shots.again); private other = new Photo(load(shots.other.url), shots.other)
  private ready = false; private sheet = load(everyone); private small: HTMLCanvasElement[] = []
  private faces: (HTMLCanvasElement | null)[] = [null, null]; private glyphs: HTMLCanvasElement[] = []; private disc: HTMLCanvasElement | null = null
  private digits = [asDigits(which.first), asDigits(which.again)]
  private angle = degrees(score(which.first, which.again)); private wantAngle = this.angle; private second: Second = 'again'; private swap = 0
  private yaw = facing.yaw; private pitch = facing.pitch; private spin = 0
  private margin = true; private wantMargin = true; private trainedFor = 0; private hold = 0; private cap = Math.PI / 4 - MARGIN / 2
  /** `onAngle` hears when someone turns the second arrow in the picture itself. */
  constructor(canvas: HTMLCanvasElement, private words: Words, private onAngle: (degrees: number) => void) {
    super(canvas)
    Promise.all([this.first, this.again, this.other].map(p => (p.image as HTMLImageElement).decode()).concat(this.sheet.decode())).then(() => { this.ready = true; this.cutOut(); this.remake(); this.wake() }, () => {})
  }
  say(words: Words) { this.words = words; this.wake() }
  /** Who the second arrow belongs to, or where someone put it. */
  turn(second: Second, angle: number) { this.second = second; this.wantAngle = angle; if (calm() || second === 'free') this.angle = angle; this.wake() }
  /** Trains again from the start, with ArcFace's margin or without. */
  train(margin: boolean) { this.wantMargin = margin; if (calm()) { this.margin = margin; this.trainedFor = 1; this.cap = this.capFor(margin) } else this.hold = -1; this.wake() }
  /** Someone drags in the picture: the second arrow follows, or the ball turns. */
  override drag(e: { offsetX: number; offsetY: number; movementX: number; movementY: number }) {
    if (this.goal === 3) { const { cx, up } = this.plan(); let a = Math.atan2(e.offsetY - up, e.offsetX - cx) - FROM; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); this.onAngle(Math.round((a * 180) / Math.PI)) }
    else if (this.goal >= 4) { this.yaw += (e.movementX / this.plan().ball) * 1.1; this.pitch = clamp(this.pitch - (e.movementY / this.plan().ball) * 1.1, -1.2, 1.2); this.wake() }
  }
  override get draggable() { return this.goal >= 3 }

  /** Where everything stands. */
  private plan() {
    const { w: W } = this, H = this.h, gap = clamp(W * 0.075, 30, 110), w = Math.min((W - gap) / 2 - 8, H * 0.52, 520), cx = W / 2, cy = H / 2, high = w / 0.827
    const col = (n: number) => cx + (n ? gap / 2 : -gap / 2 - w), small = w * 0.56, cell = w / 32, tall = cell * TALL, all = small + w * 0.08 + tall * 16, top = cy - all / 2, R = Math.min(W, H) * 0.335, tip = clamp(R * 0.36, 60, 124)
    return {
      cx, cy, w, cell, tall, R, tip, up: cy + R * 0.2, ball: Math.min(W, H) * 0.41,
      taken: [0, 1].map(n => ({ x: col(n), y: cy - high / 2, w, h: high })), straight: [0, 1].map(n => ({ x: col(n), y: cy - w / 2, w, h: w })),
      read: [0, 1].map(n => ({ x: col(n) + (w - small) / 2, y: top, w: small, h: small })), list: [0, 1].map(n => ({ x: col(n), y: top + small + w * 0.08 })),
    }
  }

  /** What's drawn once for a size and a mode: the faces in digits, the ten digits in each color, and the field behind the arrows. */
  protected make() {
    const { scale, night } = this, p = this.plan()
    if (this.ready) this.faces = [this.first, this.again].map(f => inDigits(f, p.w, scale, night))
    this.glyphs = (['blue', 'orange'] as const).map(c => tenDigits(c, Math.ceil(p.cell * scale), Math.ceil(p.tall * scale), night))
    // The field is as strong as the score: heavy where the first arrow points, and gone at a right angle.
    const off = (x: number, y: number) => { const a = Math.atan2(y, x) - FROM; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) }
    this.disc = patch(p.R, scale, night, (x, y) => { const r = Math.hypot(x, y), cos = Math.cos(off(x, y)); return r > 0.985 || r < 0.12 || cos <= 0.02 ? 0 : clamp(0.1 + 0.8 * cos ** 1.3) }, (x, y) => clamp(off(x, y) / (Math.PI / 2)))
  }
  private cutOut() { const n = this.sheet.naturalWidth / 6; this.small = Array.from({ length: ALL }, (_, i) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d')!; x.beginPath(); x.roundRect(0, 0, n, n, n * 0.13); x.clip(); x.drawImage(this.sheet, (i % 6) * n, Math.floor(i / 6) * n, n, n, 0, 0, n, n); return c }) }

  private capFor = (margin: boolean) => Math.PI / 4 - (margin ? MARGIN / 2 : 0)
  protected override settle() { this.angle = this.wantAngle; this.swap = +(this.second === 'other'); this.trainedFor = 1; this.margin = this.wantMargin; this.cap = this.capFor(this.margin) }
  protected override advance(dt: number) {
    let more = false
    const turn = this.wantAngle - this.angle
    if (Math.abs(turn) > 0.05) { this.angle += turn * (1 - Math.exp(-dt / 130)); more = true } else this.angle = this.wantAngle
    const s = +(this.second === 'other') - this.swap
    if (s) { this.swap = clamp(this.swap + Math.sign(s) * (dt / 320)); more = true }
    if (this.at < 4.05 && this.goal < 5) { this.trainedFor = 0; this.hold = 0 }
    if (this.at > 4.98) {
      if (this.hold < 0) { // Back to where it started, before it goes the other way.
        this.trainedFor = Math.max(0, this.trainedFor - dt / 650); more = true
        if (!this.trainedFor) { this.margin = this.wantMargin; this.hold = 0 }
      } else if (this.hold < 500) { this.hold += dt; more = true } else if (this.trainedFor < 1) { this.trainedFor = Math.min(1, this.trainedFor + dt / TRAINING); more = true }
    }
    const c = this.capFor(this.wantMargin) - this.cap
    if (Math.abs(c) > 1e-3) { this.cap += c * (1 - Math.exp(-dt / 180)); more = true }
    if (this.goal >= 4 && !this.still) { this.spin += dt / 1000; more = true }
    return more
  }

  /** Turns a place on the ball toward whoever looks at it. */
  private view([a, b, c]: V3): V3 { const y = this.yaw + 0.5 * Math.sin(this.spin * 0.22), p = this.pitch, x1 = a * Math.cos(y) + c * Math.sin(y), z1 = -a * Math.sin(y) + c * Math.cos(y); return [x1, b * Math.cos(p) - z1 * Math.sin(p), b * Math.sin(p) + z1 * Math.cos(p)] }

  protected paint() {
    const { x, colors: { ink, paper, edge, yes, no }, words, scale } = this
    if (!this.ready) return
    const P = this.story, p = this.plan(), { cx, cy, up, R, tip } = p, rem = this.rem, hues = [yes, no]
    const angle = (this.angle * Math.PI) / 180, heads = [FROM, FROM + angle], out = R + tip * 0.64, tips = heads.map(a => ({ x: cx + Math.cos(a) * out - tip / 2, y: up + Math.sin(a) * out - tip / 2, w: tip, h: tip }))

    /* The ball, behind everything that's on it. */
    const k4 = step(3.15, 3.95, P)
    if (k4) for (const back of [true, false]) for (const d of DOTS) { const [a, b, c] = this.view(d); if (c < 0 !== back) continue; x.globalAlpha = k4 * (back ? 0.2 : 0.3 + 0.45 * c); x.fillStyle = edge; const r = (back ? 1 : 1.1 + c * 1.1) * (p.ball / 300); x.beginPath(); x.arc(cx + a * p.ball, cy + b * p.ball, r, 0, 7); x.fill() }
    x.globalAlpha = 1

    /* The field and the two arrows. */
    const k3 = step(2.3, 2.95, P) * (1 - step(3.02, 3.5, P))
    if (k3 && this.disc) {
      x.globalAlpha = k3; x.drawImage(this.disc, cx - R, up - R, R * 2, R * 2); x.globalAlpha = 1
      const long = R * step(2.35, 2.95, P)
      heads.forEach((a, i) => { const c = Math.cos(a), s = Math.sin(a), h = R * 0.055, to = Math.max(0, long - 3); x.globalAlpha = k3; for (const [color, wide] of [[paper, 9], [hues[i], 3.5]] as const) { x.strokeStyle = color; x.lineWidth = wide * (R / 280); x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(cx, up); x.lineTo(cx + c * to, up + s * to); for (const t of [2.6, -2.6]) { x.moveTo(cx + c * to, up + s * to); x.lineTo(cx + c * to + Math.cos(a + t) * h, up + s * to + Math.sin(a + t) * h) } x.stroke() } })
      const r = R * 0.3, mid = FROM + angle / 2, show = k3 * step(2.75, 3, P)
      x.globalAlpha = show; for (const [color, wide] of [[paper, 7], [ink, 2.2]] as const) { x.strokeStyle = color; x.lineWidth = wide; x.beginPath(); x.arc(cx, up, r, FROM, FROM + angle); x.stroke() }
      x.fillStyle = paper; x.beginPath(); x.arc(cx, up, 7, 0, 7); x.fill(); x.fillStyle = ink; x.beginPath(); x.arc(cx, up, 4.5, 0, 7); x.fill()
      const lx = cx + Math.cos(mid) * r * 1.62, ly = up + Math.sin(mid) * r * 1.62, tag = `${words.num(Math.round(this.angle))}°`; x.font = `600 ${1.1 * rem}px ${FONT}`; const wide = x.measureText(tag).width / 2 + 0.55 * rem
      x.fillStyle = paper; x.beginPath(); x.roundRect(lx - wide, ly - rem * 0.95, wide * 2, rem * 1.9, rem); x.fill(); this.text(tag, lx + 1, ly + 1, { size: 1.1, weight: 600, color: ink, alpha: show })
      const sx = cx, sy = up + R * 0.58; this.text(words.num(Math.cos(angle), 2) /* Below the arrows, where nothing else ever comes. */, sx, sy, { size: (R * 0.3) / rem, weight: 500, color: ink, font: NUM, alpha: show }); this.text(words.score, sx, sy - R * 0.23, { size: 1.05, alpha: show })
    }

    /* The two photos: as they were taken, straight, in digits, at the tips of their arrows and at their places on the ball. */
    const straight = step(0.35, 0.92, P), read = step(1.35, 1.85, P), fly = step(2.12, 2.8, P), gone = step(3, 3.12, P), sweep = step(1.02, 1.42, P)
    if (gone < 1) [this.first, this.again].forEach((shot, i) => {
      const f = fly ? between(p.read[i], tips[i], fly) : read ? between(p.straight[i], p.read[i], read) : between(p.taken[i], p.straight[i], straight), round = mix(rem * 0.6, f.w * 0.13, fly), hide = i ? Math.max(this.swap, this.second === 'free' ? 0.72 : 0) * step(2.7, 2.95, P) : 0
      const asDigits = this.faces[i] && sweep && fly < 1
      x.globalAlpha = 1 - hide
      if (!asDigits || sweep < 1 || fly) shot.draw(x, f, straight, round)
      if (asDigits) { const cut = f.h * sweep; x.globalAlpha = 1 - fly; x.save(); x.beginPath(); x.rect(f.x - 1, f.y - 1, f.w + 2, cut + 1); x.clip(); x.fillStyle = paper; x.fillRect(f.x - 1, f.y - 1, f.w + 2, f.h + 2); x.drawImage(this.faces[i]!, f.x, f.y, f.w, f.h); x.restore(); if (sweep < 1) { x.fillStyle = hues[i]; x.fillRect(f.x, f.y + cut - 1, f.w, 2) } }
      if (i && this.swap && fly === 1) { x.globalAlpha = this.swap * (this.second === 'free' ? 0.28 : 1); this.other.draw(x, f, 1, round) }
      x.globalAlpha = 1
      this.text(i ? words.otherDay : words.idPhoto, p.taken[i].x + p.w / 2, p.taken[i].y + p.taken[i].h + rem * 1.5, { alpha: 1 - step(0.05, 0.3, P), size: 1.05 })
      this.text(words.size, p.straight[i].x + p.w / 2, p.straight[i].y + p.w + rem * 1.6, { alpha: step(0.88, 1, P) * (1 - step(1.02, 1.2, P)), size: 1.05 })

      // Five points find their places, on the same lines in both.
      const show = step(0.08, 0.3, P) * (1 - step(1.02, 1.2, P))
      if (show) { const spot = shot.place(f, straight); shot.shot.points.forEach((q, m) => { const [a, b] = spot.at(q), r = 5.5 * step(0.06 + m * 0.03, 0.2 + m * 0.03, P) * Math.max(1, p.w / 380); x.globalAlpha = show; x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, r + 2.2, 0, 7); x.fill(); x.fillStyle = hues[i]; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }); x.globalAlpha = 1 }
    })
    const lines = step(0.86, 1, P) * (1 - step(1.02, 1.16, P))
    if (lines) { x.strokeStyle = ink; x.lineWidth = 1.5; x.setLineDash([2, 6]); x.lineCap = 'round'; x.globalAlpha = lines * 0.75; const [a, b] = p.straight; for (const y of [places[0][1], places[2][1], places[3][1]]) { const at = a.y + (y * p.w) / 112; x.beginPath(); x.moveTo(a.x + a.w + 8, at); x.lineTo(b.x - 8, at); x.stroke() } x.setLineDash([]); x.globalAlpha = 1 }

    /* The lists of numbers. Each digit comes from anywhere in the face, and later goes into the arrow. */
    if (P > 1.35 && P < 2.7 && this.glyphs.length) {
      const beat = Math.floor(performance.now() / 55), cw = Math.ceil(p.cell * scale), ch = Math.ceil(p.tall * scale)
      for (let i = 0; i < 2; i++) for (let m = 0; m < LONG; m++) {
        const late = ((m >> 5) / 16) * 0.28 + luck(m, 2) * 0.1, come = step(1.38 + late, 1.62 + late, P), go = step(2.02 + luck(m, 3) * 0.2, 2.42 + luck(m, 3) * 0.2, P)
        if (!come || go === 1) continue
        const f = p.read[i], hx = p.list[i].x + (m % 32) * p.cell, hy = p.list[i].y + (m >> 5) * p.tall
        let a = mix(f.x + luck(m) * f.w, hx, come), b = mix(f.y + luck(m, 1) * f.h, hy, come), size = 1
        if (go) { const t = 0.15 + 0.8 * luck(m, 4); a = mix(a, cx + Math.cos(heads[i]) * R * t - p.cell / 2, go); b = mix(b, up + Math.sin(heads[i]) * R * t - p.tall / 2, go); size = 1 - 0.55 * go }
        const d = come < 1 && !calm() ? Math.floor(luck(m + i * LONG, 5 + (beat % 97)) * 10) : this.digits[i][m]
        x.globalAlpha = Math.min(1, come * 2) * (1 - step(0.7, 1, go)); x.drawImage(this.glyphs[i], d * cw, 0, cw, ch, a, b, p.cell * size, p.tall * size)
      }
      x.globalAlpha = 1
      for (let i = 0; i < 2; i++) this.text(words.numbers, p.list[i].x + p.w / 2, p.list[i].y + p.tall * 16 + rem * 1.3, { alpha: step(1.88, 2, P) * (1 - step(2.02, 2.15, P)), size: 1.05 })
    }

    /* Everyone's place, and what training does with it. */
    if (P > 3 && this.small.length) {
      const k5 = step(4.05, 4.95, P), size = p.ball * 0.235, items: { z: number; draw: () => void }[] = [], put = (c: HTMLCanvasElement, a: number, b: number, s: number, alpha: number) => { x.globalAlpha = alpha; x.drawImage(c, a - s / 2, b - s / 2, s, s); x.globalAlpha = 1 }
      if (k5) homes.forEach((h, who) => {
        this.circle(h, k5) // How far a person's own part of the ball reaches.
        const [a, b, c] = this.view(h), s = size * (0.72 + 0.34 * c)
        items.push({ z: c + 0.05, draw: () => { put(this.small[who * 6], cx + a * p.ball, cy + b * p.ball, s * k5, (c < 0 ? 0.35 : 1) * k5); const r = s * 0.2, bx = cx + a * p.ball + s * 0.42, by = cy + b * p.ball - s * 0.42; x.globalAlpha = (c < 0 ? 0.4 : 1) * k5; x.fillStyle = ink; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); x.fillStyle = paper; x.font = `600 ${r * 1.35}px ${NUM}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(who + 1), bx, by + r * 0.08); x.globalAlpha = 1 } })
      })
      for (let i = 0; i < ALL; i++) {
        const come = i === which.first || i === which.again ? 1 : step(3.25 + luck(i, 6) * 0.35, 3.6 + luck(i, 6) * 0.35, P), own = personOf(i), t = step(0, 1, this.trainedFor), here = k5 ? trained(this.margin, i, t) : null, from = ball[i] as V3
        if (!come) continue
        const v = here ? unit([0, 1, 2].map(m => mix(from[m], here[m], k5)) as V3) : from, [a, b, c] = this.view(v); let px = cx + a * p.ball, py = cy + b * p.ball, s = size * (0.74 + 0.36 * c) * come
        if (P < 4 && (i === which.first || i === which.again)) { const k = step(3.08, 3.75, P), f = tips[i === which.first ? 0 : 1]; px = mix(f.x + tip / 2, px, k); py = mix(f.y + tip / 2, py, k); s = mix(tip, s, k) }
        const right = here ? lead(here, own) > (this.margin ? MARGIN : 0) : true
        items.push({ z: c, draw: () => {
          const fade = P < 4 && (i === which.first || i === which.again) ? mix(1, c < 0 ? 0.3 : 1, step(3.3, 3.9, P)) : c < 0 ? 0.3 : 1
          if (k5 < 1) put(this.small[i], px, py, s * (1 - 0.6 * k5), fade * come * (1 - step(0.35, 0.8, k5)))
          if (k5 > 0.35) { x.globalAlpha = step(0.35, 0.8, k5) * (c < 0 ? 0.34 : 1); const f = p.ball * (0.075 + 0.02 * c); x.font = `700 ${f}px ${NUM}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeStyle = paper; x.lineWidth = f * 0.3; x.lineJoin = 'round'; x.strokeText(String(own + 1), px, py); x.fillStyle = right ? yes : no; x.fillText(String(own + 1), px, py); x.globalAlpha = 1 }
        } })
      }
      items.sort((a, b) => a.z - b.z).forEach(i => i.draw())
    }
    x.globalAlpha = 1;
  }
  private circle(h: V3, alpha: number) {
    const { x, cap, colors: { ink } } = this, { cx, cy, ball: R } = this.plan(), side = unit(Math.abs(h[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), u = unit([h[1] * side[2] - h[2] * side[1], h[2] * side[0] - h[0] * side[2], h[0] * side[1] - h[1] * side[0]]), v: V3 = [h[1] * u[2] - h[2] * u[1], h[2] * u[0] - h[0] * u[2], h[0] * u[1] - h[1] * u[0]]
    x.strokeStyle = ink; x.lineWidth = 1.5; x.lineCap = 'round'
    for (const back of [true, false]) { x.globalAlpha = alpha * (back ? 0.14 : 0.6); x.beginPath(); let pen = false; for (let k = 0; k <= 90; k++) { const a = (k / 90) * 2 * Math.PI, q = this.view([0, 1, 2].map(m => h[m] * Math.cos(cap) + (u[m] * Math.cos(a) + v[m] * Math.sin(a)) * Math.sin(cap)) as V3); if (q[2] < 0 !== back) { pen = false; continue } if (pen) x.lineTo(cx + q[0] * R, cy + q[1] * R); else x.moveTo(cx + q[0] * R, cy + q[1] * R); pen = true } x.stroke() }
    x.globalAlpha = 1;
  }
}
