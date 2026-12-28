import { calm, onCalm } from '../lib/calm'
import { onStill, stopped } from '../lib/still'
import { line, spread, type Front } from './front'
import { colors, paper, type Says } from './inks'
import { inksOf, kindOf, veil } from './maps'
import { pool, put } from './pool'
import { shapes, type Scene } from './shapes'
import { QUIET, ROUND, Water, type Grid, type Look, type Place, type View } from './water'

/*
 * What the water shows, and how it gets there. There's one sheet of water behind the whole site, and it's never emptied: a page says which picture it wants and leaves room for it, and the ink flows on to it from wherever it is.
 * The room is an element marked `data-water`, so how large a picture is and where it stands is decided in `index.css`, like everything else on a page. Words that need clear water behind them are marked `data-quiet`.
 * It flows slowly for as long as someone can see it, on every page that has ink. It rests when they stop it, when it's scrolled out of view, and on pages without ink. Then nothing is drawn.
 */

/** Where the ink is: in the room a page leaves for it, loose at both edges of the screen, in the room between two photos, around one photo, or in a box between words. */
export type Spot = 'room' | 'edges' | 'between' | 'around' | 'box'
export interface Picture {
  scene: Scene; at: Spot
  /** The part of the page whose room it is, by its id. */ on?: string
  /** The two halves stand apart, with clear water between them. */ apart?: boolean
  /** How far the ink comes out from behind a photo, in the size of the text. Otherwise it goes by how high the photo is. */ reach?: number
  /** How much of each ink is there, from 0 to 1. */ ink?: [left: number, right: number]
  says?: Says
  /** An engine is at work: the ink turns around the photos, which are marked `data-photo`. */ works?: boolean
  /** The parts of the page before and after this one. Where nothing flows, their pictures are drawn ahead. */ beside?: Pick<Picture, 'scene' | 'on'>[]
}

const between = (a: number, v: number, b: number) => Math.min(b, Math.max(a, v))
const root = document.documentElement, night = () => root.dataset.mode === 'dark', size = () => ({ w: root.offsetWidth, h: innerHeight }) // `clientWidth` counts the room for the scroll bar while there is none.
const box = (el?: Element | null) => { const r = el?.getBoundingClientRect(); return r?.height ? r : null }
const roomOf = ({ on }: Picture) => ((on && document.getElementById(on)) || document).querySelector('[data-water]')
/** The size of the text, and the height of the top bar. */
const rem = () => parseFloat(getComputedStyle(root).fontSize), bar = () => document.querySelector('.topbar')?.clientHeight ?? 0

/** Where a picture stands, and the lines its ink never gets past, by compass, so it can't run behind the words around it. All of it counts from the top of the page. `moor` is the part of the page the sheet lies on. Without that, it's held to the screen. */
interface Berth extends Place { west: number; north: number; east: number; south: number; /** How far from there it begins to dissolve. */ fades: number }
function berth(p: Picture): { place: Berth; moor: number | null } {
  const { w, h } = size(), down = scrollY
  const at = (c: number, y: number, u: number, gap: number, west: number, north: number, east: number, south: number, fades = 64): Berth => ({ l: c - 60 * u - gap, r: c + 60 * u + gap, y: y + down, u, west, north: north + down, east, south: south + down, fades })
  // Loose ink comes from outside of the screen.
  if (p.at === 'edges') { const u = Math.min((w * 0.45) / 204, h / 124, 6); return { place: at(w / 2, h * 0.5 - 54 * u, u, w / 2 - 184 * u, -400, -16, w + 400, h + 400), moor: null } }
  const b = box(roomOf(p))
  if (!b) return { place: standing(), moor: null }
  const c = b.left + b.width / 2
  if (p.at === 'around') {
    const u = b.height / 73, m = p.reach ? p.reach * rem() : b.height * 0.31, beside = (el: string) => { const r = box(document.querySelector(el)); return r && r.left < b.right && r.right > b.left ? r : null }
    // In a narrow window the words stand above and below the photo, and not beside it.
    const over = beside('.duo > .head'), under = beside('.duo > .answer')
    return { place: at(c, b.top - 17 * u, u, 0, b.left - m, Math.max(b.top - m, over?.bottom ?? bar()), b.right + m, Math.min(b.bottom + (p.reach ? m : m * 1.2), under?.top ?? Infinity), Math.min(m * 0.66, 100)), moor: null }
  }
  // The two halves leave each other enough room for the score and some water on both sides of it.
  if (p.at === 'between') { const u = b.height / 135; return { place: at(c, b.top + 14 * u, u, p.apart ? Math.max(b.width / 2 - 78 * u, rem() * 5.2) : 0, b.left - 126, b.top - 4, b.right + 126, b.bottom + 34), moor: 0 } }
  if (p.at === 'box') { const u = Math.min(b.height / 118, b.width / 300); return { place: at(c, b.top + (b.height - 116 * u) / 2, u, 0, b.left - 12, Math.max(b.top - 12, bar()), b.right + 12, b.bottom + 12), moor: null } }
  const u = Math.min(b.height / 121, w / 370), moor = Math.max(0, b.top + down - bar())
  return { place: at(c, b.top + (b.height - 120 * u) / 2, u, 0, 0, moor - down - 16, w, moor - down + h + 96), moor }
}

