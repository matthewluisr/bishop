import type { CategoryId } from '../data/services'
import { away, beside, bishop, BLACK, BLUE, canvas, cells, luck, NAVY, PALE, SKY, WHITE, type Paint } from './board'
import { pictures } from './pictures'
import { signature as signed } from './signature'

/** What the wall can open up to: the bishop between the two faces, only the left-hand face, or one of the groups. */
export type Scene = 'faces' | 'one' | CategoryId
/** Everything the wall has to know about the screen, in pixels of the page. `q` is a quarter of a square, and `fine` counts those. */
export interface Room { w: number; h: number; /** Where the bar at the top ends. */ bar: number; s: number; q: number; cols: number; rows: number; fine: { cols: number; rows: number }; /** The column where the picture begins. */ x0: number; /** The middle of what's shown. */ cx: number }
export interface View {
  wall: string; /** Quarter squares that are open. */ open: Uint8Array; /** How far each of them is from the outline, in quarter squares. */ far: Float32Array
  /** Draws what's behind the wall. What it leaves empty stays wall. */ draw: Paint
  /** What a single square shows when it's opened anywhere else. `false`: there's nothing there. */ more?: (x: CanvasRenderingContext2D, left: number, top: number, s: number) => boolean
  /** The color of loose squares near the outline, besides the light blue ones, and whether some of the wall is left inside it. */ loose: string; inside?: boolean
  /** What loose squares keep away from, where that's more than what's open. */ clear?: Uint8Array
}

