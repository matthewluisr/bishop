import type { Square } from './board'
import type { ThingName } from './things'

/**
 * Every page has its own square, all of them light, because a bishop never leaves its color. White's begins on f1, so that's the start page.
 * What people open most is one straight move away from it: e2, d3, c4, b5 and a6. Pages that belong together stand together, and nothing is more than two moves away.
 * Pages that are tabs of one another share a square, and so do the parts of a page. Each square is used once, except that a8 stays empty: that's where a page that doesn't exist is.
 */
const services = {
  'full-check': 'e2', 'spoof-detection': 'd3', 'face-matching': 'c4', 'face-detection': 'b5', 'face-search-inhouse': 'a6', 'face-search-external': 'b7', 'face-liveness': 'd5', 'face-attributes': 'd7',
  'voice-liveness': 'g4', 'voice-biometrics': 'f5', 'voice-identification': 'h5', 'signature-extraction': 'e4', 'signature-biometrics': 'h3',
  'nudity-detection': 'c6', 'sensitive-crop': 'c8', 'deepfake-detection': 'e8', 'image-quality-check': 'a4', 'image-enhancer': 'b3', 'image-cropper': 'c2', 'encoding-converter': 'a2',
  'decision-model': 'f3', 'signature-simulation': 'd1', 'model-registry': 'b1',
} satisfies Record<string, Square>
const pages: Record<string, Square> = { '/': 'f1', '/docs': 'g2', '/about': 'h1', '/users': 'f7', '/roles': 'g8', '/requests': 'g6', '/activity': 'e6', '/design': 'h7' }
export const nowhere: Square = 'a8'
export function squareOf(path: string): Square {
  const [, first, second] = path.split('/')
  return first === 's' ? (services[second as keyof typeof services] ?? nowhere) : first === 'full-check' ? services['full-check'] : (pages[`/${first}`] ?? nowhere)
}
/** The four steps of the full check, one square after the other along a diagonal. */
export const steps: Square[] = ['e2', 'f3', 'g4', 'h5']
/** Where the bishop stands while someone reads about a group on the start page. From one to the next it's a single straight move, all the way around the board. */
export const stops = { '': 'f1', face: 'f1', voice: 'h3', signature: 'f5', screening: 'd7', image: 'b5', models: 'e2', recent: 'g4', manage: 'h5' } satisfies Record<string, Square>
/** What stands next to the bishop then, and at which stop it's seen. Those are on dark squares, where no page is, so they're never in its way. */
export const stands: { name: ThingName; at: Square; by: Square }[] = [{ name: 'voice', at: 'g3', by: stops.voice }, { name: 'signature', at: 'e5', by: stops.signature }, { name: 'screening', at: 'c7', by: stops.screening }, { name: 'image', at: 'a5', by: stops.image }, { name: 'half', at: 'd2', by: stops.models }, { name: 'clock', at: 'f4', by: stops.recent }, ...(['g5', 'f6', 'g7'] as const).map(at => ({ name: 'pawn' as const, at, by: stops.manage }))]