/** How sharply the threads stand out. A calm answer is a veil, and one that calls for attention is torn into threads. */
const grainOf = (s: Says) => (s === 'yes' ? 0.55 : s === 'no' ? 1.8 : 1.15)
const soft = (k: number) => k * k * (3 - 2 * k), smooth = (k: number) => k * k * k * (k * (k * 6 - 15) + 10), swift = (k: number) => 1 - (1 - k) ** 2
/** The water's own time, in milliseconds. It stands still when nothing moves. */
let clock = 0
/** A number on its way to another one. */
class Way {
  private a: number; private b: number; private from = 0; private ms = 1; private ease = soft
  constructor(v: number) { this.a = this.b = v }
  get now() { const k = between(0, (clock - this.from) / this.ms, 1); return this.a + (this.b - this.a) * this.ease(k) }
  get moves() { return clock < this.from + this.ms && this.a !== this.b }
  get end() { return this.b }
  to(v: number, ms: number, ease = soft) { this.a = this.now; this.b = v; this.from = clock; this.ms = Math.max(ms, 1); this.ease = ease }
  /** The same way, somewhere else. */ by(d: number) { this.a += d; this.b += d }
  /** What's left takes only this part of its time. */
  hurry(k: number) { const v = this.now; this.ms = Math.max(1, (this.from + this.ms - clock) * k); this.a = v; this.from = clock }
}
const sides = ['l', 'r', 'y', 'u', 'west', 'north', 'east', 'south', 'fades'] as const
const way = { l: new Way(0), r: new Way(0), y: new Way(0), u: new Way(1), west: new Way(0), north: new Way(0), east: new Way(0), south: new Way(0), fades: new Way(64), k: new Way(1), left: new Way(0), right: new Way(0), whirl: new Way(0), told: new Way(0), grain: new Way(1.15), haste: new Way(0) }
const standing = () => Object.fromEntries(sides.map(k => [k, way[k].now])) as unknown as Berth
const stand = (at: Berth) => { for (const k of sides) way[k] = new Way(at[k]); place = held = at }

/* Two sheets on top of each other: one for the still picture, and one that flows. They lie in a layer as large as the page, so a picture scrolls with its words. */
const layer = document.createElement('div'); layer.className = 'waters'; layer.ariaHidden = 'true'
const sheet = () => { const c = document.createElement('canvas'); c.className = 'water'; return c }
const flat = sheet(); let live = sheet(), water: Water | null = null
/** Where the sheet lies on the page, or `null` while it's held to the screen. */
let moor: number | null = null
const top = () => moor ?? scrollY
function lay(c: HTMLElement, at: number | null) { c.style.position = at === null ? 'fixed' : ''; c.style.top = `${at ?? 0}px` }

const watchers = new Set<() => void>()
/** Whether the water can flow here. If not, there are still pictures instead. */
export const alive = () => !!water
export const onAlive = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f) } }
const wish = new URLSearchParams(location.search).get('water') // `on` makes it flow without a graphics card too, and `hold` waits for a script to say how far. For pictures and tests.
/** What the water shows now, and the picture it's turning into after this one. */
let look: Look & { name: Scene }, pending: Scene | null = null, says: Says = 'both', next: Says = 'both'
const lookOf = async (name: Scene): Promise<Look & { name: Scene }> => ({ name, shape: shapes[name], kind: kindOf(name), inks: await inksOf(name) }), scene = () => look.name
let place = standing(), held = place, kWas = 1, photos: number[] = [], quiet = new Float32Array(QUIET * 4)
let front: (View['front'] & { path: Front; progress: () => number }) | null = null, turning: boolean | null = null
const later: { at: number; run: () => void }[] = []

