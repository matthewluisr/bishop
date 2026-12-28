/** Drawn sample files. No real person, voice or signature is used anywhere in the mock data. */
interface Look { bg: [string, string]; skin: string; shade: string; hair: string; top: string; collar: string; style: 'bob' | 'short' | 'veil'; veil?: string; glasses?: boolean; tilt?: number; room?: boolean }
const looks = {
  sariId: { bg: ['#c8202b', '#a81722'], skin: '#d9a27a', shade: '#b97c56', hair: '#1f1715', top: '#f4f4f2', collar: '#d6d6d2', style: 'bob' },
  sariCasual: { bg: ['#b9cdd3', '#8fa9b1'], skin: '#d39b72', shade: '#ab6f4b', hair: '#241a17', top: '#2f5d62', collar: '#234a4e', style: 'bob', glasses: true, tilt: -5, room: true },
  man: { bg: ['#2f6db3', '#24588f'], skin: '#c28a63', shade: '#9a6644', hair: '#141212', top: '#ececea', collar: '#cfcfcb', style: 'short' },
  veil: { bg: ['#c8202b', '#a81722'], skin: '#dcaa84', shade: '#bd8460', hair: '#1f1715', top: '#f4f4f2', collar: '#d6d6d2', style: 'veil', veil: '#22585a' },
  elder: { bg: ['#2f6db3', '#24588f'], skin: '#b97f5a', shade: '#91603f', hair: '#8b8783', top: '#5a3b2a', collar: '#472d1f', style: 'short', glasses: true },
  bobTwo: { bg: ['#c8202b', '#a81722'], skin: '#cc9068', shade: '#a56b48', hair: '#3a231a', top: '#27355e', collar: '#1b2647', style: 'bob' },
} satisfies Record<string, Look>
export type Person = keyof typeof looks

