import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { config } from '../../config'
import { useI18n } from '../../i18n'
import { calm } from '../../lib/motion'
import { partOf, pause } from './page'
import type { PlaceId } from './places'

export interface Step { place: PlaceId; note: string }
export type Side = 'left' | 'right'
interface Spot { x: number; y: number }
interface Parts { hand: HTMLElement; ring: HTMLElement; note: HTMLElement }
const root = document.documentElement
const between = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))
const shared = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
const bar = () => document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
/** The part of something that's in view. */
const inView = (r: DOMRect) => { const top = Math.max(r.top, 0), left = Math.max(r.left, 0); return new DOMRect(left, top, Math.max(0, Math.min(r.right, innerWidth) - left), Math.max(0, Math.min(r.bottom, innerHeight) - top)) }

/**
 * The assistant's own pointer. It goes to the real button before that's used, so people see where to find it next time, and it stands beside what it explains.
 * It only shows: what happens is up to `hands.ts`. It takes no clicks itself, except for the buttons in its note.
 */
export class Pointer {
  steps: Step[] = []; at = 0
  /** Where the panel stands. It moves over when it's in the way. */
  side: Side = 'right'
  private parts: Parts | null = null
  private spot: Spot | null = null
  private frame = 0
  private bye = 0
  private turn = 0
  private version = 0
  private watchers = new Set<() => void>()
  watch = (f: () => void) => { this.watchers.add(f); return () => { this.watchers.delete(f) } }
  seen = () => this.version
  private tell() { this.version++; this.watchers.forEach(f => f()) }
  use(parts: Parts | null) { this.parts = parts; if (!parts) { cancelAnimationFrame(this.frame); clearTimeout(this.bye); this.spot = null } }
  get step(): Step | undefined { return this.steps[this.at] }

  /** Goes to something and presses it. What that does comes right after. */
  async press(el: Element) {
    this.quit()
    const turn = ++this.turn, r = inView(el.getBoundingClientRect())
    if (!this.parts || !r.width || !r.height) return
    this.makeRoom(r)
    await this.go({ x: r.left + Math.min(r.width * 0.58, r.width - 8), y: r.top + between(r.height * 0.56, 0, 90) }, turn)
    if (turn !== this.turn || !this.parts) return
    const { hand } = this.parts
    hand.dataset.press = ''
    await pause(calm() ? 0 : 130)
    setTimeout(() => { delete hand.dataset.press }, 320)
    this.leaveSoon(900)
  }

  /** Stands beside something with a note. More of them in one answer become steps. */
  async show(step: Step, on: () => boolean) {
    if (this.steps.length) { this.steps = [...this.steps.filter(s => s.place !== step.place), step]; this.tell(); return true }
    this.steps = [step]; this.at = 0
    await this.stand()
    return on()
  }
  /** Back, or on to the next. */
  async to(n: number) { this.at = between(n, 0, this.steps.length - 1); await this.stand() }
  /** Everything that was shown before, once more. */
  async again(steps: Step[], at = 0) { this.quit(); this.steps = steps; this.at = at; await this.stand() }

  private async stand() {
    const turn = ++this.turn, el = this.step && partOf(this.step.place)
    clearTimeout(this.bye)
    this.hide('note', 'ring')
    if (!el || !this.parts) { this.clear(); return }
    await this.bring(el)
    if (turn !== this.turn || !this.parts) return
    this.makeRoom(inView(el.getBoundingClientRect()))
    this.tell()
    await pause(0) // The note has its new words, so it can be measured.
    if (turn !== this.turn || !this.parts) return
    await this.go(this.lay(el).tip, turn)
    if (turn !== this.turn || !this.parts) return
    for (const p of [this.parts.ring, this.parts.note]) p.dataset.on = ''
    this.parts.hand.dataset.with = '' // Its name goes into the note.
    this.follow(turn)
  }