const cuts = Object.fromEntries(Object.entries(import.meta.glob<string>('./cutouts/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url]))
/** The photo behind a picture, if there is one. */
const photoOf: Partial<Record<Scene, string>> = { face: 'face-1', screening: 'screening', image: 'file-tools' }
const photos: Record<string, HTMLImageElement> = {}, outlines: Record<string, HTMLImageElement> = {}
const load = async (into: Record<string, HTMLImageElement>, name: string, url?: string) => { if (!url) return; const i = new Image(); i.src = url; await i.decode().then(() => { into[name] = i }, () => {}) }
/** The people have to load first. Loaded once. */
export const peopleReady = Promise.all(Object.values(photoOf).flatMap(name => [load(photos, name, pictures[name]), load(outlines, name, cuts[name])]))
export const drawable = (scene: Scene) => { const name = photoOf[scene]; return !name || (!!photos[name] && !!outlines[name]) }

/** The groups take turns: a blue wall, then a black one. The start of the page has blue by day and black by night, and behind it is the other one. */
const black: Scene[] = ['voice', 'screening', 'models']
export const front = (night: boolean) => (night ? BLACK : BLUE), behind = (night: boolean) => (night ? BLUE : BLACK)

/** Where the bishop stands: its foot goes on to the edge of the screen. */
export const stand = ({ h, bar, s, q, cx }: Room) => { const y = bar + Math.round((s * 0.55) / q) * q; return { x: cx, y, unit: (h - y) / 120 } }
const fineCells = ({ fine, q }: Room, paint: Paint, least?: number) => cells(fine.cols, fine.rows, x => { x.scale(1 / q, 1 / q); paint(x) }, least)
/** Leaves only what stands in open quarter squares. */
const through = (x: CanvasRenderingContext2D, { fine, q }: Room, open: Uint8Array) => {
  const m = canvas(fine.cols, fine.rows, c => { const d = c.createImageData(fine.cols, fine.rows); for (let i = 0; i < open.length; i++) d.data[i * 4 + 3] = open[i] * 255; c.putImageData(d, 0, 0) })
  x.save(); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingEnabled = false; x.drawImage(m, 0, 0, fine.cols * q, fine.rows * q); x.restore()
}
const grown = (on: Uint8Array, cols: number, rows: number, by: number) => { const far = away(on, cols, rows); return Uint8Array.from(far, d => (d <= by + 0.5 ? 1 : 0)) }

interface Person { photo: HTMLImageElement; open: Uint8Array; left: number; top: number; wide: number; tall: number }
/** A person, in front of the wall behind them in their own photo. The opening follows them at some distance. */
function person(room: Room, name: string): Person {
  const { h, w, bar, s, q, x0, cx, fine } = room, photo = photos[name], cut = outlines[name], shape = photo.naturalWidth / photo.naturalHeight
  const wide = Math.min((h - bar) * 0.95 * shape, w - x0 * s - s * 2.5), tall = wide / shape, left = Math.round((cx - wide / 2) / q) * q, top = h - tall
  const open = grown(fineCells(room, x => x.drawImage(cut, left, top, wide, tall), 0.35), fine.cols, fine.rows, 1.6)
  for (let j = 0, i = 0; j < fine.rows; j++) for (let k = 0; k < fine.cols; k++, i++) if (k * q < left || (k + 1) * q > left + wide || j * q < top) open[i] = 0
  return { photo, open, left, top, wide, tall }
}
const shot = ({ photo, left, top, wide, tall }: Person): Paint => x => { x.imageSmoothingQuality = 'high'; x.drawImage(photo, left, top, wide, tall) }
const more = (p: Person): View['more'] => (x, l, t, s) => {
  if (l < p.left || t < p.top || l + s > p.left + p.wide) return false
  const kx = p.photo.naturalWidth / p.wide, ky = p.photo.naturalHeight / p.tall
  x.drawImage(p.photo, (l - p.left) * kx, (t - p.top) * ky, s * kx, s * ky, l, t, s, s); return true
}

type Made = Omit<View, 'far' | 'wall'>
function people(room: Room, name: string, paint: (p: Person) => Paint = shot): Made {
  const p = person(room, name), draw = paint(p)
  return { open: p.open, loose: '', more: more(p), draw: x => { draw(x); through(x, room, p.open) } }
}

/** A recording, in columns of squares: a person on the left, all of it a little uneven, and a machine on the right, where it repeats. */
function voice(room: Room): Made {
  const { w, h, bar, s, q, x0, cx } = room, n = 2 * Math.floor((w - (x0 + 4) * s) / (3 * q) / 2), from = Math.round((cx - (n * 3 * q - q) / 2) / q) * q, mid = Math.round((bar + (h - bar) * 0.5) / q) * q, most = (h - bar) * 0.4
  const beat = [0.16, 0.34, 0.6, 0.34], talk = (u: number) => (0.2 + 0.8 * Math.abs(Math.sin(u * 23.3 + 0.6) * Math.cos(u * 9.1))) * (0.25 + 0.95 * Math.exp(-(((u - 0.36) / 0.22) ** 2)) + 0.7 * Math.exp(-(((u - 0.86) / 0.09) ** 2)))
  const bars = Array.from({ length: n }, (_, k) => { const you = k < n / 2, v = you ? Math.min(1, talk((k + 0.5) / (n / 2))) : beat[k % beat.length]; return { x: from + k * 3 * q, half: Math.max(1, Math.round((v * most) / (2 * q))) * 2 * q, you } })
  const all: Paint = x => { for (const b of bars) x.fillRect(b.x, mid - b.half, 2 * q, 2 * b.half) }
  return { open: fineCells(room, all), clear: fineCells(room, x => { for (const b of bars) x.fillRect(b.x - 3 * q, mid - b.half - q, 8 * q, 2 * b.half + 2 * q) }), loose: BLUE, draw: x => { for (const b of bars) { x.fillStyle = b.you ? SKY : BLUE; x.fillRect(b.x, mid - b.half, 2 * q, 2 * b.half) } } }
}

/** A letter with the signature lifted off it: it's larger than it was, and white where it leaves the paper. */
function signature(room: Room): Made {
  const { h, w, bar, s, q, x0, cx } = room, wide = Math.min(Math.round(((h - bar) * 0.66) / (2 * q)) * 2 * q, Math.floor((w - x0 * s - 4.5 * s) / (2 * q)) * 2 * q), tall = Math.round((wide * 1.22) / (2 * q)) * 2 * q, left = Math.round((cx - wide / 2) / q) * q, top = Math.round((bar + (h - bar - tall) / 2) / q) * q
  const d = q / 2, cols = Math.ceil(w / d), rows = Math.ceil(h / d), k = (wide * 1.16) / 320, sign = cells(cols, rows, x => { x.scale(1 / d, 1 / d); x.translate(left + wide * 0.045, top + tall * 0.47); x.scale(k, k); x.lineCap = x.lineJoin = 'round'; x.lineWidth = (d * 1.9) / k; x.stroke(new Path2D(signed)) }, 0.4)
  const line = (v: number, to: number, high = q): Paint => x => x.fillRect(left + 4 * q, top + Math.round((v * tall) / q) * q, Math.round((wide * to) / q) * q, high)
  const paper: Paint = x => x.fillRect(left, top, wide, tall)
  const open = fineCells(room, x => { paper(x); for (let j = 0, i = 0; j < rows; j++) for (let c = 0; c < cols; c++, i++) if (sign[i]) x.fillRect(c * d - d, j * d - d, 3 * d, 3 * d) })
  return { open, loose: WHITE, draw: x => {
    x.fillStyle = WHITE; paper(x)
    x.fillStyle = '#c3cde4'; line(0.09, 0.42, 2 * q)(x)
    x.fillStyle = '#dbe2f1'; for (const [v, to] of [[0.2, 0.74], [0.25, 0.7], [0.3, 0.74], [0.35, 0.36], [0.82, 0.3], [0.87, 0.22]]) line(v, to)(x)
    for (let j = 0, i = 0; j < rows; j++) for (let c = 0; c < cols; c++, i++) if (sign[i]) { const px = c * d, py = j * d; x.fillStyle = px >= left && px < left + wide && py >= top && py < top + tall ? BLUE : WHITE; x.fillRect(px, py, d + 0.5, d + 0.5) }
  } }
}

/** A portrait in which one part was changed: it doesn't line up with the rest, and it's marked. */
const changed = (room: Room) => people(room, 'screening', p => x => {
  const { q } = room, at = (v: number, of: number, from: number) => Math.round((from + v * of) / q) * q, l = at(0.475, p.wide, p.left), t = at(0.325, p.tall, p.top), a = Math.round((p.wide * 0.24) / (2 * q)) * 2 * q, b = Math.round((p.tall * 0.16) / (2 * q)) * 2 * q
  shot(p)(x)
  x.save(); x.beginPath(); x.rect(l, t, a, b); x.clip(); x.translate(1.5 * q, -q); shot(p)(x); x.restore()
  x.fillStyle = '#ff6b2c'
  const arm = 2.5 * q, thick = q / 2
  for (const [cx, dx] of [[l - q, 1], [l + a + q, -1]]) for (const [cy, dy] of [[t - q, 1], [t + b + q, -1]]) { x.fillRect(Math.min(cx, cx + dx * arm), Math.min(cy, cy + dy * thick), arm, thick); x.fillRect(Math.min(cx, cx + dx * thick), Math.min(cy, cy + dy * arm), thick, arm) }
})

/** From coarse to fine: the same portrait, sharper with every step to the right. */
function files(room: Room): Made {
  const { s, q, cols, rows, fine } = room, p = person(room, 'file-tools'), open = p.open.slice(), size = new Uint8Array(cols * rows)
  const share = (c: number, r: number) => { let n = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) n += p.open[(r * 4 + b) * fine.cols + c * 4 + a] ?? 0; return n / 16 }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u = ((c + 0.5) * s - p.left) / p.wide + (luck(c, r, 3) - 0.5) * 0.09, k = u < 0.34 ? 4 : u < 0.46 ? 2 : u < 0.57 ? 1 : 0
    size[r * cols + c] = k
    if (k !== 4) continue
    const all = share(c, r) >= 0.45 ? 1 : 0
    for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) if (c * 4 + a < fine.cols && r * 4 + b < fine.rows) open[(r * 4 + b) * fine.cols + c * 4 + a] = all
  }
  return { open, loose: '', more: more(p), draw: x => {
    shot(p)(x); x.imageSmoothingEnabled = false
    for (const k of [4, 2, 1]) {
      // Halved again and again, so every square has the average color of what it stands for.
      const u = k * q, cw = Math.ceil(room.w / u), ch = Math.ceil(room.h / u), far = Math.max(1, 2 ** Math.floor(Math.log2(u / 2)))
      let small = canvas(cw * far, ch * far, y => { y.scale(far / u, far / u); shot(p)(y) })
      for (let f = far; f > 1; f /= 2) small = canvas(small.width / 2, small.height / 2, y => { y.imageSmoothingQuality = 'high'; y.drawImage(small, 0, 0, small.width / 2, small.height / 2) })
      for (let i = 0; i < size.length; i++) if (size[i] === k) { const c = i % cols, r = (i / cols) | 0; x.clearRect(c * s, r * s, s, s); x.drawImage(small, (c * s) / u, (r * s) / u, s / u, s / u, c * s, r * s, s, s) }
    }
    through(x, room, open)
  } }
}

