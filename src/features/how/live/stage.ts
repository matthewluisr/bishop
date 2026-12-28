import { clamp, step } from '../../../art/numbers'
import { between, fresh, load, luck, mix, NUM, Scene, type Box } from '../scene'
import { ACROSS, all, copies, EACH, HIGH, KEPT, axes, match, middle, NX, NY, PEOPLE, PHOTOS, SQUARES, value, WIDE } from './data'
import { chance, everyKind, isCopy, lean, learn, personOf, votes, type AddOn } from './learn'

/** The picture beside the text of “How spoof detection works”: a live photo and a copy, both in squares, what the squares have in common, 72 photos while an add-on learns, and what every square says in the end. */
export interface Words { live: string; copy: string; score: (n: number) => string; num: (n: number, digits?: number) => string; isLive: string; isCopy: string; newOne: string; cutoff: string }
/** She is the one the add-on doesn't learn from. */
export const HER = 2
const LEARN = 5200 // Milliseconds for the training to be shown.
const SEVEN = 7

/** A color from its lightness and two directions, green to red and blue to yellow (OKLab), so equal steps look equally far apart. */
function color(L: number, a: number, b: number) {
  const l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1055 * a - 0.0638 * b) ** 3, s = (L - 0.0894 * a - 1.2914 * b) ** 3
  return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6097 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map(v => 255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
}

export class Stage extends Scene {
  private ready = false; private big = load(copies); private little = load(all); private colored: HTMLCanvasElement[] = []; private said: HTMLCanvasElement[] = []; private alike: HTMLCanvasElement[] = []
  private pick: [number, number] = [0, 0]; private chosen = 1; private before = 1; private change = 1
  private rounds: Float32Array[] = []; private add: AddOn; private learned = 0
  constructor(canvas: HTMLCanvasElement, private words: Words, private onLearned: () => void, private onAlike: (squares: number) => void) {
    super(canvas)
    this.add = learn(everyKind, HER, a => this.rounds.push(Float32Array.from({ length: PHOTOS }, (_, i) => lean(a, i))))
    Promise.all([this.big.decode(), this.little.decode()]).then(() => { this.ready = true; this.remake(); this.compare(0, NX * 13 + 11); this.wake() }, () => {})
  }
  say(words: Words) { this.words = words; this.wake() }
  /** The add-on's answer for one of the seven. */
  answer(photo: number) { return chance(lean(this.add, HER * EACH + (photo ? 5 + photo : 3))) }
  choose(photo: number) { if (photo === this.chosen) return; this.before = this.chosen; this.chosen = photo; this.change = 0; this.wake() }
  /** Starts the training again. */
  train() { this.learned = 0; this.wake() }

  /** Picks a square in one of the two photos, and finds what's like it in both. */
  compare(photo: number, square: number) {
    this.pick = [photo, square]
    const mine = Array.from({ length: KEPT }, (_, k) => value(photo, square, k)), size = (v: number[]) => Math.sqrt(v.reduce((s, n) => s + n * n, 0)) + 1e-9, long = size(mine)
    this.alike = [0, 1].map(p => { const c = fresh(NX, NY), x = c.getContext('2d')!, px = x.createImageData(NX, NY); for (let s = 0; s < SQUARES; s++) { let dot = 0, n = 0; for (let k = 0; k < KEPT; k++) { const v = value(p, s, k); dot += v * mine[k]; n += v * v } px.data[s * 4 + 3] = 255 * clamp(1 - step(0.3, 0.72, dot / (Math.sqrt(n) * long + 1e-9))) } x.putImageData(px, 0, 0); return c })
    this.onAlike(this.alike.reduce((n, c) => n + c.getContext('2d')!.getImageData(0, 0, NX, NY).data.reduce((m, v, i) => m + +(i % 4 === 3 && v < 128), 0), 0)); this.wake()
  }
  override get draggable() { return this.goal === 3 }
  override get follows() { return this.goal === 3 && this.at > 2.9 }
  override drag(e: { offsetX: number; offsetY: number }) { this.plan().two.forEach((b, p) => { const i = Math.floor(((e.offsetX - b.x) / b.w) * NX), j = Math.floor(((e.offsetY - b.y) / b.h) * NY); if (i >= 0 && j >= 0 && i < NX && j < NY && (p !== this.pick[0] || j * NX + i !== this.pick[1])) this.compare(p, j * NX + i) }) }

