import { followed, move } from '../lib/motion'
import { inside, route, SQUARE, spotOf, Way, type Spot, type Square } from './board'
import { invert, lens, looking, program, times, type Program } from './gl'
import { GROUND } from './light'
import { looks, tones, type Look, type Tone } from './looks'
import { roomFrag, roomVert, SHADOWS, solidFrag, solidVert } from './shade'
import { stands } from './squares'
import { things, UNITS, wide, type ThingName } from './things'

/** Where the bishop is seen on a page, in the page's pixels. */
export interface View {
  /** The middle of its foot, and how tall it is there. */
  x: number; foot: number; tall: number
  /** How steeply someone looks down at the board: 0 is along it, 1 is halfway down. */
  rise?: number
  /** The board goes over into the wall between these two places, so words can stand there: so many of the bishop's heights to the left of it. */
  calm?: [from: number, to: number]
}
export interface Scene extends View {
  /** The bishop's square. A new one makes it move there. */
  at: Square
  /** How an answer lights it. */
  tone?: Tone
  /** How much light there is: 1 usually, less before someone has signed in. */
  light?: number
  /** Where the bar of light is that passes over photos while an engine works, in the page's pixels. */
  scan?: number | null
  /** The pieces of the groups are on the board. */
  groups?: boolean
  /** What's on the page's square if the bishop can't be: a piece that's in its way, the bishop on its side, or nothing at all. */
  instead?: 'pawn' | 'lying' | 'nothing'
  /** Nothing moves by itself: on a check, only an engine at work does. */
  rests?: boolean
  /** The bishop without the board, or the board without the wall behind it. Only for small pictures. */
  alone?: 'piece' | 'board'
}
/** Somewhere on the way through the start page: between two squares, with the camera looking a little to one side of the bishop. */
export interface Between { from: Square; to: Square; /** How far it has got, from 0 to 1. */ gone: number; beside: Spot; view: View }

/** Numbers that go to a goal the way a hand would move something: they set off gently and arrive gently, also when the goal changes on the way. */
class Slow {
  now: number[]; to: number[]; speed: number[]
  constructor(at: number[], private quick: number) { this.now = [...at]; this.to = [...at]; this.speed = at.map(() => 0) }
  set(...at: number[]) { this.now = [...at]; this.to = [...at]; this.speed.fill(0) }
  /** Something else moves it for now. It goes on from there with the speed it has got. */
  put(at: number[], dt: number) { this.speed = at.map((v, i) => (dt > 0 ? (v - this.now[i]) / dt : 0)); this.now = at }
  /** Whether it's still on its way. */
  step(dt: number, close = 1e-3) {
    let busy = false
    this.now.forEach((v, i) => { const x = v - this.to[i], w = this.quick, c = this.speed[i] + w * x, e = Math.exp(-w * dt); this.now[i] = this.to[i] + (x + c * dt) * e; this.speed[i] = (this.speed[i] - w * c * dt) * e; if (Math.abs(this.now[i] - this.to[i]) > close || Math.abs(this.speed[i]) > close * 4) busy = true; else { this.now[i] = this.to[i]; this.speed[i] = 0 } })
    return busy
  }
}
const ramp = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const blend = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const weights = (h: Tone) => tones.map(x => +(x === h))

/** A move, from the first push to the soft landing: the hand is quick to set off, and the camera a little slower than the hand. */
const pushed = (u: number) => 1 - (1 - u) ** 3.2 * (1 + 3.2 * u)
/** How far the bishop gets ahead of the camera at most, and how long a move takes: a little longer when it goes far. */
const AHEAD = 9, lasts = (length: number, turns: number) => (length < 0.01 ? 0.5 : Math.min(0.85, 0.63 + 0.025 * (length / SQUARE / Math.SQRT2) + 0.05 * turns))
interface Trip { way: Way; u: number; time: number; aside: [number[], number[]]; view: [number[], number[]]; push: [number[], number[], number[]] }

/** The camera stands low and looks straight ahead, and the lens is moved instead: that's how upright things stay upright, and the outline stays the one of the logo. It's this many window heights away. */
const LENS = 1.78, RISE = 0.17
interface Loaded { vao: WebGLVertexArrayObject; low: number; solid: number; count: number; bake: WebGLTexture; map: WebGLTexture; picture: WebGLTexture | null; size: [number, number] }
interface Mark { at: Spot; k: number; to: number }

/** Without words beside the bishop, the board goes on to the left edge of every window. */
const OPEN = [2.8, 2.6]