/** Models: boards on top of each other, the latest in front. A bishop's way runs across that one. */
function models(room: Room): Made {
  const { h, w, bar, s, q, x0, cx } = room, n = 6, u = Math.floor(Math.min((h - bar - 2 * s) / (n + 3), (w - x0 * s - 3.5 * s) / (n + 3)) / (2 * q)) * 2 * q, across = (n + 3) * u, left = Math.round((cx - across / 2) / q) * q, top = Math.round((bar + (h - bar - across) / 2) / q) * q
  const looks = [[NAVY, '#15367f'], [BLUE, PALE], [SKY, WHITE]], at = (k: number) => [left + k * 1.5 * u, top + (2 - k) * 1.5 * u]
  return { open: fineCells(room, x => looks.forEach((_, k) => { const [a, b] = at(k); x.fillRect(a, b, n * u, n * u) })), loose: BLUE, draw: x => looks.forEach(([one, two], k) => {
    const [a, b] = at(k)
    if (k) x.clearRect(a - q, b - q, n * u + 2 * q, n * u + 2 * q)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { x.fillStyle = (i + j) % 2 ? one : two; if (k === 2 && i + j === n - 1) x.fillStyle = BLUE; x.fillRect(a + i * u, b + j * u, u + 0.5, u + 0.5) }
  }) }
}

function make(scene: Scene, room: Room, night: boolean): Made {
  const { fine } = room, color = behind(night), solid = (open: Uint8Array): Made => ({ open, loose: color, inside: true, draw: x => { x.fillStyle = color; x.fillRect(0, 0, room.w, room.h); through(x, room, open) } })
  if (!drawable(scene)) return { open: new Uint8Array(fine.cols * fine.rows), loose: '', draw: () => {} }
  const { x, y, unit } = stand(room)
  switch (scene) {
    case 'face': return people(room, 'face-1')
    case 'voice': return voice(room)
    case 'signature': return signature(room)
    case 'screening': return changed(room)
    case 'image': return files(room)
    case 'models': return models(room)
    case 'one': return solid(fineCells(room, beside(x, y, unit)))
    default: return solid(fineCells(room, bishop(x, y, unit)))
  }
}
/** Works out what the wall opens up to. */
export function view(scene: Scene, room: Room, night: boolean): View {
  const made = make(scene, room, night)
  return { ...made, wall: scene === 'faces' || scene === 'one' ? front(night) : black.includes(scene) ? BLACK : BLUE, far: away(made.clear ?? made.open, room.fine.cols, room.fine.rows) }
}