  /** Stays with it while the page scrolls or changes, and goes when it's gone. */
  private follow(turn: number) {
    let gone = 0
    const tick = () => {
      if (turn !== this.turn || !this.parts) return
      const el = this.step && partOf(this.step.place)
      if (el) { gone = 0; this.put(this.lay(el).tip) } else if (++gone > 24) { this.clear(); return }
      this.frame = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(tick)
  }

  /** Puts the ring around it and the note beside it, where there's room, and says where the pointer goes. */
  private lay(el: Element): { tip: Spot } {
    // On something to press, the tip lies on it. On something to read, it touches the lower edge, so it never lies on the words.
    const { ring, note } = this.parts!, r = el.getBoundingClientRect(), v = inView(r), around = 7, w = note.offsetWidth, h = note.offsetHeight, dx = Math.min(26, v.width * 0.25), press = el.matches('button, a, input, select, textarea, label, [role=button]'), dy = press ? Math.min(18, v.height * 0.3) : 0, tall = v.height > 220
    const own = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, radius = Math.min(own ? own + around : 14, r.height / 2 + around)
    Object.assign(ring.style, { translate: `${r.left - around}px ${r.top - around}px`, width: `${r.width + 2 * around}px`, height: `${r.height + 2 * around}px`, borderRadius: `${radius}px` })
    ring.style.setProperty('--round', `${radius}px`)
    const panel = this.panel(), top = bar(), spots: [Side, 'down' | 'up', Spot][] = []
    // Something wide can also have the note under its middle, or under its other end.
    const ends: [Side, number][] = [['right', v.right - dx], ['left', v.left + dx], ...(v.width > w * 1.4 ? ([['right', v.left + v.width / 2], ['left', v.left + v.width / 2], ['right', v.left + dx]] as [Side, number][]) : [])]
    for (const y of tall ? [v.top + v.height * 0.42] : [v.bottom - dy, v.top + dy]) for (const [side, x] of ends) spots.push([side, tall || y > v.top + v.height / 2 ? 'down' : 'up', { x, y }])
    // The best place covers neither the panel nor what it's about, and stays on the screen. Where it has to lie on something large, it leaves the middle free, because that's where the words are.
    const middle = new DOMRect(v.left + v.width * 0.32, v.top, v.width * 0.36, v.height)
    const scored = spots.map(([x, way, tip], i) => {
      const at = new DOMRect(x === 'right' ? tip.x + 15 : tip.x - 15 - w, way === 'down' ? tip.y + 21 : tip.y - 21 - h, w, h), off = Math.max(0, 12 - at.left) + Math.max(0, at.right + 12 - innerWidth) + Math.max(0, top + 6 - at.top) + Math.max(0, at.bottom + 12 - innerHeight)
      return { x, way, tip, at, cost: off * 900 + (panel ? shared(at, panel) * 3 : 0) + shared(at, v) + shared(at, middle) + i * 400 }
    }).sort((a, b) => a.cost - b.cost), best = scored[0]
    const left = between(best.at.left, 12, innerWidth - w - 12), down = between(best.at.top, top + 6, innerHeight - h - 12)
    note.style.transform = `translate(${left}px, ${down}px)`
    note.style.transformOrigin = `${best.tip.x}px ${best.tip.y}px`
    note.dataset.x = best.x; note.dataset.way = best.way
    this.parts!.hand.dataset.x = best.x; this.parts!.hand.dataset.way = best.way
    return { tip: best.tip }
  }

  private panel() { const r = document.querySelector('.talk[data-open]')?.getBoundingClientRect(); return r?.width ? r : undefined }
  /** Moves the panel to the other side when it covers what the pointer is about. */
  private makeRoom(r: DOMRect) {
    const p = this.panel()
    if (!p) return
    const here = shared(r, p), there = shared(r, new DOMRect(innerWidth - p.right, p.top, p.width, p.height))
    if (here > Math.min(r.width * r.height, p.width * p.height) * 0.12 && there < here) { this.side = this.side === 'right' ? 'left' : 'right'; this.tell() }
  }

  private put({ x, y }: Spot) {
    this.spot = { x, y }
    this.parts!.hand.style.transform = `translate(${x}px, ${y}px)`
  }
  /** Glides there in a slight curve, the way a hand moves. It starts from the panel, or from where it was. */
  private async go(to: Spot, turn: number) {
    const { hand } = this.parts!
    clearTimeout(this.bye)
    delete hand.dataset.with
    if (!this.spot) { const home = document.querySelector('[data-hand]')?.getBoundingClientRect(); this.put(home ? { x: home.left + home.width / 2, y: home.top + home.height / 2 } : to) }
    hand.dataset.on = ''
    const from = this.spot!, dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy)
    if (calm() || far < 4) { this.put(to); return }
    const ms = between(260 + far * 0.42, 340, 760), bend = Math.min(far * 0.12, 70) * (dx < 0 ? 1 : -1), start = performance.now(), picture = document.querySelector('.picture:not([hidden])')
    await new Promise<void>(done => {
      const step = (now: number) => {
        if (turn !== this.turn || !this.parts) return done()
        const k = Math.min(1, (now - start) / ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, side = Math.sin(Math.PI * e) * bend, at = { x: from.x + dx * e - (dy / far) * side, y: from.y + dy * e + (dx / far) * side }
        this.put(at)
        if (picture) (document.elementFromPoint(at.x, at.y) ?? root).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: at.x, clientY: at.y, pointerType: 'mouse' })) // The loupe over the picture goes along with this pointer too.
        if (k < 1) requestAnimationFrame(step); else done()
      }
      requestAnimationFrame(step)
    })
  }

  /** Scrolls something into view, with room around it. Something so wide that it's under the panel on either side goes above it. */
  private async bring(el: Element) {
    const r = el.getBoundingClientRect(), p = this.panel(), top = bar() + 22, under = p && p.top - top - 14 > r.height && Math.min(r.right, p.right) - Math.max(r.left, p.left) > 24 && Math.min(r.right, innerWidth - p.left) - Math.max(r.left, innerWidth - p.right) > 24
    const bottom = under ? p.top - 14 : innerHeight - 36, room = bottom - top, seen = Math.min(r.bottom, bottom) - Math.max(r.top, top)
    if (r.top >= top - 14 && (r.bottom <= bottom || (!under && seen > Math.min(r.height * 0.7, room * 0.7)))) return
    const by = r.height < room ? r.top - top - (room - r.height) * 0.42 : r.top - top, from = scrollY, to = between(from + by, 0, root.scrollHeight - innerHeight), start = performance.now()
    if (calm()) { scrollTo(0, to); await pause(30); return }
    await new Promise<void>(done => { const step = (now: number) => { const k = Math.min(1, (now - start) / 420); scrollTo(0, from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); else done() }; requestAnimationFrame(step) })
  }

  private hide(...which: (keyof Parts)[]) { if (this.parts) for (const k of which) delete this.parts[k].dataset.on }
  /** The note and the ring go, and the pointer stays for what comes next. */
  private quit() { cancelAnimationFrame(this.frame); this.hide('note', 'ring'); if (this.steps.length) { this.steps = []; this.at = 0; this.tell() } }
  private leaveSoon(ms: number) { clearTimeout(this.bye); this.bye = window.setTimeout(() => { this.hide('hand'); this.spot = null }, ms) }
  clear() { this.turn++; this.quit(); this.leaveSoon(0) }
}

