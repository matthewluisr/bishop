import { BLUE, luck, SKY } from './board'
import { piece } from './mark'

/*
 * Small drawings that the style sheet uses everywhere, made once when the page opens and kept as CSS variables:
 * six masks of 16 by 16 squares, each with more squares than the one before, the lower edge of the bar at the top, where it breaks up, and the chess piece for the slider.
 */
const svg = (w: number, h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${body}</svg>`)}")`
/** Squares as one path, with those next to each other in a row drawn as one. */
export const path = (w: number, h: number, on: (i: number, j: number) => boolean) => { let d = ''; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { let n = 1; while (i + n < w && on(i + n, j)) n++; d += `M${i} ${j}h${n}v1h-${n}z`; i += n } return d }

const root = document.documentElement.style, N = 16
;[0.12, 0.28, 0.46, 0.64, 0.8, 0.93].forEach((part, k) => root.setProperty(`--n${k + 1}`, svg(N, N, `<path d="${path(N, N, (i, j) => luck(i, j, 51) < part)}"/>`)))

/** Three rows of half squares. Few reach the third. */
const WIDE = 128, chance = [0.66, 0.27, 0.07], blue = (i: number, j: number) => luck(i, j, 52) < chance[j], sky = (i: number, j: number) => j > 0 && !blue(i, j) && luck(i, j, 53) < 0.035
root.setProperty('--fringe', svg(WIDE, 3, `<path fill="${BLUE}" d="${path(WIDE, 3, blue)}"/><path fill="${SKY}" d="${path(WIDE, 3, sky)}"/>`))

/** The handle of the slider on the page with score spreads, in both modes. */
for (const [mode, color] of [['l', '#141414'], ['d', '#ffffff']]) root.setProperty(`--piece-${mode}`, svg(12, 19, `<path fill="${color}" d="${piece}"/>`))
