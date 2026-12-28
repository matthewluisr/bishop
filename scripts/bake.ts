/**
 * Works out how much light gets to every point of the things on the table, and to the table and the wall around them. `npm run bake` writes it to `src/table/baked/` as small gray pictures.
 * It only has to run again when a thing or a lamp has changed. Names after the command limit it to those: `npm run bake voice`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { GROUND } from '../src/table/light'
import { glaze } from '../src/table/solids'
import { things, wide } from '../src/table/things'
import { ground, reach, Way } from './light-reach'

/** Three lamps, the open room and the table. */
const PARTS = 5
/** A picture in shades of gray, as a PNG file. */
export function png(w: number, h: number, data: Uint8Array) {
  const crcs = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 }), crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const part = (name: string, body: Uint8Array) => { const b = Buffer.concat([Buffer.from(name), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), b.length + 4); return out }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 0, 0, 0, 0], 8)
  const rows = Buffer.alloc((w + 1) * h)
  // Every row says how it differs from the one above and the one before, which packs well for anything smooth.
  for (let y = 0; y < h; y++) { rows[y * (w + 1)] = 4; for (let x = 0; x < w; x++) { const a = x ? data[y * w + x - 1] : 0, b = y ? data[(y - 1) * w + x] : 0, c = x && y ? data[(y - 1) * w + x - 1] : 0, p = a + b - c, [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]; rows[y * (w + 1) + 1 + x] = data[y * w + x] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) } }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))])
}
export async function bake(only: string[], folder = `${import.meta.dirname}/../src/table/baked`, many = 144) {
  mkdirSync(folder, { recursive: true })
  for (const [name, build] of Object.entries(things)) {
    if (only.length && !only.includes(name)) continue
    const began = Date.now(), s = build(), way = new Way(s), w = wide(s), h = Math.ceil(s.count / w), out = new Uint8Array(w * h * PARTS), n = GROUND.size, floor = new Uint8Array(n * 2 * n * 2)
    for (let i = 0; i < s.count; i++) reach(way, s.at.slice(i * 3, i * 3 + 3) as never, s.up.slice(i * 3, i * 3 + 3) as never, many, s.more[i * 5] >= glaze.paper).forEach((v, c) => { out[c * w * h + i] = Math.round(Math.min(1, Math.max(0, v)) ** 0.5 * 255) })
    writeFileSync(`${folder}/${name}.png`, png(w, h * PARTS, out))
    ground(way, many).forEach((v, c) => v.forEach((x, i) => { floor[((c >> 1) * n + ((i / n) | 0)) * n * 2 + (c & 1) * n + (i % n)] = Math.round(x * 255) }))
    writeFileSync(`${folder}/${name}-table.png`, png(n * 2, n * 2, floor))
    console.log(`${name}: ${s.count} points, ${s.faces.length / 3} triangles, ${((Date.now() - began) / 1000).toFixed(1)} s`)
  }
}