/* What the pages want. The last one that asked gets it, and when it leaves, the one before it does. */
const wants: { key: object; picture: Picture }[] = []
const clear: Picture = { scene: 'bishop', at: 'room', ink: [0, 0] }
const wanted = () => wants.at(-1)?.picture ?? clear, inkOf = (p: Picture) => p.ink ?? ([1, 1] as [number, number])
let due = false
export function want(key: object, picture: Picture | null) {
  const i = wants.findIndex(w => w.key === key)
  if (picture) { if (i < 0) wants.push({ key, picture }); else wants[i] = { key, picture } } else if (i >= 0) wants.splice(i, 1)
  if (!due) { due = true; queueMicrotask(() => { due = false; if (!opening) go() }) } // A page that leaves and one that comes are one change.
}

/** Tells when the page or the room of the picture has another size. */
let sizes: ResizeObserver | null = null, roomy: Element | null = null
/** Words that lie near the ink, from the top of the page: the middle and half the size of each. */
function listen(p: Picture) {
  // Its room can change while the page keeps its height, for example when a line of news comes in under it.
  const room = roomOf(p) ?? null; if (room !== roomy) { if (roomy) sizes?.unobserve(roomy); roomy = room; if (room) sizes?.observe(room) }
  quiet = near(p)
}
function near(p: Picture) {
  const all = new Float32Array(QUIET * 4), part = (p.on && document.getElementById(p.on)) || document
  ;[...part.querySelectorAll('[data-quiet]')].slice(0, QUIET).forEach((el, i) => { const r = box(el); if (r) all.set([r.left + r.width / 2, r.top + r.height / 2 + scrollY, r.width / 2, r.height / 2], i * 4) })
  return all
}
/** The same, from the top of the sheet. */
const words = (all = quiet, y = top()) => all.map((v, i) => (i % 4 === 1 ? v - y : v))
/** The lines no ink gets past, from the top of the sheet. */
const rimOf = (at: Berth, y = top()): View['rim'] => [at.west, at.north - y, at.east, at.south - y]

