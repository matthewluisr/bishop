import { services } from '../data/services'

/** The tiny print: eight rows of words. Some of the lines are made of them, and a loupe shows it. `press.ts` runs each row along a line, over and over. */
export function words() {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, high = 64, wide = 2048, names = (['en', 'id'] as const).map(l => services.map(s => s.name[l].toUpperCase()))
  c.width = wide; c.height = high * 8
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = "650 52px 'Hanken Grotesk', sans-serif"; x.textBaseline = 'middle'
  for (let row = 0; row < 8; row++) {
    // As many names as fit, with the room that's left shared out between them, so a row runs on into itself.
    const list = ['BISHOP'], room = () => wide - list.reduce((n, w) => n + x.measureText(w).width, 0)
    const some = names[row % 2]
    for (let k = 0; k < some.length; k++) { const w = some[(row * 5 + k) % some.length]; if (room() - x.measureText(w + 'BISHOP').width < (list.length + 2) * 56) break; list.push(w, 'BISHOP') }
    const gap = room() / list.length
    let at = gap / 2
    for (const w of list) { x.fillText(w, at, row * high + high / 2 + 3); at += x.measureText(w).width + gap }
  }
  return c
}
