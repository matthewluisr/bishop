/** A photo as a print that gets sharper from left to right: every column of squares is half as wide as the one before. Around it is white paper with the marks a printer cuts along. */
export function coarse(photo: HTMLImageElement) {
  const w = 962, h = 1157, edge = 92, W = w - 2 * edge, H = h - 2 * edge, out = document.createElement('canvas'), small = document.createElement('canvas'), g = out.getContext('2d')!, s = small.getContext('2d', { willReadFrequently: true })!
  out.width = w; out.height = h
  g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, w, h)
  // The part of the photo that has the print's shape, from the top.
  const scale = Math.max(W / photo.naturalWidth, H / photo.naturalHeight), pw = W / scale, ph = H / scale, px = (photo.naturalWidth - pw) / 2
  const draw = (cell: number, from: number, to: number) => {
    small.width = Math.round(W / cell); small.height = Math.round(H / cell); s.imageSmoothingQuality = 'high'; s.drawImage(photo, px, 0, pw, ph, 0, 0, small.width, small.height)
    g.imageSmoothingEnabled = cell < 2; g.drawImage(small, from / cell, 0, (to - from) / cell, small.height, edge + from, edge, to - from, H)
  }
  const cells: [size: number, columns: number][] = [[W / 6.5, 1], [W / 13, 2], [W / 26, 3], [W / 52, 4]]
  let at = 0
  for (const [size, columns] of cells) { draw(size, at, at + size * columns); at += size * columns }
  draw(1, at, W)
  g.strokeStyle = '#234a37'; g.lineWidth = 2.5
  for (const x of [edge, w - edge]) for (const y of [edge, h - edge]) { const sx = x < w / 2 ? -1 : 1, sy = y < h / 2 ? -1 : 1; g.beginPath(); g.moveTo(x, y + sy * 20); g.lineTo(x, y + sy * 62); g.moveTo(x + sx * 20, y); g.lineTo(x + sx * 62, y); g.stroke() }
  return out
}
