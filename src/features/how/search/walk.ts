/*
 * Finding the closest of many dots without looking at all of them. This is a small version of what vector databases do: a few dots have long links, more and more of them have shorter ones,
 * and the search always goes on from the closest dot it has seen. It's a real calculation, on a flat map instead of 512 directions.
 */
export const DOTS = 3000
const LINKS = 7, FEW = 4 // How many links a dot has at most, and how many of the closest dots the last layer keeps in view.

function chance(seed: number) { let s = seed; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
export interface Map2 { X: Float32Array; Y: Float32Array; layers: number[][][] }
export interface Walk { /** Every dot it looked at, in that order. */ seen: number[]; /** The dots it went on from, each with how many it had looked at by then. */ path: { i: number; by: number }[]; best: number }

let made: Map2 | undefined
/** The map, made when it's first needed. */
export function map(): Map2 {
  if (made) return made
  const r = chance(5), X = new Float32Array(DOTS), Y = new Float32Array(DOTS), sizes = [DOTS]
  while (sizes[0] > 24) sizes.unshift(Math.max(12, Math.round(sizes[0] / 9)))
  for (let i = 0; i < DOTS; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()); X[i] = Math.cos(a) * d; Y[i] = Math.sin(a) * d }
  // Every layer has the first so many dots. A dot links to its neighbors, but never to one that lies behind another.
  const far = (i: number, j: number) => (X[i] - X[j]) ** 2 + (Y[i] - Y[j]) ** 2
  const layers = sizes.map(n => {
    const side = Math.max(1, Math.floor(Math.sqrt(n / 3))), cells: number[][] = Array.from({ length: side * side }, () => []), at = (v: number) => Math.min(side - 1, Math.floor(((v + 1) / 2) * side))
    for (let i = 0; i < n; i++) cells[at(Y[i]) * side + at(X[i])].push(i)
    return Array.from({ length: n }, (_, i) => {
      const cx = at(X[i]), cy = at(Y[i]), near: number[] = []
      for (let w = 1; w <= side + 1; w++) { near.length = 0; for (let y = Math.max(0, cy - w); y <= Math.min(side - 1, cy + w); y++) for (let x = Math.max(0, cx - w); x <= Math.min(side - 1, cx + w); x++) near.push(...cells[y * side + x]); if (near.length > 24) break }
      const keep: number[] = []
      for (const j of near.filter(j => j !== i).sort((a, b) => far(i, a) - far(i, b))) { if (keep.length === LINKS) break; if (keep.every(k => far(j, k) > far(i, j))) keep.push(j) }
      return keep
    })
  })
  return (made = { X, Y, layers })
}

/** Looks for the dot closest to a place. */
export function walk(x: number, y: number): Walk {
  const { X, Y, layers } = map(), known = new Map<number, number>(), seen: number[] = [], path: Walk['path'] = []
  const far = (i: number) => { let d = known.get(i); if (d === undefined) { d = (X[i] - x) ** 2 + (Y[i] - y) ** 2; known.set(i, d); seen.push(i) } return d }
  let best = 0
  far(0); path.push({ i: 0, by: 1 })
  layers.forEach((links, l) => {
    const keep = l === layers.length - 1 ? FEW : 1, done = new Set<number>(); let list = [best]
    for (;;) {
      const i = list.find(k => !done.has(k))
      if (i === undefined) break
      done.add(i)
      for (const j of links[i]) if (!list.includes(j)) { far(j); list.push(j) }
      list.sort((a, b) => far(a) - far(b)); list = list.slice(0, keep)
      if (list[0] !== best) { best = list[0]; path.push({ i: best, by: seen.length }) }
    }
  })
  return { seen, path, best }
}