/** One drawing surface for the whole site. It only draws when something changes. */
export class Stage {
  private gl: WebGL2RenderingContext; private solid: Program; private room: Program; private full: WebGLVertexArrayObject; private loaded = new Map<ThingName, Loaded>(); private loading = new Set<ThingName>()
  /** The bishop on the board, where the camera looks beside it, and where that is on the page. */
  private bishop = new Slow([0, 0], 17); private aside = new Slow([0, 0], 12); private view = new Slow([0, 0, 1, RISE], 9); private free = new Slow(OPEN, 9); private trip: Trip | null = null; private marks: Mark[] = []
  private side: Slow; private tone = new Slow(weights('plain'), 9); private light = new Slow([1], 4.5); private bar = new Slow([0], 10); private hand = new Slow([0, 0], 4); private lean = new Slow([0, 0], 15); private veil = new Slow([0], 14)
  private scanAt = 0; private W = 1; private H = 1; private frame = 0; private last = 0; private slow = 0; private scale = 1; private shown = false; private idleUntil = 0; private ready = false; private dead = false; private wants: Scene | null = null; private next: ThingName[] = []; private night: number | null = null
  /** How many triangles and draw calls the last picture took. */
  spent = { triangles: 0, calls: 0, frames: 0 }
  constructor(private canvas: HTMLCanvasElement, private art: (name: ThingName) => { bake: string; map: string; picture?: () => Promise<TexImageSource> }, private opts: { /** Pictures of dark and of light marble. */ stone: [dark: string, light: string]; dark: boolean; still: boolean; calm: () => boolean; onLive: (live: boolean, over?: boolean) => void; /** It draws too slowly on this computer, and stops for good. */ onSlow?: () => void; /** Nobody checks whether it's fast enough. */ trust?: boolean; /** The color of the wall while someone walks around the board, for the page to follow. `null` once they've arrived. */ onRoom?: (color: string | null) => void; /** Tests say when time goes on. */ byHand?: boolean }) {
    const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !opts.trust })
    if (!gl) throw new Error('no WebGL 2, or none that a graphics card draws')
    if (!opts.trust && drawnByProcessor(gl)) { gl.getExtension('WEBGL_lose_context')?.loseContext(); throw new Error('no graphics card') }
    this.gl = gl; this.side = new Slow([+opts.dark], 5.2)
    this.solid = program(gl, solidVert, solidFrag); this.room = program(gl, roomVert, roomFrag)
    this.full = gl.createVertexArray(); gl.bindVertexArray(this.full); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.behind = this.texture(gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR); this.mirror = { frame: gl.createFramebuffer(), picture: this.texture(gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR), depth: gl.createRenderbuffer(), size: '' }; this.signs = this.letters()
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.end() })
    this.quarry(); this.compiled()
  }
  /** Waits for the shaders without holding anything up, if the browser can tell when they're done. */
  private compiled() {
    const { gl } = this, ask = gl.getExtension('KHR_parallel_shader_compile'), done = () => !ask || [this.solid, this.room].every(p => gl.getProgramParameter(p.p, ask.COMPLETION_STATUS_KHR))
    const look = () => { if (this.dead) return; if (!done()) { setTimeout(look, 16); return } try { this.solid.check(); this.room.check() } catch (e) { console.warn(e); this.end(); return } this.ready = true; this.again() }
    look()
  }
  private texture(large: number, small = large) {
    const { gl } = this, t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, large], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  /** The letters and numbers for the frame of the board, in the site's own typeface. */
  private letters() {
    const { gl } = this, t = this.texture(gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR), sharp = gl.getExtension('EXT_texture_filter_anisotropic'), c = document.createElement('canvas'), g = c.getContext('2d')!, S = 128
    c.width = c.height = 4 * S
    const write = () => {
      if (this.dead) return
      g.fillStyle = '#000'; g.fillRect(0, 0, 4 * S, 4 * S); g.fillStyle = '#fff'; g.font = `600 ${S * 0.68}px "Hanken Grotesk", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
      ;[...'abcdefgh12345678'].forEach((x, i) => { const m = g.measureText(x); g.fillText(x, ((i % 4) + 0.5) * S, (((i / 4) | 0) + 0.5) * S + (+x ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : S * 0.04)) })
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
      this.again()
    }
    write(); document.fonts?.load(`600 ${S}px "Hanken Grotesk"`).then(write, () => {})
    return t
  }
  /** The two kinds of marble. Until they're there the squares have one even color. */
  private async quarry() {
    const { gl } = this, sharp = gl.getExtension('EXT_texture_filter_anisotropic'), two = await Promise.all(this.opts.stone.map(async src => { const i = new Image(); i.src = src; await i.decode(); return i })).catch(() => null)
    if (!two || this.dead) return
    const t = gl.createTexture(), kind = gl.TEXTURE_2D_ARRAY, n = two[0].naturalWidth
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(kind, t); gl.texStorage3D(kind, Math.floor(Math.log2(n)) + 1, gl.SRGB8_ALPHA8, n, n, 2)
    two.forEach((i, k) => gl.texSubImage3D(kind, 0, 0, 0, k, n, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, i)); gl.generateMipmap(kind)
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (sharp) gl.texParameterf(kind, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
    this.stone = t; this.again()
  }
  private stone: WebGLTexture | null = null; private signs: WebGLTexture; private behind: WebGLTexture; private mirror: { frame: WebGLFramebuffer; picture: WebGLTexture; depth: WebGLRenderbuffer; size: string }
  end() { if (this.dead) return; this.dead = true; cancelAnimationFrame(this.frame); this.opts.onRoom?.(null); this.opts.onLive(false, true) }
  /** Whether this computer draws fast enough: null until it has been tried. */
  private fit: boolean | null = null; private trying = false
  /** Draws a few small pictures that nobody sees, and takes the time of each. A slow computer is found out with a small part of the work, before a large picture could hold up the page. The best time counts, because the page can be busy with something else, and the first picture always takes longer. */
  private async trial() {
    if (this.trying) return
    this.trying = true
    for (const [scale, most] of [[1 / 8, 40], [1 / 3, 30]] as const) {
      let best = Infinity
      for (let i = 0; i < 4 && best > most; i++) { const from = performance.now(); this.draw(scale); best = Math.min(best, (await this.drawn(from)) - from); if (this.dead) return; if (best > 300) break }
      if (best > most) { this.opts.onSlow?.(); this.end(); return }
    }
    this.fit = true; this.last = 0; this.again()
  }
  /** Waits until the picture is really there, without holding up the page, and says when that was. After a third of a second nobody needs to know more. */
  private drawn(from: number) {
    const { gl } = this, sign = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!
    gl.flush()
    return new Promise<number>(done => { const look = () => { const now = performance.now(); if (this.dead || now - from > 350 || gl.getSyncParameter(sign, gl.SYNC_STATUS) === gl.SIGNALED) { gl.deleteSync(sign); done(now) } else setTimeout(look, 3) }; setTimeout(look) })
  }
  /** Frees everything. */
  close() { this.end(); this.gl.getExtension('WEBGL_lose_context')?.loseContext() }

  /** Shows a scene. If the bishop's square is another one, it goes there. */
  show(s: Scene | null, spot: Between | null = null) {
    const first = !this.shown, { calm } = this.opts
    this.wants = s
    if (!s) { this.veil.to = [1]; if (calm() || !this.live) this.hide(); this.again(); return }
    this.shown = true
    // The first picture takes the place of a still one, so it's there at once. After a page without a board the light comes up.
    if (first) this.veil.set(this.live === null || calm() ? 0 : 1)
    this.veil.to = [0]
    const now = first || calm(), v = spot?.view ?? s, [place, beside] = spot ? [this.between(spot), spot.beside] : this.placed(s)
    if (this.gone) { this.view.set(v.x, v.foot, v.tall, v.rise ?? RISE); this.free.set(...(v.calm ?? OPEN)); this.aside.set(...beside) }
    const goal: [Slow, number[]][] = [[this.tone, weights(s.tone ?? 'plain')], [this.light, [s.light ?? 1]], [this.bar, [+(s.scan != null)]], [this.free, v.calm ?? OPEN]]
    for (const [slow, to] of goal) if (now) slow.set(...to); else slow.to = to
    if (s.scan != null) this.scanAt = s.scan
    this.goTo(place, beside, v, now)
    this.away.to = [+(!!s.instead && s.instead !== 'pawn')]; if (now) this.away.set(...this.away.to)
    if (s.instead && s.instead !== 'nothing') { const at = spotOf(s.at), g = this.guest; if (g?.name !== s.instead || Math.hypot(g.at[0] - at[0], g.at[1] - at[1]) > 0.01) this.guest = { name: s.instead, at, by: place, veil: new Slow([1], 11) }; this.load(s.instead) }
    if (this.gone && this.trip) this.trip.u = -0.1 // It waits a moment, until the sheet of paper has let go of the board.
    this.gone = false; this.pieces(); this.idleUntil = performance.now() + 40_000; this.again()
  }
  /** Where the bishop stands, and where the camera looks beside it. If something is in its way, that's on the page's square, and the bishop is a step behind. */
  private placed({ at, instead }: Scene): [Spot, Spot] {
    const p = spotOf(at)
    if (instead !== 'pawn') return [p, [0, 0]]
    const [x, z] = [[1, -1], [-1, -1], [1, 1], [-1, 1]].map(d => d.map(v => v * SQUARE)).find(d => inside([p[0] + d[0], p[1] + d[1]]))!
    return [[p[0] + x, p[1] + z], [-0.53 * x, Math.max(0, -z)]]
  }
  private between({ from, to, gone }: Between): Spot { const w = new Way(route(spotOf(from), spotOf(to))); return w.spot(w.length * gone) }
  /** Goes along with someone who scrolls. */
  follow(spot: Between) {
    const { beside, view: v, from, to, gone } = spot, at = this.between(spot)
    if (this.trip && Math.hypot(this.bishop.to[0] - at[0], this.bishop.to[1] - at[1]) > 0.5) this.trip = null // It was on its way to somewhere else.
    if (this.opts.calm()) { this.goTo(at, beside, v, true) } else { this.bishop.to = at; this.aside.to = beside; this.view.to = [v.x, v.foot, v.tall, v.rise ?? RISE]; this.free.to = v.calm ?? OPEN }
    this.marks = from === to ? [] : [{ at: spotOf(from), k: 0.55 * ramp(gone, 0, 0.5), to: 0.55 }, { at: spotOf(to), k: ramp(gone, 0.4, 1), to: 1 }]
    this.pieces(); this.idleUntil = performance.now() + 40_000; this.again()
  }
  private goTo(at: Spot, beside: number[], v: View, now: boolean) {
    const view = [v.x, v.foot, v.tall, v.rise ?? RISE], { bishop, aside } = this, still = Math.hypot(bishop.to[0] - at[0], bishop.to[1] - at[1]) < 0.01
    if (now) { move.ms = 500; this.trip = null; if (!still && this.live) this.mark(at); bishop.set(...at); aside.set(...beside); this.view.set(...view); this.marks.forEach(m => { m.k = m.to }); return }
    if (still && [...this.view.to, ...aside.to].every((x, i) => Math.abs(x - [...view, ...beside][i]) < 0.01)) return
    if (!still) this.mark(at)
    const spots = still ? [bishop.now as Spot, at] : route(bishop.now as Spot, at), way = new Way(spots)
    this.trip = { way, u: 0, time: lasts(way.length, spots.length - 2), aside: [[...aside.now], beside], view: [[...this.view.now], view], push: [[...bishop.speed], [...aside.speed], [...this.view.speed]] }
    bishop.to = at; aside.to = beside; this.view.to = view; move.ms = this.trip.time * 1000
  }
  /** The last move shows on the board: where the bishop came from, and where it is now. */
  private mark(at: Spot) {
    const from = this.marks.find(m => m.to === 1) ?? { at: [...this.bishop.now] as Spot, k: 0, to: 0 }
    this.marks = [...this.marks.filter(m => m !== from).slice(-1).map(m => ({ ...m, to: 0 })), { ...from, to: 0.55 }, { at, k: 0, to: 1 }]
  }
  private hide() { this.shown = false; this.live = false; this.opts.onLive(false) }
  /** Whether the picture on the screen is a drawn one. `null` until the first one. */
  live: boolean | null = null
  /** Walks to the other side of the board. */
  walk(dark: boolean) { this.side.to = [+dark]; if (this.opts.calm() || !this.shown) this.side.set(+dark); this.again() }
  walking = (dark: boolean) => this.side.to[0] === +dark
  /** Stops or starts what moves by itself. */
  rest(still: boolean) { this.opts.still = still; this.idleUntil = performance.now() + 40_000; this.again() }
  /** The camera goes along with the pointer a little: -1 is the left or lower edge of the window, 1 the other one. */
  point(x: number, y: number) { if (this.opts.calm()) return; this.hand.to = [x, y]; this.again() }
  size(w: number, h: number) { this.W = w; this.H = h; this.again() }
  /** Holds time still, for pictures of a moment. Whoever holds it says when it goes on, with `move`. */
  hold(on: boolean) { this.opts.byHand = on; if (!on) this.wake() }
  /** Goes with a page that has been scrolled, so what's on the board stays where it is in the window. If the page has been scrolled so far that it's out of sight, the next one shows it from where it belongs there at once. */
  shift(y: number) { this.view.now[1] += y; if (this.trip) this.trip.view[0][1] += y; this.gone = this.view.now[1] < this.H * 0.06 }
  private gone = false

  /** Which pieces are to be seen now. They're made when the bishop comes close, and the rest while nobody waits for anything. */
  private pieces() {
    const { bishop, wants } = this, far = ([x, z]: Spot) => Math.hypot(x - bishop.to[0], z - bishop.to[1]), near = wants?.groups ? [...this.others].sort((a, b) => far(a.by) - far(b.by)) : []
    this.load('bishop')
    for (const { name, by } of near) if (far(by) < SQUARE * 3) this.load(name)
    this.next = [...new Set(near.map(p => p.name))].filter(name => !this.loaded.has(name) && !this.loading.has(name)); this.ahead()
  }
  private waiting = false
  private ahead() {
    if (this.waiting || !this.next.length || this.opts.byHand) return
    this.waiting = true
    const go = async () => { this.waiting = false; const name = this.next.shift(); if (!name || this.dead) return; await this.load(name); this.ahead() }
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 400)
  }
  private async load(name: ThingName) {
    if (this.loading.has(name)) return
    this.loading.add(name)
    const { gl } = this, { bake, map, picture } = this.art(name), pics = await Promise.all([...[bake, map].map(async src => { const i = new Image(); i.src = src; await i.decode(); return i }), picture?.()]).catch(() => null)
    if (!pics || this.dead) return
    const s = things[name](), { low, solid } = s.settle(), data = new Float32Array(s.count * 11), vao = gl.createVertexArray(), cols = wide(s)
    for (let i = 0; i < s.count; i++) { for (let k = 0; k < 3; k++) { data[i * 11 + k] = s.at[i * 3 + k]; data[i * 11 + 3 + k] = s.up[i * 3 + k] } for (let k = 0; k < 5; k++) data[i * 11 + 6 + k] = s.more[i * 5 + k] }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    ;[[0, 3, 0], [1, 4, 12], [2, 4, 28]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o) })
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(s.faces), gl.STATIC_DRAW); gl.bindVertexArray(null)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    const got = this.texture(gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, pics[0]!)
    const fall = this.texture(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GROUND.size, GROUND.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, together(pics[1] as HTMLImageElement))
    let photo: WebGLTexture | null = null
    if (pics[2]) { photo = this.texture(gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pics[2]); gl.generateMipmap(gl.TEXTURE_2D) }
    this.loaded.set(name, { vao, low, solid, count: s.faces.length, bake: got, map: fall, picture: photo, size: [cols, Math.ceil(s.count / cols)] }); this.again()
  }

  private again() { if (!this.frame && !this.dead && !this.opts.byHand && !document.hidden) this.frame = requestAnimationFrame(this.tick) }
  /** Someone comes back to this tab. */
  wake() { this.last = 0; this.idleUntil = performance.now() + 40_000; this.again() }
  private tick = (at: number) => {
    this.frame = 0
    if (this.opts.byHand) return
    const dt = this.last ? (at - this.last) / 1000 : 0.016
    this.last = at
    if (this.shown && this.live) this.judge(dt)
    if (this.dead) return
    if (this.move(Math.min(dt, 0.1))) { this.again(); return }
    this.last = 0
    if (this.rough) { this.rough = false; this.draw() } // Once nothing moves, there's time for a sharp picture.
  }
  /** A computer that can't keep up for half a second gets a smaller picture, then an even smaller one, and in the end the still pictures. If every picture takes ages, three of them are enough for that. One that's late by itself changes nothing. */
  private judge(dt: number) {
    if (this.opts.trust) return
    this.late += ((dt > 0.036 ? 1 : 0) - this.late) * Math.min(0.4, 1 - Math.exp(-dt / 0.35))
    if (this.late < 0.75) return
    this.late = 0; this.slow += dt > 0.15 ? 3 : 1; this.scale = [1, 0.75, 0.5][this.slow] ?? 0.5
    if (this.slow > 2) { this.opts.onSlow?.(); this.end() }
  }
  private late = 0; private rough = false
  /** Whether everything a picture needs is there. */
  get complete() { return this.ready && !!this.stone && this.loaded.has('bishop') && (!this.guest || this.loaded.has(this.guest.name)) }
  /** Goes on in time and draws. Says whether there's more to come. */
  move(dt: number, draw = true) {
    if (!this.shown || !this.ready || this.dead) return false
    if (!this.fit && !this.opts.trust && !this.opts.byHand) { if (this.loaded.has('bishop')) void this.trial(); return false }
    const own = !this.opts.still && !this.opts.calm() && this.slow < 2 && !!this.wants && !this.wants.rests, idle = own && performance.now() < this.idleUntil
    this.swing += idle ? dt : 0
    const going = this.travel(dt), busy = [this.side.step(dt), this.tone.step(dt), this.light.step(dt), this.bar.step(dt), this.hand.step(dt), this.lean.step(dt), this.free.step(dt), this.veil.step(dt), this.away.step(dt), ...this.fades(dt)].some(Boolean) || going
    if (!this.wants && this.veil.now[0] >= 0.999) { this.hide(); return false }
    const more = busy || idle || this.scanning
    if (draw && this.loaded.has('bishop')) { this.rough = more && this.scale < 1; this.draw(); if (!this.live) { this.live = true; this.opts.onLive(true) } }
    return more
  }
  private travel(dt: number) {
    const { trip: t, bishop, aside, view } = this
    if (t) {
      t.u = Math.min(1, t.u + dt / t.time)
      const { way } = t, u = Math.max(0, t.u), go = pushed(u), after = followed(u), ahead = Math.min(1, AHEAD / (0.24 * way.length || 1)) * way.length * (go - after), left = t.time * u * (1 - u) ** 3, on = (at: number[], push: number[]) => at.map((v, i) => v + push[i] * left)
      const at = way.spot(way.length * go), seen = way.spot(way.length * go - ahead, 14), [a, b] = t.view
      bishop.put(on(at, t.push[0]), dt)
      aside.put(on(blend(t.aside[0], t.aside[1], after).map((v, i) => v + seen[i] - at[i]), t.push[1]), dt)
      const v = blend(a, b, after); v[2] = a[2] * (b[2] / a[2]) ** after; view.put(on(v, t.push[2]), dt)
      if (u === 1) { this.trip = null; bishop.speed.fill(0); aside.speed.fill(0); view.speed.fill(0); bishop.now = [...bishop.to]; if (!still(aside)) aside.now = [...aside.to]; view.now = [...view.to] }
    }
    const [x, z] = bishop.speed, fast = Math.hypot(x, z), k = fast ? (0.045 * Math.min(1, fast / 90)) / fast : 0
    this.lean.to = [x * k, z * k]
    let fading = false
    for (const m of this.marks) { const d = m.to - m.k; if (Math.abs(d) > 0.004) { m.k += d * (1 - Math.exp(-7 * dt)); fading = true } else m.k = m.to }
    if (t) return true
    return [bishop.step(dt, 0.003), aside.step(dt, 0.003), view.step(dt, 0.02)].some(Boolean) || fading
  }
  /** Pieces come out of the haze when the bishop gets close, and go back into it. One that it only passes on its way stays there. */
  private fades(dt: number) {
    const { now, to } = this.bishop, { guest, wants } = this
    return [...this.others, ...(guest ? [guest] : [])].map(o => { const { name, by, veil } = o; veil.to = [(o === guest ? wants?.instead === name : wants?.groups) && this.loaded.has(name) ? ramp(Math.max(Math.hypot(by[0] - now[0], by[1] - now[1]), Math.hypot(by[0] - to[0], by[1] - to[1])), SQUARE * 0.35, SQUARE * 1.35) : 1]; if (this.opts.calm()) veil.set(...veil.to); return veil.step(dt) })
  }
  /** Something that's only there for the page that's open, and the bishop itself where it's missing. */
  private guest: { name: ThingName; at: Spot; by: Spot; veil: Slow } | null = null; private away = new Slow([0], 13)
  private others = stands.map(({ name, at, by }) => ({ name, at: spotOf(at), by: spotOf(by), veil: new Slow([1], 11) })); private swing = 0
  get scanning() { return this.bar.now[0] > 0.01 }
  /** Moves the bar of light without waiting for the page. */
  scan(x: number) { this.scanAt = x; this.again() }

  private draw(scale = this.rough ? this.scale : 1) {
    const { gl, W, H, canvas } = this, dpr = Math.min(1.5, Math.max(1.3, devicePixelRatio || 1)) * scale, fit = Math.min(1, Math.sqrt(5.6e6 / (W * H * dpr * dpr))), w = Math.round(W * dpr * fit), h = Math.round(H * dpr * fit)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const [white, black] = looks, s = this.side.now[0], half = +(s >= 0.5), sign = half ? -1 : 1, m = ramp(s, 0.36, 0.64), on = half ? ramp(s, 0.58, 0.96) : 1 - ramp(s, 0.04, 0.42), edge = half ? ramp(s, 0.62, 0.95) : 1 - ramp(s, 0.05, 0.38), look = looks[half]
    if (m !== this.night) { this.night = m; this.opts.onRoom?.(m > 0 && m < 1 ? `rgb(${blend(white.room, black.room, m).map(v => (255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)).toFixed(1)).join()})` : null) }
    const mix = (get: (l: Look) => number[]) => blend(get(white), get(black), m), lamp = (get: (l: Look) => number[], much = 1) => get(look).map(v => v * on * much)
    // The camera stands in front of the bishop and goes around it: a little with the pointer, and all the way when someone changes sides.
    const [x, foot, tall, rise] = this.view.now, [ax, az] = this.aside.now, [bx, bz] = this.bishop.now, sway = Math.sin(this.swing * 0.35) * 0.012 + this.hand.now[0] * 0.03, turn = s * Math.PI + sway
    const unit = tall / UNITS, away = (LENS * H) / unit, eyes = away * (rise + this.hand.now[1] * 0.012), [sin, cos] = [Math.sin(turn), Math.cos(turn)], eye = [cos * ax + sin * (az + away), eyes, -sin * ax + cos * (az + away)], ahead = [-sin, -cos]
    const t = 1 / (2 * LENS), shift: [number, number] = [(2 * x) / W - 1, 1 - (2 * (foot - away * rise * unit)) / H], see = times(lens(t, (t * W) / H, 5, 500, shift), looking(eye, [eye[0] + ahead[0], eyes, eye[2] + ahead[1]]))
    const deep = away / Math.max(1, away + az), mid = [(2 * (x - ax * unit * deep)) / W - 1, shift[1] - (2 * (eyes - UNITS * 0.6) * unit * deep) / H], big = (tall * deep) / H
    const light = this.light.now[0], veil = this.veil.now[0], tone = this.tone.now, among = (get: (l: Look, k: Tone) => number[]) => tones.reduce((sum, k, i) => sum.map((v, q) => v + mix(l => get(l, k))[q] * tone[i]), [0, 0, 0, 0]), rim = among((l, k) => l.rim[k]), glow = among((l, k) => l.glow[k])
    glow.splice(0, 3, ...glow.slice(0, 3).map(v => v / Math.max(1e-3, 1 - tone[0]))) // The plain light has no color of its own.
    const around = mix(l => l.around), pool = mix(l => l.pool), [near, wideAt] = this.free.now.map(v => (2 * (x - v * tall)) / W - 1)
    const here = [{ name: 'bishop' as ThingName, at: [bx, bz], gone: 1 - (1 - veil) * (1 - this.away.now[0]) }, ...[...this.others, ...(this.guest ? [this.guest] : [])].map(o => ({ name: o.name, at: o.at as number[], gone: 1 - (1 - o.veil.now[0]) * (1 - veil) * edge }))].flatMap(({ name, at, gone }) => { const l = this.loaded.get(name), stand = [(at[0] - bx) * sign, (at[1] - bz) * sign], deep = (eye[0] - stand[0]) * sin + (eye[2] - stand[1]) * cos, [sx, sw] = [0, 3].map(i => see[i] * stand[0] + see[i + 8] * stand[1] + see[i + 12]), v = name === 'bishop' ? gone : 1 - (1 - gone) * ramp(deep / away, 0.4, 0.62) * ramp(sx / sw, near, wideAt); /* A piece that gets to where the words are goes as a whole. */ return l && v < 0.995 && deep > 5 ? [{ name, l, at, stand, deep, veil: v }] : [] }).sort((a, b) => b.deep - a.deep)
    const both = (p: Program) => {
      gl.useProgram(p.p)
      gl.uniform3fv(p.u('uRoom'), mix(l => l.room)); gl.uniform4fv(p.u('uPool'), [...pool.slice(0, 3), this.wants?.alone ? 0 : pool[3] * (1 - veil) * (0.25 + 0.75 * light)]); gl.uniform4f(p.u('uSpot'), mid[0], mid[1], (around[0] * tall * deep * 2) / W, around[1] * big * 2)
      gl.uniform4f(p.u('uSeat'), bx, bz, sign, edge); gl.uniform3fv(p.u('uSquare'), [...mix(l => l.squares[0]), ...mix(l => l.squares[1])]); gl.uniform4fv(p.u('uGlow'), glow); gl.uniform1f(p.u('uDusk'), 1 - light); gl.uniform2f(p.u('uCalm'), near, wideAt); gl.uniform3f(p.u('uScan'), (this.scanAt - x) / unit, 1.1, this.bar.now[0]); gl.uniform3fv(p.u('uScanColor'), mix(l => l.scan))
    }
    const bind = (at: number, t: WebGLTexture | null) => { gl.activeTexture(gl.TEXTURE0 + at); gl.bindTexture(gl.TEXTURE_2D, t) }
    this.spent.triangles = 1; this.spent.calls = 1; this.spent.frames++
    const p = this.solid
    both(p); gl.uniformMatrix4fv(p.u('uSee'), false, see); gl.uniform1i(p.u('uBake'), 0); gl.uniform1i(p.u('uPicture'), 1); gl.uniform1i(p.u('uBehind'), 2); gl.uniform2fv(p.u('uAhead'), ahead); gl.uniform1f(p.u('uTime'), this.swing); gl.uniform1i(p.u('uStone'), 6); gl.uniform1f(p.u('uVeins'), this.stone ? 1 : 0); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.stone)
    gl.uniform3fv(p.u('uKey'), lamp(l => l.key, 0.8 + 0.2 * light)); gl.uniform3fv(p.u('uLeft'), lamp(l => l.left, 1.6 - 0.6 * light)); gl.uniform3fv(p.u('uRight'), lamp(l => l.right, light)); gl.uniform3fv(p.u('uOpen'), mix(l => l.open).map(v => v * (0.6 + 0.4 * light))); gl.uniform3fv(p.u('uBelow'), mix(l => l.below)); gl.uniform3fv(p.u('uPaper'), mix(l => l.paper)); gl.uniform3fv(p.u('uBox'), lamp(l => l.box, 0.7 + 0.3 * light)); gl.uniform3fv(p.u('uAir'), [0, 1].flatMap(i => mix(l => l.air[i]))); gl.uniform4fv(p.u('uRim'), rim); gl.uniform1f(p.u('uEdge'), mix(l => [l.edge])[0]); gl.uniform4fv(p.u('uGlaze'), looks.flatMap(l => l.glazes.flat()))
    const one = ({ name, l, stand, veil }: (typeof here)[number], up: number, count: number, from = 0) => {
      bind(1, l.picture); bind(0, l.bake); gl.uniform2iv(p.u('uBakeSize'), l.size); gl.uniform4f(p.u('uStand'), stand[0], 0, stand[1], sign); gl.uniform1f(p.u('uVeil'), veil); gl.uniform1f(p.u('uFlip'), up); gl.uniform3f(p.u('uEye'), eye[0] - stand[0], eye[1] * up, eye[2] - stand[1])
      gl.uniform2fv(p.u('uLean'), name === 'bishop' ? this.lean.now.map(v => v * sign) : [0, 0]); gl.cullFace(up > 0 ? gl.BACK : gl.FRONT); gl.bindVertexArray(l.vao)
      const go = () => { gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4); this.spent.calls++; this.spent.triangles += count / 3 }
      if (up < 0 || veil < 0.004) { go(); return }
      // One that comes or goes lets through what's behind it, but not its own far side.
      gl.colorMask(false, false, false, false); go(); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL); go(); gl.disable(gl.BLEND); gl.depthFunc(gl.LESS)
    }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE)
    // What the board mirrors, small, because it's soft anyway.
    const [mw, mh] = [Math.max(64, w >> 2), Math.max(64, h >> 2)], { mirror } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.frame)
    if (mirror.size !== `${mw}x${mh}`) { mirror.size = `${mw}x${mh}`; bind(4, mirror.picture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirror.picture, 0); gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, mw, mh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirror.depth) }
    gl.viewport(0, 0, mw, mh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    for (const it of here) one(it, -1, it.l.low)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); bind(4, mirror.picture); gl.generateMipmap(gl.TEXTURE_2D)
    gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST)
    const r = this.room, off = this.aside.speed.map((v, i) => ((v + this.bishop.speed[i]) / 60) * 0.5), marks = this.marks.slice(-3), plain = 1 - 0.9 * (tone[tones.indexOf('yes')] + tone[tones.indexOf('no')]) /* A colored light and brass would give yet another color. */, share = [0, 1, 2, 3].flatMap(i => (i < 3 ? lamp(l => l.share[i], i === 2 ? light : 0.72 + 0.28 * light) : mix(l => l.share[3])).map((v, k) => (i === 3 ? v + (1 - on) * mix(l => l.share[0])[k] * 0.35 : v)))
    both(r); gl.uniformMatrix4fv(r.u('uBack'), false, invert(see)); gl.uniform3fv(r.u('uFrame'), mix(l => l.frame)); gl.uniform3fv(r.u('uLetters'), mix(l => l.letters)); gl.uniform3fv(r.u('uBrass'), mix(l => l.brass)); gl.uniform3fv(r.u('uMarked'), mix(l => l.marked)); gl.uniform3fv(r.u('uShare'), share)
    gl.uniform3f(r.u('uReach'), ...(mix(l => [...l.reach, l.polish]) as [number, number, number])); gl.uniform2fv(r.u('uHaze'), mix(l => l.haze)); gl.uniform2f(r.u('uSmear'), off[0], off[1]); gl.uniform1f(r.u('uFar'), away); gl.uniform1f(r.u('uHorizon'), shift[1]); gl.uniform1i(r.u('uBlack'), half)
    gl.uniform3fv(r.u('uMark'), [0, 1, 2].flatMap(i => (marks[i] ? [...marks[i].at, marks[i].k * edge * plain] : [0, 0, 0])))
    const cast = here.slice(-SHADOWS).reverse(); gl.uniform4fv(r.u('uThing'), Array.from({ length: SHADOWS }, (_, i) => (cast[i] ? [...cast[i].at, 1 - cast[i].veil, 0] : [0, 0, 0, 0])).flat())
    for (let i = 0; i < SHADOWS; i++) { gl.uniform1i(r.u(`uFall${i}`), i); bind(i, (cast[i] ?? cast[0])?.l.map ?? null) }
    gl.uniform1i(r.u('uMirror'), 4); gl.uniform1i(r.u('uGlyphs'), 5); bind(5, this.signs); gl.uniform1i(r.u('uStone'), 6); gl.uniform1f(r.u('uVeins'), this.stone ? 1 : 0)
    if (this.wants?.alone !== 'piece') { gl.bindVertexArray(this.full); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.CULL_FACE) }
    gl.useProgram(p.p); gl.enable(gl.DEPTH_TEST)
    for (const it of here) {
      one(it, 1, it.l.solid)
      if (it.l.count > it.l.solid) { // Frosted glass is drawn last, with a copy of what's there by then.
        bind(2, this.behind); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 0, 0, w, h, 0); gl.generateMipmap(gl.TEXTURE_2D)
        gl.uniform1f(p.u('uBlur'), (0.42 * unit * w) / W); one(it, 1, it.l.count - it.l.solid, it.l.solid)
      }
    }
  }
}
/** On a computer without a graphics card, or from far away, the processor may draw. The browser doesn't always say so by itself. */
const drawnByProcessor = (gl: WebGL2RenderingContext) => { const more = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) }
const still = (s: Slow) => s.now.every((v, i) => Math.abs(v - s.to[i]) < 1e-6)
/** The four parts of a picture of the light on the board, side by side in the file, become the four colors of one picture. */
function together(i: HTMLImageElement) {
  const n = GROUND.size, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, out = new Uint8Array(n * n * 4)
  c.width = c.height = 2 * n; g.drawImage(i, 0, 0)
  const { data } = g.getImageData(0, 0, 2 * n, 2 * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) out[(y * n + x) * 4 + k] = data[((y + (k >> 1) * n) * 2 * n + x + (k & 1) * n) * 4]
  return out
}
