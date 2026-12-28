import type { Scene } from './stage'

/** How the board is seen on each kind of page. */
export interface Look extends Pick<Scene, 'rise' | 'light' | 'calm' | 'rests' | 'instead'> {
  /** For the still picture that stands in for it: the bishop's foot and height in window heights. */
  still: { foot: number; tall: number; /** How far the picture goes to the left and the right of the bishop, in window heights. */ reach: [left: number, right: number] }
}
const start = { still: { foot: 0.905, tall: 0.78, reach: [1.8, 0.9] as [number, number] }, rise: 0.15 }
const quiet = { ...start, light: 0.55, calm: [0.87, 0.38] as [number, number], rests: true }
export const views = {
  /** Someone sits at the board. The words stand on the wall to the left. */
  start,
  /** The same in the evening, before someone has signed in: only one side of the bishop is lit. */
  evening: { ...start, rise: 0.13, light: 0, calm: [0.79, 0.21] },
  /** A page with one message, in a little less light. */
  quiet,
  /** The same for a page that isn't there: its square is empty. */
  nowhere: { ...quiet, instead: 'nothing' },
  /** For one that someone may not open: a pawn is in the way. */
  stopped: { ...quiet, instead: 'pawn' },
  /** And for one that's switched off: the bishop lies on its side. */
  lying: { ...quiet, instead: 'lying' },
  /** A check: photos stand to the left and the right of the bishop. */
  check: { still: { foot: 0.66, tall: 0.42, reach: [1.25, 1.25] }, rests: true },
  /** A low strip of the board beside the name of a page. */
  strip: { still: { foot: 0.24, tall: 0.17, reach: [1.1, 0.85] }, calm: [2.6, 0.9], rests: true },
} satisfies Record<string, Look>
export type ViewName = keyof typeof views
