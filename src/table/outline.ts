/**
 * The turned outline of the piece. It's the line between the two faces of the logo (`large` in `ui/Brand.tsx`), read from the foot up,
 * so whoever changes the logo has to change this as well. Radius and height are in tenths of the logo's grid of 120.
 */
const line = 'M91.2 120C91.2 111.6 85.99 106.55 81 106.2C75.01 105.78 70.71 101.6 70.8 96.4C70.85 93.6 73.45 92.59 73.2 90.2C72.95 87.81 69.15 87.2 69 84.4C68.86 81.7 70.44 80 72.3 79.6C70.22 79.89 68.33 78.4 68.4 76.5C68.51 73.4 72.89 72.48 72.6 70.4C72.29 68.22 70.91 66.84 68.7 65.9C66.21 64.85 65.18 62.46 66.1 60.8C69.78 54.15 77.2 49.6 77.2 40.6C77.2 27.2 67.05 22.55 60 17.8'
/** The logo ends at the foot. A piece needs something to stand on, so it goes on for a little. */
export const FOOT = 0.62
/** A point of an outline: how far from the axis, how high, and which glaze starts there. */
export interface Turn { r: number; y: number; glaze: number }

const n = line.match(/-?\d+(\.\d+)?/g)!.map(Number)
/** The outline from the logo's lower edge (0) to the tip of the head. */
export function faces(steps = 40) {
  const out: [r: number, y: number][] = [[n[0] - 60, 120 - n[1]]]
  for (let i = 2; i < n.length; i += 6) {
    const [x0, y0] = [n[i - 2], n[i - 1]], [a, b, c, d, x1, y1] = n.slice(i, i + 6)
    for (let k = 1; k <= steps; k++) { const t = k / steps, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; out.push([w[0] * x0 + w[1] * a + w[2] * c + w[3] * x1 - 60, 120 - (w[0] * y0 + w[1] * b + w[2] * d + w[3] * y1)]) }
  }
  return out.map(([r, y]) => [r / 10, y / 10 + FOOT] as [number, number])
}
type Points = [r: number, y: number][]
/** On paper the corner of the mouth is where two curves meet, so it's as thin as can be. On the piece it's the edge of a ring, which needs a thickness: `half` of it to either side. Everything else stays on the line. */
export function blunt(line: Points, half = 0.036): Points {
  const bend = (i: number) => { const [a, b, c] = [line[i - 1], line[i], line[i + 1]], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]]; return (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)) }
  const tip = line.reduce((best, _, i) => (i > 1 && i < line.length - 1 && bend(i) < bend(best) ? i : best), 1), far = line[tip][0]
  // The two sides of the ring, from its edge inwards for as long as they go that way.
  const side = (s: Points) => s.slice(0, s.findIndex((p, i) => i > 0 && s[i + 1][0] >= p[0]) + 1), below = side(line.slice(0, tip + 1).reverse()), above = side(line.slice(tip))
  const level = (s: Points, r: number) => { const k = s.findIndex((p, i) => i > 0 && p[0] <= r); if (k < 0) return s.at(-1)![1]; const [a, b] = [s[k - 1], s[k]]; return a[1] + ((b[1] - a[1]) * (r - a[0])) / (b[0] - a[0]) }
  const apart = (s: Points, sign: number) => s.filter(p => p[0] < far - half).map(([r, y]): [number, number] => { const middle = (level(below, r) + level(above, r)) / 2; return [r, middle + sign * Math.max(half, sign * (y - middle))] })
  const low = apart(below, -1), high = apart(above, 1), at = (low[0][1] + high[0][1]) / 2, edge = Array.from({ length: 9 }, (_, i): [number, number] => { const a = ((i + 1) / 10 - 0.5) * Math.PI; return [far - half + half * Math.cos(a), at + half * Math.sin(a)] })
  return [...line.slice(0, tip + 1 - below.length), ...low.reverse(), ...edge, ...high, ...line.slice(tip + above.length)]
}
/** Lets the glaze run a little into every corner, the way it does in a kiln, so no edge is as sharp as in a drawing. */
export function soften(line: [number, number][], by: number) {
  const at = [0]
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
  return line.map((p, i) => {
    if (!i || i === line.length - 1) return p
    const reach = Math.min(by, at[i] / 2.2, (at.at(-1)! - at[i]) / 2.2)
    let r = 0, y = 0, sum = 0
    for (let j = i; j >= 0 && at[i] - at[j] < reach * 2.5; j--) add(j)
    for (let j = i + 1; j < line.length && at[j] - at[i] < reach * 2.5; j++) add(j)
    function add(j: number) { const w = Math.exp(-(((at[j] - at[i]) / (reach || 1)) ** 2)) * ((at[Math.min(j + 1, at.length - 1)] - at[Math.max(0, j - 1)]) / 2); r += line[j][0] * w; y += line[j][1] * w; sum += w }
    return [r / sum, y / sum] as [number, number]
  })
}
/** Points at even distances, closer together where the outline bends more. */
export function even(line: [number, number][], count: number, more = 0.5) {
  const cost = [0]
  for (let i = 1; i < line.length; i++) {
    const [a, b, c] = [line[Math.max(0, i - 2)], line[i - 1], line[i]], far = Math.hypot(c[0] - b[0], c[1] - b[1]), turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])))
    cost.push(cost[i - 1] + far + more * (i > 1 ? turn : 0))
  }
  const total = cost.at(-1)!, out: [number, number][] = []
  let j = 1
  for (let k = 0; k < count; k++) {
    const want = (total * k) / (count - 1)
    while (j < line.length - 1 && cost[j] < want) j++
    const t = Math.min(1, Math.max(0, (want - cost[j - 1]) / (cost[j] - cost[j - 1] || 1)))
    out.push([line[j - 1][0] + (line[j][0] - line[j - 1][0]) * t, line[j - 1][1] + (line[j][1] - line[j - 1][1]) * t])
  }
  return out
}