/** The picture that was wanted last, how far the page was scrolled then, and what's to happen once the ink has drained. */
let was = clear, scrolled = 0, drained: (() => void) | null = null, washed: (() => void) | null = null
/** How fast the page scrolls, in screens a second, and when it was last looked at. */
const speed = { y: 0, at: 0, now: 0 }
/** The part of the page someone came to last, when that was, and whether they'd only just come to the one before it. */
let visit = { on: '', at: 0, brief: false }, passing = 0
/** Someone who only passes a part of the page gets no picture there. Scrolling from one part to the next is slower than that, so it never waits. */
function passes(on = '') {
  const now = performance.now(); if (on !== visit.on) visit = { on, at: now, brief: now - visit.at < 400 }
  return now - speed.at < 140 && speed.now > (visit.brief && now - visit.at < 400 ? 1 : 4)
}
/** Whether enough of a picture's room is on the screen to see it leave. */
const inView = (p: Picture) => { const r = box(roomOf(p)); return !!r && r.bottom > bar() + r.height * 0.2 && r.top < innerHeight - r.height * 0.2 }
/** Sends everything on its way to what's wanted now. */
function go(ms = 900) {
  const p = wanted(), before = was, part = p.at === 'room' && before.at === 'room' && p.on !== before.on && before !== clear && p !== clear
  clearTimeout(passing); passing = 0
  if (part && passes(p.on)) { passing = window.setTimeout(go, 50); return }
  was = p
  if (!water) return still(part ? before : undefined)
  drained = null
  // On a new page the old ink is still where it was on the screen.
  if (!part) { if (moor !== null) hold(); for (const k of ['y', 'north', 'south'] as const) way[k].by(scrollY - scrolled) }
  scrolled = scrollY; listen(p)
  // Between two pages the front washes the old ink away as it runs, so none of it lies behind the new words. The new ink comes in after it.
  if (front?.kind === 1 && way.left.now + way.right.now > 0.05) { washed = () => { way.left = new Way(0); way.right = new Way(0); arrive(p, ms) }; wake(); return }
  // The parts of a page are far from each other, so the ink doesn't travel from one to the next. Mostly the old picture has left with its words by now, and the new one begins at once. What's still in view of the old one drains first.
  if (part && way.left.now + way.right.now > 0.05) {
    if (inView(before)) { way.left.to(0, 200); way.right.to(0, 200); void lookOf(p.scene); wake(); drained = () => arrive(p, ms, true); return }
    way.left = new Way(0); way.right = new Way(0)
  }
  arrive(p, ms, part)
}
/** `soon`: the first of it has to be there while its words are still coming, so it starts where the ink is already near and comes quickly at first. */
function arrive(p: Picture, ms: number, soon = false) {
  const { place: at, moor: where } = berth(p), [left, right] = inkOf(p), s = p.says ?? 'both'
  // Where a page wants no ink, it only fades.
  if (!(left + right)) { way.left.to(0, 450); way.right.to(0, 450); way.whirl.to(0, 900); wake(); return }
  if (way.whirl.end && !p.works) hasten()
  way.whirl.to(p.works ? at.u * 24 : 0, p.works ? 500 : 900); // As fast as it's large.
  way.grain.to(grainOf(s), 900); wake()
  if (way.left.now + way.right.now < 0.05) {
    // Nothing is there yet, so nothing has to travel: the ink comes in where it belongs, as soon as its form is ready.
    way.left = new Way(0); way.right = new Way(0); pending = null; stand(at); moor = where; lay(live, moor)
    void lookOf(p.scene).then(l => { if (!water || wanted() !== p) return; look = l; way.k = new Way(1); kWas = 1; water.change(l, l); says = next = s; way.told = new Way(0); if (soon) { way.left = new Way(left * 0.1); way.right = new Way(right * 0.1) } way.left.to(left, 1300, soon ? swift : soft); way.right.to(right, 1300, soon ? swift : soft); wake() })
    return
  }
  for (const k of sides) way[k].to(at[k], ms, smooth)
  if (left !== way.left.end) way.left.to(left, 1300)
  if (right !== way.right.end) way.right.to(right, 1300)
  turnTo(p.scene); say(s)
}
/** From here on the sheet is held to the screen, and nothing on it moves by that. */
function hold() { moor = null; lay(live, null) }

/** From one form to the next. One that isn't finished hurries first, and only the last wish counts. */
function turnTo(to: Scene) {
  if (to === (pending ?? scene())) return
  if (way.k.moves) { if (!pending) way.k.hurry(0.35); pending = to === scene() ? null : to; return }
  void lookOf(to).then(l => { if (water && !way.k.moves && to !== scene()) change(l) })
}
function change(to: Look & { name: Scene }) { water!.change(look, to); look = to; way.k = new Way(0); way.k.to(1, 950); kWas = 0; hasten(); wake() }
/** New ink comes sooner for a while, so a picture finds its form again quickly. */
function hasten() { way.haste = new Way(1); way.haste.to(0, 3800) }
function say(s: Says) {
  if (s === next) return
  if (way.told.moves) says = next
  next = s; way.told = new Way(1); way.told.to(size().w / 2 + 260, 620); wake()
}

/* The clock runs while something moves. */
let until = 0, frame = 0, last = 0, paused = false
/** Whether there's ink on the screen. */
const seen = () => way.left.end + way.right.end > 0 && way.north.now < scrollY + innerHeight && way.south.now > scrollY
const flows = () => (!stopped() && seen()) || way.whirl.end > 0
function wake(ms = 4500) { until = Math.max(until, clock + ms); if (!frame && water && !paused && wish !== 'hold') { last = 0; frame = requestAnimationFrame(tick) } }
const changes = () => !!front || !!later.length || !!drained || !!passing || way.k.moves || sides.some(k => way[k].moves) || way.left.moves || way.right.moves || way.told.moves || way.grain.moves
function tick(now: number) {
  frame = 0
  if (!water || paused) return
  const gap = last ? now - last : 33 // The first picture after a rest is always drawn. If it waited for the next one, there would never be a next one.
  if (gap < 26 && !changes()) { frame = requestAnimationFrame(tick); return } // Slow water looks the same at half the pictures.
  last = now; advance(Math.min(gap, 50)); watch(gap)
  if (clock < until || flows() || changes()) frame = requestAnimationFrame(tick)
}

