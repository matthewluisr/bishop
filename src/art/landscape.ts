/** A view of hills in the morning, painted by the page itself. It's what the framed picture of Content screening shows: a picture to look at closely, without a person in it. */
export function landscape(w = 640, h = 800) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, sky = x.createLinearGradient(0, 0, 0, h * 0.62)
  c.width = w; c.height = h
  sky.addColorStop(0, '#c3d2bf'); sky.addColorStop(0.55, '#e6e3c4'); sky.addColorStop(1, '#f4e7c0'); x.fillStyle = sky; x.fillRect(0, 0, w, h)
  const sun = x.createRadialGradient(w * 0.63, h * 0.3, 0, w * 0.63, h * 0.3, w * 0.5)
  sun.addColorStop(0, 'rgb(255 248 220 / .95)'); sun.addColorStop(0.16, 'rgb(255 244 205 / .55)'); sun.addColorStop(1, 'rgb(255 240 190 / 0)'); x.fillStyle = sun; x.fillRect(0, 0, w, h)
  x.fillStyle = '#e9bf52'; x.beginPath(); x.arc(w * 0.63, h * 0.3, w * 0.082, 0, 7); x.fill()
  /** One row of hills after another, darker and larger towards whoever looks, with mist at their feet. */
  const rows: [y: number, high: number, wide: number, turn: number, color: string, mist: string][] = [[0.47, 0.055, 1.3, 0.4, '#a9bfa6', '#dfe3c6'], [0.55, 0.075, 1, 2.1, '#7fa386', '#c3d2b2'], [0.65, 0.07, 1.6, 4.2, '#4f8063', '#8fb08c'], [0.76, 0.08, 0.9, 0.9, '#2f6147', '#5d8c6b'], [0.89, 0.07, 1.4, 3.3, '#1f4633', '#33664b']]
  for (const [y, high, wide, turn, color, mist] of rows) {
    const at = (u: number) => h * (y - high * (0.62 * Math.sin(u * 4.4 * wide + turn) + 0.3 * Math.sin(u * 9.7 * wide + turn * 2.3) + 0.08 * Math.sin(u * 27 + turn * 5))), g = x.createLinearGradient(0, h * (y - high), 0, h * (y + 0.16))
    g.addColorStop(0, color); g.addColorStop(1, mist); x.fillStyle = g; x.beginPath(); x.moveTo(0, h)
    for (let i = 0; i <= 160; i++) x.lineTo((i / 160) * w, at(i / 160))
    x.lineTo(w, h); x.fill()
  }
  // A river that takes the light of the sky, and a few trees in front.
  const river = x.createLinearGradient(0, h * 0.8, 0, h); river.addColorStop(0, '#f1e6bd'); river.addColorStop(1, '#a9c4a4'); x.fillStyle = river
  x.beginPath(); x.moveTo(w * 0.52, h * 0.815); x.bezierCurveTo(w * 0.42, h * 0.86, w * 0.72, h * 0.89, w * 0.46, h); x.lineTo(w * 0.74, h); x.bezierCurveTo(w * 0.86, h * 0.9, w * 0.5, h * 0.86, w * 0.55, h * 0.815); x.fill()
  for (const [u, foot, tall] of [[0.1, 0.99, 0.2], [0.19, 1, 0.15], [0.27, 1.02, 0.17], [0.9, 1, 0.22], [0.81, 1.02, 0.14]]) {
    const cx = w * u, by = h * foot, t = h * tall; x.fillStyle = '#163526'
    for (let k = 0; k < 6; k++) { const top = by - t + (t * k) / 6.6, half = w * 0.012 + (t * (k + 1)) / 26; x.beginPath(); x.moveTo(cx, top); x.lineTo(cx + half, top + t / 4.4); x.lineTo(cx - half, top + t / 4.4); x.fill() }
  }
  return c
}
