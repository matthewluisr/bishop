import type { Place } from '../data/services'
import sheet from './drawings.txt?raw'

/** Every drawing in `drawings.txt`: its name, then 16 rows of 16 squares. `#` is the first color and `o` the second. */
const drawings = new Map<string, [string, string]>()
for (const block of sheet.trim().split(/\n(?=[/a-z])(?![#.o]{16})/)) {
  const [name, ...rows] = block.split('\n')
  const runs = (c: string) => rows.flatMap((row, y) => [...row.matchAll(new RegExp(`\\${c}+`, 'g'))].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join('')
  drawings.set(name, [runs('#'), runs('o')])
}
/** Two colors, in squares that are 2 pixels wide, or 3 with `large`. They're decoration: the name always stands next to them. */
const Two = ({ of, large, className }: { of: string; large?: boolean; className: string }) => { const d = drawings.get(of); return d ? <svg viewBox="0 0 16 16" width={large ? 48 : 32} height={large ? 48 : 32} shapeRendering="crispEdges" aria-hidden="true" className={`duo shrink-0 ${className}`}><path d={d[0]} /><path d={d[1]} /></svg> : null }
export const ServiceIcon = ({ id, large, className = '' }: { id: Place['id']; large?: boolean; className?: string }) => <Two of={id} large={large} className={className} />
export const PageIcon = ({ to, large, className = '' }: { to: string; large?: boolean; className?: string }) => <Two of={to} large={large} className={className} />