const inks = new Float32Array(72)
function paints() {
  const dark = night(), other = turning ?? !dark, modes = turning === null ? [dark, other] : [!turning, turning]
  modes.forEach((m, i) => { inks.set(colors(says, m), i * 36); inks.set(colors(next, m), i * 36 + 18) })
  return { inks, papers: modes.flatMap(m => (m ? paper.dark : paper.light)), night: modes.map(Number) as [number, number] }
}
/** Both count from the top of the page. */
const pointer = { x: -1e4, y: 0, vx: 0, vy: 0, at: 0 }, ring = { x: 0, y: 0, from: -1e4 }
const none = { kind: 0 as const, x: 0, y: 0, wide: 1, round: new Float32Array(ROUND) }

function advance(ms: number, seen = true) {
  clock += ms
  for (let i = later.findIndex(l => l.at <= clock); i >= 0; i = later.findIndex(l => l.at <= clock)) later.splice(i, 1)[0].run()
  if (drained && !way.left.moves && !way.right.moves) { const then = drained; drained = null; then() }
  if (pending && !way.k.moves) { const to = pending; pending = null; turnTo(to) }
  if (next !== says && !way.told.moves) { says = next; way.told = new Way(0) }
  // Once a picture stands where it belongs, it lies on the page and scrolls with it.
  if (moor === null && !changes() && !opening && way.left.now + way.right.now > 0) { const { moor: at } = berth(wanted()); if (at !== null) { moor = at; lay(live, at) } }
  held = place; place = standing()
  // It comes to rest slowly, not all at once.
  const pace = flows() || changes() ? 1 : between(0, (until - clock) / 1500, 1), k = way.k.now, turning = Math.sin(Math.PI * k), y = top(), on = ({ l, r, y: d, u }: Place) => ({ l, r, y: d - y, u })
  // Around a photo the ink goes round and round, much more slowly than while an engine is at work. Everywhere else it streams away from the form.
  const round = scene() === 'frame', whirl = Math.max(way.whirl.now, round ? 4 * place.u : 0)
  if (whirl > 1) photos = [...document.querySelectorAll('[data-photo]')].slice(0, 2).flatMap(el => { const r = el.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2 + scrollY - y, r.width / 2, r.height / 2] : [0, 0, 0, 0] })
  const fresh = clock - pointer.at < 90 && !stopped()
  if (pace > 0) water!.step((ms / 1000) * pace, {
    place: on(place), before: on(held), k, was: kWas, walls: !['voice', 'signature', 'face', 'loose', 'mist', 'frame'].includes(scene()),
    pointer: fresh ? [pointer.x, pointer.y - y, pointer.vx, pointer.vy] : [-1e4, 0, 0, 0], photos, whirl, stir: (round ? 1 : 2.2) * place.u + 20 * turning, seep: (round ? 0 : 3.5) + 4 * turning, haste: way.haste.now,
  }, grid().rounds)
  kWas = k; if (seen) show()
}
function show(it = water!) {
  const age = (clock - ring.from) / 650, k = way.k.now, y = top()
  it.show({ place: { ...place, y: place.y - y }, k, ink: [way.left.now, way.right.now], slide: [-16 * k, -14 * (1 - k)], grain: way.grain.now, rim: rimOf(place), fades: place.fades, quiet: words(), ...paints(), told: next === says ? 0 : way.told.now, ring: age < 1 ? [ring.x, ring.y - y, 5 + 40 * (1 - (1 - age) ** 3), 0.5 * (1 - age) ** 1.5] : [0, 0, 0, 0], front: front ? { ...front, round: front.path.at(front.progress()) } : none })
}

/*
 * Slow computers. Before the water shows, it draws a picture or two that nobody sees, and how long that takes says how fine the flow can be. While it runs, the time between two pictures is looked at about once a second: if they come too slowly, the flow gets coarser, and if they come far too slowly or it can't get any coarser, the still picture takes over.
 * That's for good, for as long as this tab is open.
 */
