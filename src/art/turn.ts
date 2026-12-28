import { away, bishop, BLACK, BLUE, canvas, cells, luck, side, SKY, WHITE } from './board'

/*
 * How one picture of the page turns into the next: every square has its own moment.
 * That's kept in strips, one pixel for a square, with a picture for every step below the one before it. `index.css` plays them as masks over the old page and the new one.
 */
export interface Turn { vars: Record<string, string>; /** Settles once the browser can draw the strips. */ ready: Promise<unknown> }
type Map = (c: number, r: number) => { /** From 0 to 1. */ when: number; /** How long it shows another color in between, if it does. */ gap?: number }

interface More { /** Where the first square lies, if the squares go by something on the page. It's never inside the screen. */ x?: number; y?: number; /** The one color to show in between, instead of a few by chance. */ between?: string }

let count = 0
function strips(cell: number, steps: number, ms: number, map: Map, { x: left = 0, y: top = 0, between: one }: More = {}): Turn {
  const cols = Math.ceil((innerWidth - left) / cell), rows = Math.ceil((innerHeight - top) / cell), all = Array.from({ length: cols * rows }, (_, i) => map(i % cols, (i / cols) | 0)), mixed = all.some(a => a.gap), id = ++count
  const strip = (on: (at: number, a: { when: number; gap?: number }) => boolean) => canvas(cols, rows * steps, x => {
    const d = x.createImageData(cols, rows * steps)
    for (let f = 0, i = 3; f < steps; f++) { const at = (f / (steps - 1)) * 1.001; for (const a of all) { if (on(at, a)) d.data[i] = 255; i += 4 } }
    x.putImageData(d, 0, 0)
  }).toDataURL()
  const fresh = strip((at, a) => at > a.when + (a.gap ?? 0)), old = mixed ? strip((at, a) => at <= a.when) : ''
  const between = mixed && !one ? canvas(cols, rows, x => all.forEach((a, i) => { const l = luck(i, id, 3); x.fillStyle = l < 0.4 ? SKY : l < 0.8 ? BLUE : BLACK; x.fillRect(i % cols, (i / cols) | 0, 1, 1) })).toDataURL() : ''
  const load = (url: string) => { const i = new Image(); i.src = url; return i.decode().catch(() => {}) }
  return {
    vars: { '--turn-x': `${left}px`, '--turn-y': `${top}px`, '--turn-w': `${cols * cell}px`, '--turn-h': `${rows * cell}px`, '--turn-n': String(steps), '--turn-ms': `${ms}ms`, '--turn-new': `url(${fresh})`, '--turn-old': old ? `url(${old})` : 'linear-gradient(#000, #000)', '--turn-between': between ? `url(${between})` : one ? `linear-gradient(${one}, ${one})` : 'none' },
    ready: Promise.race([Promise.all([fresh, old, between].filter(Boolean).map(load)), new Promise(r => setTimeout(r, 160))]),
  }
}

/** From one page to the next. It starts at the spot that was pressed. `plain` leaves out the squares in other colors, so whatever is the same on both pages seems to stay. */
export function pages(x: number, y: number, plain = false, ms = 500) {
  const s = side(), far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), salt = ++count
  return strips(s, Math.round(ms / 18), ms, (c, r) => {
    const d = Math.hypot((c + 0.5) * s - x, (r + 0.5) * s - y) / far, when = (0.66 * d + 0.3 * luck(c, r, salt)) * 0.9
    return plain ? { when: when / 0.87 } : { when, gap: luck(c, r, salt + 1) < 0.3 ? 0.09 + 0.05 * luck(c, r, salt + 2) : 0 }
  })
}

/** The bishop, where it stands on the page already: as the opening in the wall, or as the space between two photos that match. That one comes with the cells of the faces around it. */
export type Stand = { x: number; y: number; unit: number } | { left: number; top: number; cols: number; faces: Uint8Array }

/**
 * From light to dark and back. First the bishop turns, so for a moment the logo stands on the page: one mode is the faces, and the other one is the space between them. Then the new color spreads from there over everything else.
 * It's in one color from head to foot, also where the page looks the same in both modes, or else it would lose its head in the blue at the top. If it stands between two photos already, that one turns.
 * On the start page it's an opening in the wall, and both sides change color. There it runs both ways from the outline, which can be seen all the time.
 */
export function modes(to: 'light' | 'dark', stand?: Stand | null) {
  const w = innerWidth, h = innerHeight, q = side() / 4, wall = stand && 'unit' in stand ? stand : null, between = stand && !('unit' in stand) ? stand : null
  const before = (v: number) => { const rest = ((v % q) + q) % q; return rest < 0.01 || q - rest < 0.01 ? 0 : rest - q }, left = between ? before(between.left) : 0, top = between ? before(between.top) : 0, cols = Math.ceil((w - left) / q), rows = Math.ceil((h - top) / q)
  const own = () => {
    const { faces, cols: n } = between!, c0 = Math.round((between!.left - left) / q), r0 = Math.round((between!.top - top) / q), high = faces.length / n
    return Uint8Array.from({ length: cols * rows }, (_, i) => { const c = (i % cols) - c0, r = ((i / cols) | 0) - r0; return c >= 0 && c < n && r >= 0 && r < high && !faces[r * n + c] ? 1 : 0 })
  }
  // On its own, the bishop has a foot to stand on. In the wall that goes on to the edge of the screen.
  const tall = h * 0.8, y = h * 0.09, drawn = () => cells(cols, rows, x => { x.scale(1 / q, 1 / q); if (!wall) { x.beginPath(); x.rect(0, 0, w, y + tall * 1.02); x.clip() } bishop(wall?.x ?? Math.round(w / 2 / q) * q, wall?.y ?? y, wall?.unit ?? tall / 120)(x) })
  const far = away(between ? own() : drawn(), cols, rows)
  let out = 1, into = 1, first = rows, last = 0
  far.forEach((d, i) => { out = Math.max(out, d); if (d <= 0) { into = Math.max(into, -d); last = (i / cols) | 0; first = Math.min(first, last) } })
  if (wall) return strips(q, 40, 860, (c, r) => { const d = far[r * cols + c]; return { when: 0.97 * (0.86 * (d > 0 ? Math.sqrt(d / out) * (d / out) ** 0.25 : -d / into) + 0.14 * luck(c, r, 8)) } })
  return strips(q, 48, 1040, (c, r) => {
    const d = far[r * cols + c]
    if (d > 0) return { when: 0.42 + 0.55 * (0.84 * (d / out) + 0.16 * luck(c >> 1, r >> 1, 10)) }
    const when = 0.29 * (0.5 * (1 - (r - first) / (last - first + 1)) + 0.5 * luck(c, r, 9))
    return { when, gap: between ? 0 : 0.42 + 0.15 * (-d / into) + 0.1 * luck(c >> 1, r >> 1, 11) - when }
  }, { x: left, y: top, between: to === 'dark' ? BLACK : WHITE })
}
