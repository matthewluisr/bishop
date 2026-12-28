/** More of the same made-up people, for the pages that check many photos at once. Only the demo has them. */
import ayu3 from './examples/ayu-3.webp'
import citra2 from './examples/citra-2.webp'
import laptop from './examples/copy-laptop.webp'
import phone from './examples/copy-phone.webp'
import print from './examples/copy-print.webp'
import tablet from './examples/copy-tablet.webp'
import dedi2 from './examples/dedi-2.webp'
import lestari2 from './examples/lestari-2.webp'
import { at, faces, portraits as p } from './samples'

export const album: [who: string, url: string][] = [
  ['ayu', p.sariId], ['ayu', p.sariCasual], ['ayu', ayu3], ['bagus', p.man], ['bagus', p.manCasual], ['citra', p.veil], ['citra', citra2], ['dedi', p.elder], ['dedi', dedi2], ['lestari', p.bobTwo], ['lestari', lestari2],
]
/** Photos of a laptop, a print, a tablet and a phone that show one of them. */
export const copies = [laptop, print, tablet, phone]
Object.assign(faces, {
  [ayu3]: at(0.12, 0.134, 0.758, 0.598, 0.395, 0.379, 0.614, 0.388, 0.496, 0.505, 0.401, 0.559, 0.587, 0.567),
  [citra2]: at(0.116, 0.131, 0.74, 0.584, 0.367, 0.372, 0.588, 0.362, 0.482, 0.478, 0.399, 0.55, 0.585, 0.539),
  [dedi2]: at(0.132, 0.123, 0.781, 0.617, 0.406, 0.374, 0.628, 0.366, 0.519, 0.486, 0.435, 0.572, 0.621, 0.565),
  [lestari2]: at(0.104, 0.139, 0.758, 0.599, 0.378, 0.384, 0.598, 0.394, 0.477, 0.508, 0.384, 0.565, 0.566, 0.574),
})