const grids: (Grid & { px: number })[] = [{ flow: 256, rounds: 20, px: 1.5 }, { flow: 208, rounds: 14, px: 1 }, { flow: 128, rounds: 8, px: 1 }]
const SMOOTH = 45, HOPELESS = 110, SLOW = 'bishop-slow'
let level = 0, gaps: number[] = [], slow = (() => { try { return !wish && sessionStorage.getItem(SLOW) === '1' } catch { return false } })()
const grid = () => grids[level]
function giveUp() { slow = true; try { sessionStorage.setItem(SLOW, '1') } catch { /* Not remembered. */ } }
function watch(gap: number) {
  if (wish || document.hidden) return
  gaps.push(gap); if (gaps.length < 2 || gaps.reduce((a, b) => a + b) < 900) return
  const usual = gaps.sort((a, b) => a - b)[(gaps.length - 1) >> 1]; gaps = []
  if (usual > HOPELESS || (usual > SMOOTH && level === grids.length - 1)) { giveUp(); end() } else if (usual > SMOOTH) { level++; fit() }
}
/** Whether this computer can draw the water well enough. It begins with a sixteenth of the picture, so even a computer that's far too slow isn't held up. The first one doesn't count, because everything is still being set up for it. Of the others, the quicker one of two does: the page itself may have been busy during the slower one. */
async function isQuick(made: Water) {
  const draw = async () => {
    while (document.hidden) await new Promise(r => document.addEventListener('visibilitychange', r, { once: true }))
    made.step(0.016, { place, before: held, k: 1, was: 1, walls: true, pointer: [-1e4, 0, 0, 0], photos, whirl: 0, stir: 5, seep: 1.2, haste: 0 }, grid().rounds); show(made)
    return made.took(400)
  }
  const { w, h } = size(); made.fit(w / 4, h / 4, 1, grids[2]); await draw()
  // Some browsers only say once in every picture that nothing is left to draw, so up to that much is taken off.
  const nothing = Math.min(await made.took(400), await made.took(400), 17), quicker = async () => Math.min(await draw(), await draw()) - nothing
  if ((await quicker()) > SMOOTH) return false
  for (; ; level++) {
    fit(made); const ms = await quicker()
    if (ms < 34) return true
    if (ms > HOPELESS || level === grids.length - 1) return ms < SMOOTH
  }
}
let fitted = ''
function fit(it = water!) { const { w, h } = size(), g = grid(); fitted = `${w} ${h}`; it.fit(w, h, Math.min(devicePixelRatio || 1, g.px), g) }

/** The still pictures that are done or being drawn, the last few of them: the one that shows, the ones before and after it on the page, and one from earlier. So the next one is mostly there at once. */
interface Still { image?: ImageData; done: Promise<unknown> }
const kept = new Map<string, Still>()
/** The ones that are worth drawing ahead right now. */
let ahead: string[] = []
/** What a still picture is made of, and a name for it. */
function sketch(p: Picture) {
  const { w, h } = size(), { place: at, moor: where } = berth(p), y = where ?? scrollY
  const key = JSON.stringify([p.scene, p.says, inkOf(p), at, where, night(), w, h], (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)) // From another scroll position, the same place can be a hair off.
  const draw = () => pool(w, h, Math.min(devicePixelRatio || 1, 2), { scene: p.scene, place: { ...at, y: at.y - y }, says: p.says ?? 'both', ink: inkOf(p), night: night(), rim: rimOf(at, y), fades: at.fades, quiet: words(near(p), y) }, () => flat.dataset.key === key || ahead.includes(key))
  return { key, where, draw }
}
function drawn({ key, draw }: ReturnType<typeof sketch>) {
  const it: Still = kept.get(key) ?? { done: draw().then(image => { if (image) it.image = image; else kept.delete(key) }) }
  kept.delete(key); kept.set(key, it); if (kept.size > 4) kept.delete(kept.keys().next().value!)
  return it
}
/** The still picture. It changes with a short blend, or at once for people who want less movement. `old`: the one before it, if that was in another part of the page. Once that's out of view, the new one doesn't wait for it. */
function still(old?: Picture) {
  const p = wanted(), it = sketch(p), { key, where } = it
  if (flat.dataset.key === key) return // It's there already, or on its way.
  const fades = !!flat.dataset.key && !calm() && turning === null && (old ? inView(old) : !kept.get(key)?.image)
  flat.dataset.key = key; ahead = []; listen(p); moor = where
  const show = async () => {
    const made = drawn(it); if (!made.image) await made.done
    if (!made.image || flat.dataset.key !== key) return
    put(flat, made.image); lay(flat, where); flat.classList.remove('is-changing')
    if (old && !calm()) flat.animate({ opacity: [0, 1] }, 160)
    if (water) kept.clear(); else void goAhead()
  }
  if (fades) { flat.classList.add('is-changing'); setTimeout(show, 140) } else void show()
}