/** Draws the pointer, the ring and the note. */
export function PointerView({ pointer, onDone }: { pointer: Pointer; /** They've read it. */ onDone: () => void }) {
  const { t } = useI18n(), hand = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), note = useRef<HTMLDivElement>(null), last = useRef<Step>(undefined)
  useSyncExternalStore(pointer.watch, pointer.seen)
  useLayoutEffect(() => { pointer.use({ hand: hand.current!, ring: ring.current!, note: note.current! }); return () => pointer.use(null) }, [pointer])
  useEffect(() => () => pointer.clear(), [pointer])
  const step = pointer.step ?? last.current, n = pointer.steps.length, end = pointer.at >= n - 1 // While it fades away, the note keeps its words.
  last.current = step
  return (
    <>
      <div ref={ring} aria-hidden="true" className="aim" />
      <div ref={hand} aria-hidden="true" className="hand"><svg viewBox="0 0 22 24"><path d="M2.2 1.6 19.6 9.9c1.2.6 1.1 2.3-.2 2.7l-6.9 2.1a1.6 1.6 0 0 0-1 .9l-2.8 6.6c-.5 1.2-2.3 1.1-2.7-.2L1 3.2C.6 2 1.4 1.200 2.2 1.600Z" /></svg><b>{config.productName}</b></div>
      <div ref={note} role="region" aria-label={config.productName} className="aside-note raised lifted" inert={!n}>
        <p className="leading-snug wrap-anywhere">{step?.note}</p>
        <div className="mt-2.5 flex items-center gap-1">{n > 1 && <span className="mr-auto pr-4 text-sm text-quiet tabular-nums">{t('as_of', { n: pointer.at + 1, total: n })}</span>}
          {pointer.at > 0 && <button type="button" onClick={() => pointer.to(pointer.at - 1)} className="min-h-9 rounded-xl px-3 text-sm font-semibold hover:bg-strong/8">{t('as_back')}</button>}
          <button type="button" onClick={() => (end ? onDone() : pointer.to(pointer.at + 1))} className="min-h-9 rounded-xl bg-strong px-4 text-sm font-semibold text-ground hover:bg-strong-soft">{t(end ? 'as_gotIt' : 'as_next')}</button></div>
      </div>
    </>
  )
}