let uid = 0
function figure(p: Look) {
  const id = `p${uid++}`
  const face = 'M90 158c0-54 26-82 60-82s60 28 60 82c0 52-28 98-60 98s-60-46-60-98z'
  const eyes = [121, 179].map(x => `<path d="M${x - 14} 162c7-9 21-9 28 0-7 7-21 7-28 0z" fill="#fbf7f2"/><circle cx="${x}" cy="161" r="5.6" fill="#1c1210"/><circle cx="${x - 2}" cy="159" r="1.6" fill="#fff"/><path d="M${x - 15} 162c7-10 23-10 30 0" fill="none" stroke="#1c1210" stroke-width="2.6"/>`).join('')
  return `<defs><clipPath id="${id}"><path d="${face}"/></clipPath></defs><g transform="rotate(${p.tilt ?? 0} 150 300)">
${p.style === 'bob' ? `<path d="M72 168c-6-76 28-116 78-116s84 40 78 116c-2 40 6 62 12 82-22 14-56 16-90 16s-68-2-90-16c6-20 14-42 12-82z" fill="${p.hair}"/>` : ''}
<path d="M0 400c2-66 40-92 100-104h100c60 12 98 38 100 104z" fill="${p.top}"/>
<path d="M121 222h58v68c0 20-14 34-29 34s-29-14-29-34z" fill="${p.skin}"/><path d="M121 236c14 22 44 26 58 6v28c-20 14-44 6-58-14z" fill="${p.shade}"/>
<path d="M121 282l-27 14 38 46 18-20zM179 282l27 14-38 46-18-20z" fill="${p.collar}"/>
${p.style === 'short' ? `<ellipse cx="89" cy="168" rx="10" ry="19" fill="${p.shade}"/><ellipse cx="211" cy="168" rx="10" ry="19" fill="${p.shade}"/>` : ''}
<path d="${face}" fill="${p.skin}"/><g clip-path="url(#${id})"><path d="M176 70c12 60 10 130-22 190h80V70z" fill="${p.shade}" opacity=".38"/><ellipse cx="112" cy="194" rx="16" ry="11" fill="#d4553f" opacity=".14"/></g>
<g fill="none" stroke="${p.hair}" stroke-linecap="round" stroke-width="5"><path d="M106 143c8-6 20-7 30-3M164 140c10-4 22-3 30 3"/></g>${eyes}
<path d="M152 160c2 16 9 26 9 34 0 7-13 9-20 5" fill="none" stroke="${p.shade}" stroke-width="4" stroke-linecap="round"/>
<path d="M128 222c10-6 16-5 22-2 6-3 12-4 22 2-10 13-34 13-44 0z" fill="#a34a40"/><path d="M128 222c14 3 30 3 44 0" stroke="#6f2c27" stroke-width="2" fill="none"/>
${p.style === 'bob' ? `<path d="M84 172c-6-62 18-104 66-104s72 42 66 104c-8-30-22-54-46-68-18 20-62 24-86 68z" fill="${p.hair}"/>` : ''}
${p.style === 'short' ? `<path d="M86 150c-10-58 22-88 66-88 42 0 72 28 62 88-6-20-12-34-22-42-30 10-62 8-84-2-10 10-18 24-22 44z" fill="${p.hair}"/>` : ''}
${p.style === 'veil' ? `<path fill-rule="evenodd" d="M68 176c-6-84 28-128 82-128s88 44 82 128c-2 48 20 84 44 128-50 40-202 40-252 0 24-44 46-80 44-128zM150 88c-34 0-54 28-54 72 0 46 24 88 54 88s54-42 54-88c0-44-20-72-54-72z" fill="${p.veil}"/><path d="M94 236c20 40 84 48 116-6-6 40-30 74-74 84-24-16-38-44-42-78z" fill="#000" opacity=".16"/>` : ''}
${p.glasses ? '<g fill="#fff" fill-opacity=".12" stroke="#26201e" stroke-width="4"><rect x="98" y="145" width="44" height="35" rx="14"/><rect x="158" y="145" width="44" height="35" rx="14"/><path d="M142 158c5-4 11-4 16 0" fill="none"/></g>' : ''}</g>`
}
const uri = (w: number, h: number, body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`
const grad = (id: string, [a, b]: [string, string]) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`

const portrait = (p: Look) =>
  uri(300, 380, `${grad('g', p.bg)}<rect width="300" height="380" fill="url(#g)"/>${p.room ? '<g fill="#fff" opacity=".28"><rect x="18" width="70" height="240"/><rect x="222" width="60" height="240"/></g>' : ''}${figure(p)}`)
export const portraits = Object.fromEntries((Object.entries(looks) as [Person, Look][]).map(([k, p]) => [k, portrait(p)])) as Record<Person, string>

/** More pictures of the same people, for the pages that check many at once. */
export const album: [string, string][] = ([
  ['ayu', 'sariId'], ['ayu', 'sariCasual'], ['ayu', 'sariId', { bg: ['#8fb7a5', '#5f8f7c'], top: '#7a2f45', collar: '#5f2234', tilt: 4 }],
  ['bagus', 'man'], ['bagus', 'man', { bg: ['#d8cfbd', '#b9ad97'], glasses: true, top: '#30465f', collar: '#22344a', tilt: -4, room: true }],
  ['citra', 'veil'], ['citra', 'veil', { bg: ['#b9cdd3', '#8fa9b1'], veil: '#7b4a6d', tilt: 4, room: true }],
  ['dedi', 'elder'], ['dedi', 'elder', { bg: ['#8fb7a5', '#5f8f7c'], glasses: false, top: '#ececea', collar: '#cfcfcb', tilt: 3 }],
  ['lestari', 'bobTwo'], ['lestari', 'bobTwo', { bg: ['#d8cfbd', '#b9ad97'], glasses: true, top: '#b5562f', collar: '#8d4021', tilt: -4 }],
] as [string, Person, Partial<Look>?][]).map(([who, look, change]) => [who, portrait({ ...looks[look], ...change })])

export const emptyRoom = uri(300, 380, '<path fill="#c9c4b8" d="M0 0h300v380H0z"/><path fill="#8d8473" d="M0 290h300v90H0z"/><path fill="#e9f0f2" d="M50 50h120v130H50z"/><path stroke="#fff" stroke-width="6" d="M110 50v130M50 115h120"/><path fill="#4c4438" d="M160 220h90v14h-90zM166 234h8v96h-8zM236 234h8v96h-8zM238 130h12v94h-12z"/>')

const strokes = {
  sari: 'M62 34C40 18 16 34 26 54c10 18 44 18 42 42-2 22-40 26-52 8M84 88c4-20 26-26 28-10 0 14-24 20-26 6 12 8 26-4 28-14-2 14 0 24 10 20 12-6 14-28 24-28 4 8-10 26 0 28 12 0 16-60 28-80 6-10 10 4 0 28-10 26-22 50-12 54 14 2 20-34 32-34 6 8-12 28 0 30 16 0 36-34 74-40M40 122c70-14 160-18 250-12',
  budi: 'M40 112C52 70 62 40 70 24c30-10 46 14 14 40 40-4 36 44-20 46M112 74c-8 18-6 34 6 32s16-20 18-32c-4 18-2 32 8 30 14-2 20-30 34-30-16-4-28 28-12 30 14 0 26-46 32-80-10 40-18 78-6 80M222 76c-6 14-8 28 2 28 20 0 30-40 70-52M30 126c60 4 120-8 200 2',
}
export const signaturePath = strokes.sari
export const signature = (who: keyof typeof strokes = 'sari', wobble = 0) =>
  uri(320, 140, `<rect width="320" height="140" fill="#fff"/><path transform="rotate(${wobble} 160 70) translate(0 ${wobble})" d="${strokes[who]}" fill="none" stroke="#16307a" stroke-width="${3.6 - Math.abs(wobble) * 0.15}" stroke-linecap="round" stroke-linejoin="round"/>`)
export const blankPaper = uri(320, 140, '<rect width="320" height="140" fill="#fff"/><path d="M40 112h240" stroke="#d5dad8" stroke-width="2"/>')

/** A scanned letter with a signature at the bottom right. */
const line = (y: number, w: number) => `<rect x="60" y="${y}" width="${w}" height="7" rx="3" fill="#b9bfbc"/>`
export const letter = uri(480, 640, `<rect width="480" height="640" fill="#f7f6f1"/><rect x="60" y="56" width="170" height="14" rx="4" fill="#5d6663"/>${[110, 130, 150, 170, 210, 230, 250, 270, 290, 330, 350, 370].map((y, i) => line(y, [350, 330, 360, 210, 345, 360, 325, 350, 160, 355, 340, 240][i])).join('')}<g transform="translate(236 420) scale(.62)"><path d="${strokes.sari}" fill="none" stroke="#16307a" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></g><rect x="250" y="520" width="150" height="7" rx="3" fill="#b9bfbc"/>`)
export const letterSignature = { x: 0.5, y: 0.66, w: 0.4, h: 0.13 }
/** Eyes, nose and mouth in the casual portrait, as fractions of the image. */
export const casualPoints = [[121, 161], [179, 161], [157, 196], [128, 223], [172, 223]].map(([x, y]) => {
  const a = (-5 * Math.PI) / 180, dx = x - 150, dy = y - 300
  return { x: (150 + dx * Math.cos(a) - dy * Math.sin(a)) / 300, y: (300 + dx * Math.sin(a) + dy * Math.cos(a)) / 380 }
})

/** A short vowel-like hum, generated on the spot, so playback and the waveform have something real to show. */
export function hum(seconds = 5): Blob {
  const rate = 8000, n = rate * seconds, v = new DataView(new ArrayBuffer(44 + n * 2))
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) {
    const t = i / rate, f = 165 + 18 * Math.sin(t * 2.3)
    const word = Math.max(0, Math.sin(t * 5.2) * Math.sin(t * 1.3 + 0.6)) ** 0.7
    const s = Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t) + 0.25 * Math.sin(8 * Math.PI * f * t)
    v.setInt16(44 + i * 2, s * word * 7000, true)
  }
  return new Blob([v.buffer], { type: 'audio/wav' })
}