/** Draws the pictures before and after this one, one at a time. Not while the water may still come, because that would hold up its trial. */
async function goAhead() {
  const p = wanted(), { key } = flat.dataset
  for (const b of p.beside ?? []) {
    await new Promise(r => setTimeout(r, 300)); if (flat.dataset.key !== key || trial !== 'over' || water) return
    const next = sketch({ ...p, ...b }); ahead.push(next.key); await drawn(next).done
  }
}

/** The water with everything it needs, or `null` if this computer can't draw it, or only slowly. */
async function prepared() {
  const made = await Water.on(live, !!wish)
  if (!made) return null
  const p = wanted(), [l] = await Promise.all([lookOf(p.scene), veil().then(i => made.over(i))]); look = l; made.change(l, l); stand(berth(p).place)
  way.left = new Way(1); way.right = new Way(1)
  if (wish || (await isQuick(made))) return made
  made.end(); giveUp(); return null
}
/** Lets the water flow, if the computer can. It starts from the still picture, so nothing jumps. */
let trial: 'before' | 'runs' | 'over' = 'before'
async function start() {
  if (water || trial === 'runs') return
  trial = 'runs'; const made = slow || calm() ? null : await prepared().catch(() => null); trial = 'over'
  if (!made || calm()) return void goAhead() // Someone may have asked for less movement in the meantime.
  const p = wanted(), l = await lookOf(p.scene)
  water = made; watchers.forEach(f => f()); look = l; says = next = p.says ?? 'both'; fit(); water.change(look, look)
  const { place: at, moor: where } = berth(p), [left, right] = inkOf(p)
  stand(at); moor = where; lay(live, moor); listen(p); was = p; scrolled = scrollY; gaps = []; kept.clear(); ahead = []
  way.left = new Way(left); way.right = new Way(right); way.k = new Way(1); way.grain = new Way(grainOf(says))
  show(); live.classList.add('is-on'); wake(); setTimeout(() => flat.classList.toggle('is-off', !!water), 450)
  live.addEventListener('webglcontextlost', e => { e.preventDefault(); end() }, { once: true })
  if (wanted() !== p) go(1)
  // The other forms are worked out one by one, whenever there's nothing else to do.
  const rest = Object.keys(shapes) as Scene[], idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)), one = () => { const s = rest.shift(); if (s && water) void lookOf(s).then(l => { water?.ready(l); idle(one) }) }
  idle(one)
}
/** Back to the still picture: the graphics card went away, or it's too slow. */
function end() {
  if (!water) return
  water = null; watchers.forEach(f => f()); cancelAnimationFrame(frame); frame = 0; drained = washed = null; later.splice(0).forEach(l => l.run()); opening = false; front = null
  flat.dataset.key = ''; flat.classList.remove('is-off'); still(); const old = live; old.classList.remove('is-on'); setTimeout(() => old.remove(), 400); live = sheet(); layer.append(live)
}

let opening = false
/** The opening: the loose ink from both sides runs together, and then the bishop opens up in it, clear. After that `then` puts the words there. Gives back a way to skip the rest. */
export function open(then: () => void) {
  if (!water) { then(); return () => {} }
  const done = () => { clearTimeout(latest); later.length = 0; opening = false; go(500); then() }, { place: at } = berth(wanted())
  opening = true; later.length = 0; was = wanted(); listen(was); if (moor !== null) hold()
  for (const k of sides) way[k].to(at[k], 1500, smooth)
  way.left.to(1, 500); way.right.to(1, 500); turnTo('mist'); say('both'); wake(6000)
  // The water's own time falls behind on a slow computer, but the words come at most this late.
  const latest = wish === 'hold' ? 0 : window.setTimeout(() => { if (opening) done() }, 3000)
  later.push({ at: clock + 1150, run: () => turnTo('bishop') }, { at: clock + 2100, run: done })
  return () => { if (opening) done() }
}

