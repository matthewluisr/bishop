/**
 * How everything looks from each side of the board: White's is the light mode, Black's the dark one. Everything that has a color is here.
 * `room` is the color of the wall behind the board, and of the page where words stand on it. Change it together with `--paper` in `index.css`.
 */
type RGB = [number, number, number]
/** From a screen's color to amounts of light, and a little more or less of it. */
export const lit = (hex: string, much = 1) => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return much * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) }) as RGB
/** What an answer does to the light: green means yes, red means no, and brass yellow that a person needs to look. */
export const tones = ['plain', 'yes', 'no', 'look'] as const
export type Tone = (typeof tones)[number]
export interface Look {
  room: RGB
  /** Light on the wall behind the piece, how much of it, and how far it reaches in heights of the piece. */
  pool: [...RGB, number]; around: [number, number]
  /** The dark and the light squares, the frame, its letters, and the brass in it. */
  squares: [RGB, RGB]; frame: RGB; letters: RGB; brass: RGB; marked: RGB
  /** How much each lamp, and the open room, does on the board. Together they're about 1. */
  share: RGB[]; /** How far the lamp reaches on the board, and how light it is beyond that. */ reach: [number, number]
  /** How polished the board is, and from where on the far end of it goes over into the wall. */
  polish: number; haze: [number, number]
  /** The lamps on the pieces, the open room, what the board gives back, and how bright the large lamp is in the polish. */
  key: RGB; left: RGB; right: RGB; open: RGB; below: RGB; box: RGB; paper: RGB; scan: RGB
  /** The wall and the ceiling, as they show in the polish. */
  air: [RGB, RGB]
  /** In the order of `glaze` in `solids.ts`: color, and how matte. */
  glazes: [...RGB, number][]
  /** What the outline of a piece takes on, and how much, for each answer. The faces beside it are only seen if it stands out from the wall. How narrow it is, and the light an answer throws on the board and the wall. */
  edge: number; rim: Record<Tone, [...RGB, number]>; glow: Record<Tone, [...RGB, number]>
}
const g = (hex: string, matte = 0): [...RGB, number] => [...lit(hex), matte], c = (hex: string, much: number, a: number): [...RGB, number] => [...lit(hex, much), a]
export const looks: [white: Look, black: Look] = [
  {
    room: lit('#dedbcd'), pool: [0.8, 0.8, 0.79, 1], around: [0.7, 0.95],
    squares: [lit('#2a5236'), lit('#f1ead8')], frame: lit('#ddd5bf'), letters: lit('#4a553d'), brass: lit('#b28d3f'), marked: lit('#dcc06a'),
    share: [lit('#fffaf0', 0.72), lit('#fffaf0', 0.11), lit('#fffaf0', 0.08), lit('#eef0ea', 0.16)], reach: [44, 0.55], polish: 0.24, haze: [1.4, 3.3],
    key: lit('#fffaf0', 0.72), left: lit('#fffaf2', 0.2), right: lit('#f7f4ec', 0.15), open: lit('#f3f4f0', 0.36), below: lit('#d5d2c4', 0.42), box: [4.2, 4.2, 4.1], paper: lit('#fffdf8', 0.95), scan: lit('#fff3d0', 1.4),
    air: [lit('#d6d3c5', 0.86), lit('#9a9a90', 0.9)],
    glazes: [g('#f7f3e9', 0.2), g('#d9ab55'), g('#3c6a49', 1), g('#d3c6a8', 1), g('#234a37'), g('#fffdf8', 1), g('#ffffff', 1), g('#ffffff')],
    edge: 1.5, rim: { plain: c('#4a5243', 1, 0.9), yes: c('#1f7a4c', 1, 0.95), no: c('#c2301c', 1, 0.95), look: c('#b9821a', 1, 0.95) }, glow: { plain: c('#000000', 1, 0), yes: c('#58c98a', 1, 0.55), no: c('#ff5c66', 1, 0.5), look: c('#ffc93e', 1, 0.6) },
  },
  {
    room: lit('#15110d'), pool: [2.7, 2.45, 2.1, 1], around: [0.55, 0.8],
    squares: [lit('#1f3b27'), lit('#a3a07c')], frame: lit('#241d16'), letters: lit('#cdb77c'), brass: lit('#c9a95a'), marked: lit('#c4a653'),
    share: [lit('#fff0d2', 0.72), lit('#ffe9c6', 0.11), lit('#ffe9c6', 0.11), lit('#fff3df', 0.09)], reach: [25, 0.05], polish: 0.42, haze: [1.3, 2.7],
    key: lit('#ffd8a8', 0.62), left: lit('#ffdcb4', 0.2), right: lit('#ffc98c', 0.12), open: lit('#fff1df', 0.09), below: lit('#6b6044', 0.35), box: lit('#ffe3bd', 4.2), paper: lit('#fff0d8', 0.42), scan: lit('#ffe2ac', 0.8),
    air: [lit('#2b231b'), lit('#8d7a62', 0.9)],
    glazes: [g('#231b15', 0.1), g('#e0b25c'), g('#24402c', 1), g('#5b4a35', 1), g('#2f6a4b'), g('#fffdf6', 1), g('#ffffff', 1), g('#ffffff')],
    edge: 2.5, rim: { plain: c('#ffdca8', 1.15, 1), yes: c('#8fdb9a', 1.2, 1), no: c('#ff7a78', 1.2, 1), look: c('#f2c14e', 1.2, 1) }, glow: { plain: c('#000000', 1, 0), yes: c('#5fc77a', 0.7, 0.8), no: c('#ff4a58', 0.8, 0.75), look: c('#f2b63a', 0.8, 0.8) },
  },
]