  private plan() {
    const { w: W, h: H, rem } = this, gap = clamp(W * 0.05, 18, 80), foot = rem * 5.4, w = Math.min((W - gap) / 2, ((H - foot) * NX) / NY, 560), h = (w * NY) / NX, x = (W - w * 2 - gap) / 2, y = (H - foot - h) / 2 + rem * 0.4
    const two: Box[] = [{ x, y, w, h }, { x: x + w + gap, y, w, h }], top = rem * 2.6, low = H - rem * 3.2, band = (low - top) / PEOPLE, thumb = Math.min(band * 0.74, 96)
    return { two, gap, under: y + h, cell: w / NX, top, low, band, thumb, mid: W / 2, reach: W / 2 - thumb * 0.5 - 4 }
  }
  private cut(photo: number): [number, number] { return [(photo % ACROSS) * WIDE, Math.floor(photo / ACROSS) * HIGH] }
  private photo(photo: number, b: Box, round: number) { const { x } = this, [sx, sy] = this.cut(photo); x.save(); x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, round); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(this.big, sx + 1, sy + 1, WIDE - 2, HIGH - 2, b.x, b.y, b.w, b.h); x.restore() }

  protected make() {
    if (!this.ready) return
    const shade = (p: number, s: number) => { const [a, b, l] = axes.map(axis => { let v = 0; for (let k = 0; k < KEPT; k++) v += axis[k] * (value(p, s, k) - middle[k]); return Math.max(-1.25, Math.min(1.25, v)) }); return color(0.68 + 0.13 * l, 0.13 * a, 0.13 * b) }
    this.colored = [0, 1].map(p => { const c = fresh(NX, NY), x = c.getContext('2d')!, px = x.createImageData(NX, NY); for (let s = 0; s < SQUARES; s++) px.data.set([...shade(p, s), 255], s * 4); x.putImageData(px, 0, 0); return c })
    // Every square's say as a digit: blue for live, orange for a copy, and the higher the clearer.
    const cell = Math.ceil(this.plan().cell * this.scale), wide = cell * NX, { yes, no } = this.colors
    this.said = Array.from({ length: SEVEN }, (_, p) => { const c = fresh(wide, cell * NY), x = c.getContext('2d')!, v = votes(this.add, p); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let s = 0; s < SQUARES; s++) { const n = Math.min(9, Math.round(Math.abs(v[s]) * 0.8)); x.fillStyle = v[s] > 0 ? no : yes; x.globalAlpha = 0.16 + 0.84 * (n / 9); x.font = `${400 + n * 40} ${cell * 0.98}px ${NUM}`; x.fillText(String(n), ((s % NX) + 0.5) * cell, (Math.floor(s / NX) + 0.54) * cell) } return c })
  }

  protected override settle() { this.change = 1; if (this.goal >= 4) { if (this.learned < 1) this.onLearned(); this.learned = 1 } }
  protected override advance(dt: number) {
    let more = false
    if (this.change < 1) { this.change = Math.min(1, this.change + dt / 380); more = true }
    if (this.goal < 4 && this.at < 3.2) this.learned = 0
    if (this.goal >= 4 && this.at > 3.95 && this.learned < 1) { this.learned = Math.min(1, this.learned + dt / LEARN); if (this.learned === 1) this.onLearned(); more = true }
    return more
  }
  /** Where a photo stands while the add-on learns: left is live, right is a copy. */
  private stand(photo: number, p: ReturnType<Stage['plan']>): [number, number] {
    const at = (this.learned ** 1.7) * (this.rounds.length - 1), n = Math.floor(at), a = this.learned ? this.rounds[n][photo] : 0, b = this.learned ? this.rounds[Math.min(n + 1, this.rounds.length - 1)][photo] : 0, v = mix(a, b, at - n)
    return [p.mid + Math.tanh(v / 5.5) * p.reach, p.top + (personOf(photo) + 0.5 + (luck(photo, 7) - 0.5) * 0.22) * p.band]
  }

  protected paint() {
    if (!this.ready || !this.said.length) return
    const { x, words, colors: { ink, paper, edge, yes, no, quiet } } = this, P = this.story, p = this.plan(), rem = this.rem, { two, cell } = p, round = rem * 0.6

    const apart = step(0.05, 0.75, P) * (1 - step(2.1, 2.7, P)), color = step(1.05, 1.95, P) * (1 - step(2.1, 2.7, P)), like = step(2.45, 2.95, P) * (1 - step(3.05, 3.3, P)), small = step(3.3, 3.92, P), last = step(4.1, 4.75, P)

    /* Seventy-two photos, live ones to the left and copies to the right as soon as the add-on can tell. */
    if (small && last < 1) {
      const come = step(3.55, 3.95, P) * (1 - step(4.05, 4.45, P)), { mid, top, low, thumb, band } = p, tall = (thumb * NY) / NX
      x.globalAlpha = come; x.fillStyle = `color-mix(in srgb, ${ink} 6%, transparent)`; x.beginPath(); x.roundRect(2, top + HER * band + 1, this.w - 4, band - 2, rem * 0.8); x.fill()
      x.strokeStyle = quiet; x.lineWidth = 2; x.setLineDash([2, 6]); x.lineCap = 'round'; x.beginPath(); x.moveTo(mid, top); x.lineTo(mid, low); x.stroke(); x.setLineDash([]); x.globalAlpha = 1
      this.text(`← ${words.isLive}`, mid - rem * 1.2, top - rem * 1.1, { align: 'right', size: 1.1, weight: 600, color: yes, alpha: come }); this.text(`${words.isCopy} →`, mid + rem * 1.2, top - rem * 1.1, { align: 'left', size: 1.1, weight: 600, color: no, alpha: come })
      for (let i = 0; i < PHOTOS; i++) {
        const hers = i === HER * EACH + 3 ? 0 : i === HER * EACH + 6 ? 1 : -1, [a, b] = this.stand(i, p), here: Box = { x: a - (thumb * 0.8) / 2, y: b - (tall * 0.8) / 2, w: thumb * 0.8, h: tall * 0.8 }, alpha = hers < 0 ? come : 1 - last
        if (hers >= 0 || alpha <= 0.01) continue
        this.stamp(i, here, alpha)
      }
      for (const [i, n] of [[HER * EACH + 3, 0], [HER * EACH + 6, 1]]) { const [a, b] = this.stand(i, p), here: Box = { x: a - (thumb * 0.8) / 2, y: b - (tall * 0.8) / 2, w: thumb * 0.8, h: tall * 0.8 }; this.stamp(i, small < 1 ? between(two[n], here, small) : here, 1 - step(4.05, 4.45, P), small < 1 ? { n, k: small } : undefined) }
      this.text(words.newOne, mid, low + rem * 1.3, { size: 1.05, alpha: come })
    }

    /* The live photo and the copy: whole, in squares, in colors, and only what's alike. */
    if (!small) two.forEach((b, n) => {
      this.photo(n, b, round)
      // The colors come square by square, and leave all at once.
      if (color && P < 2) for (let s = 0; s < SQUARES; s++) { const i = s % NX, j = Math.floor(s / NX), late = (i / NX + j / NY) * 0.225, k = step(1.05 + late, 1.4 + late, P); if (k) { x.globalAlpha = k; x.drawImage(this.colored[n], i, j, 1, 1, b.x + i * cell, b.y + j * cell, cell, cell) } }
      else if (color) { x.globalAlpha = color; x.imageSmoothingEnabled = false; x.drawImage(this.colored[n], b.x, b.y, b.w, b.h); x.imageSmoothingEnabled = true }
      x.globalAlpha = 1
      if (apart) { const g = cell * 0.13 * apart; x.fillStyle = paper; x.beginPath(); for (let i = 1; i < NX; i++) x.rect(b.x + i * cell - g / 2, b.y, g, b.h); for (let j = 1; j < NY; j++) x.rect(b.x, b.y + j * cell - g / 2, b.w, g); x.fill() }
      if (like) {
        x.save(); x.beginPath(); x.roundRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, round); x.clip(); x.imageSmoothingEnabled = false; const c = fresh(NX, NY), y = c.getContext('2d')!; y.drawImage(this.alike[n], 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = paper; y.fillRect(0, 0, NX, NY); x.globalAlpha = like * 0.9; x.drawImage(c, b.x, b.y, b.w, b.h); x.restore(); x.imageSmoothingEnabled = true
        x.globalAlpha = like; x.strokeStyle = edge; x.lineWidth = 1; x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, round); x.stroke()
        if (this.pick[0] === n) { const s = this.pick[1], q = [b.x + (s % NX) * cell - 2, b.y + Math.floor(s / NX) * cell - 2, cell + 4, cell + 4] as const; x.strokeStyle = paper; x.lineWidth = 7; x.strokeRect(...q); x.strokeStyle = no; x.lineWidth = 3.5; x.strokeRect(...q) }
        x.globalAlpha = 1
      }
    })
    const names = 1 - step(3.02, 3.2, P)
    ;[words.live, words.copy].forEach((t, n) => this.text(t, two[n].x + two[n].w / 2, p.under + rem * 1.4, { size: 1.05, alpha: names }))
    const scored = 1 - step(0.05, 0.4, P)
    two.forEach((b, n) => this.tag(words.score(match[n]), b.x + b.w / 2, p.under + rem * 3.5, { size: 1.15, ground: yes, color: paper, alpha: scored }))

    /* What every square of one photo says, and their average. */
    if (last) {
      const [a, b] = two, one = (n: number, alpha: number) => { if (alpha <= 0) return; x.globalAlpha = alpha; this.photo(n, a, round); x.globalAlpha = alpha; x.drawImage(this.said[n], b.x, b.y, b.w, b.h); x.globalAlpha = 1 }
      if (this.change < 1) one(this.before, last * (1 - this.change)); one(this.chosen, last * this.change)
      const v = mix(this.answer(this.before), this.answer(this.chosen), step(0, 1, this.change)), left = a.x, wide = b.x + b.w - a.x, y = p.under + rem * 2.1, high = rem * 0.7, at = left + high * 1.15 + (wide - high * 2.3) * v
      x.globalAlpha = last; const g = x.createLinearGradient(left, 0, left + wide, 0); g.addColorStop(0, yes); g.addColorStop(0.42, `color-mix(in srgb, ${yes} 30%, ${paper})`); g.addColorStop(0.58, `color-mix(in srgb, ${no} 30%, ${paper})`); g.addColorStop(1, no); x.fillStyle = g; x.beginPath(); x.roundRect(left, y - high / 2, wide, high, high / 2); x.fill()
      x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(left + wide / 2, y - high * 1.1); x.lineTo(left + wide / 2, y + high * 1.1); x.stroke()
      x.fillStyle = paper; x.beginPath(); x.arc(at, y, high * 1.15, 0, 7); x.fill(); x.fillStyle = ink; x.beginPath(); x.arc(at, y, high * 0.8, 0, 7); x.fill(); x.globalAlpha = 1
      this.text(words.isLive, left, y + rem * 1.7, { align: 'left', size: 1.05, weight: 600, color: yes, alpha: last }); this.text(words.isCopy, left + wide, y + rem * 1.7, { align: 'right', size: 1.05, weight: 600, color: no, alpha: last }); this.text(`${words.cutoff} ${words.num(0.5, 2)}`, left + wide / 2, y + rem * 1.7, { size: 1.05, alpha: last })
    }
  }
  /** One of the 72 small ones, with a frame in the color of what it really is. On its way from a large photo to a small one, it's drawn from the large one. */
  private stamp(i: number, b: Box, alpha: number, from?: { n: number; k: number }) {
    if (alpha <= 0.01) return
    const { x, colors: { yes, no, paper } } = this, sw = this.little.naturalWidth / EACH, sh = this.little.naturalHeight / PEOPLE, r = from ? mix(this.rem * 0.6, b.w * 0.14, from.k) : b.w * 0.14
    x.globalAlpha = alpha
    if (from) { this.photo(from.n, b, r); x.globalAlpha = alpha * from.k }
    else { x.save(); x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, r); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(this.little, (i % EACH) * sw, personOf(i) * sh, sw, sh, b.x, b.y, b.w, b.h); x.restore() }
    x.strokeStyle = paper; x.lineWidth = 4; x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, r); x.stroke(); x.strokeStyle = isCopy(i) ? no : yes; x.lineWidth = 2.4; x.stroke(); x.globalAlpha = 1
  }
}