/** An ink front over the whole page, from where someone pressed. Gives back the lines that cut the old page and the new one, for each moment, and a way to start it. Without the water there's none. */
export function sweep(kind: 1 | 2, x: number, y: number, ms: number) {
  if (!water || paused || document.hidden) return null
  const { w, h } = size(), wide = kind === 1 ? between(46, w * 0.036, 84) : 20, path = spread(x, y, w, h, wide), n = Math.round(ms / 28), rim = (top: number) => `M-9 ${top - 9}H${w + 20}V${top + h + 20}H-9Z`
  const rounds = Array.from({ length: n + 1 }, (_, i) => path.at(i / n)), stop = () => { front = null; turning = null; const then = washed; washed = null; then?.(); wake() }
  return {
    /** The page itself starts above the screen when it's scrolled, so its line moves down by that much. */
    fresh: (scrolled: number) => rounds.map(r => `path("${line(path, r, -wide, scrolled)}")`), old: (scrolled: number) => rounds.map(r => `path(evenodd, "${rim(scrolled)}${line(path, r, wide * 0.92, scrolled)}")`),
    /** Has to run before the page changes its mode, so the water knows which one it comes from. */ ready() { if (kind === 2) turning = !night(); if (moor !== null) hold(); front = { kind, x, y, wide, round: none.round, path, progress: () => 0 }; wake(ms + 2500) },
    play(progress: () => number) { if (front) front.progress = progress; wake(ms + 2500) },
    stop,
  }
}

/** Behind a window that covers everything, nothing has to move. */
export function pause(v: boolean) { paused = v; if (!v) wake() }
/** After a change between light and dark. */
export function recolor() { if (water) wake(); else still() }

/** The page has moved or changed its size, or words came in: the picture goes along at once. */
function follow() {
  const p = wanted()
  if (passing) return
  if (!water) return still()
  if (opening || drained || washed || !(way.left.end + way.right.end)) return
  const { place: at, moor: where } = berth(p), from = Object.fromEntries(sides.map(k => [k, way[k].end])) as unknown as Berth
  listen(p)
  if (sides.every(k => Math.abs(at[k] - from[k]) < 0.5)) return
  // On its way somewhere, it only gets another goal.
  if (sides.some(k => way[k].moves)) for (const k of sides) way[k].to(at[k], 500); else { stand(at); if (moor !== null) { moor = where; lay(live, moor) } }
  wake()
}

export function begin() {
  layer.append(flat, live); document.body.prepend(layer); still()
  const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 60)); idle(() => void start(), { timeout: 400 })
  let asked = 0
  const soon = () => { asked ||= requestAnimationFrame(() => { asked = 0; const { w, h } = size(); if (water && fitted !== `${w} ${h}`) { fit(); if (way.left.now + way.right.now > 0) show() } follow() }) }
  addEventListener('resize', soon)
  // The room for the scroll bar can come and go without the window changing.
  sizes = new ResizeObserver(soon); sizes.observe(root); sizes.observe(document.getElementById('root')!)
  // Photos that stay in view take their ink along.
  addEventListener('scroll', () => {
    const now = performance.now(), gap = now - speed.at // Over a few pictures of the screen, because they don't come evenly.
    if (gap > 60) Object.assign(speed, { y: scrollY, at: now, now: gap > 200 ? 0 : (Math.abs(scrollY - speed.y) / innerHeight / gap) * 1000 })
    scrolled = scrollY; if (was.at !== 'room') soon()
    if (water && !frame && !stopped() && seen()) wake(0)
  }, { passive: true })
  addEventListener('pointermove', e => {
    const now = performance.now(), gap = between(4, now - (pointer.at || now - 16), 80), fresh = now - seenAt < 120, y = e.clientY + scrollY
    pointer.vx = fresh ? between(-900, ((e.clientX - pointer.x) / gap) * 1000, 900) : 0; pointer.vy = fresh ? between(-900, ((y - pointer.y) / gap) * 1000, 900) : 0
    pointer.x = e.clientX; pointer.y = y; pointer.at = clock; seenAt = now
    if (water && !stopped() && way.left.now + way.right.now > 0.05) wake(2600)
  }, { passive: true })
  addEventListener('pointerdown', e => { if (water && !stopped()) { Object.assign(ring, { x: e.clientX, y: e.clientY + scrollY, from: clock }); wake(700) } }, { passive: true })
  onCalm(() => (calm() ? end() : void start())); onStill(() => { if (stopped()) until = clock + 900; wake(900) })
  if (import.meta.env.MODE !== 'server') Object.assign(window, { water: { /** Lets this much time pass at once. */ run(ms: number, step = 33) { for (let t = 0; t < ms && water; t += step) advance(step, t + step >= ms); water?.done() }, /** Shows a picture that no page asked for. */ want: (picture: Picture | null) => want(root, picture), place: () => place, get on() { return !!water } } })
}
let seenAt = 0
