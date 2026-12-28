import { config } from '../config'
import { faces } from '../art/mark'

/**
 * Two faces looking at each other. The space between them is a chess bishop, so it's whatever color is behind the mark.
 * The faces take the text color. It's drawn in 20 by 20 squares, so it's sharp at 40 pixels, 60, 80 and so on. Smooth copies for use elsewhere are in `brand/`.
 */
export const Mark = ({ className, size = 40 }: { className?: string; size?: number }) => <svg viewBox="0 0 20 20" width={size} height={size} className={className} fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d={faces} /></svg>
export const Logo = () => <span className="logo flex items-center gap-3 text-[1.45rem] font-[680] tracking-[-.03em]"><Mark />{config.productName}</span>
