import type { ReactNode } from 'react'
import { config } from '../config'

/** The mark, and the area behind the space in it. `small` has fewer details and a bolder cut. */
const shapes = {
  large: 'M28.8 120C9.92 119.6 0 110.08 0 88V32C0 9.92 9.92 0 32 0H88C110.08 0 120 9.92 120 32V88C120 110.08 110.08 119.6 91.2 120C91.2 112 87.57 108.1 82.8 107.6C78.03 107.1 74.18 103.58 73.8 99.2C73.54 96.21 75.28 95.2 75.2 92.8C75.12 90.4 70.83 89.19 70.6 87C70.35 84.61 72.04 82.97 73.8 82.6C71.8 82.46 69.51 81.3 69.6 80C69.81 77.01 74.54 76.2 74.4 74.2C74.2 71.41 70.59 69.72 68 69.9C66 70.04 64.05 68.26 64.4 66.6C67.21 53.4 80.73 50.9 80.6 43.4C80.34 28.4 68.39 23.25 60 17.8C51.61 23.25 39.66 28.4 39.4 43.4C39.27 50.9 52.79 53.4 55.6 66.6C55.95 68.26 54 70.04 52 69.9C49.41 69.72 45.8 71.41 45.6 74.2C45.46 76.2 50.19 77.01 50.4 80C50.49 81.3 48.2 82.46 46.2 82.6C47.96 82.97 49.65 84.61 49.4 87C49.17 89.19 44.88 90.4 44.8 92.8C44.72 95.2 46.46 96.21 46.2 99.2C45.82 103.58 41.97 107.1 37.2 107.6C32.43 108.1 28.8 112 28.8 120ZM60 3.4A5.4 5.4 0 1 0 60 14.2A5.4 5.4 0 1 0 60 3.4ZM62.37 48.97L58.83 45.43L84.43 19.83L87.97 23.37Z',
  small: 'M25 120C9.92 119.6 0 110.08 0 88V32C0 9.92 9.92 0 32 0H88C110.08 0 120 9.92 120 32V88C120 110.08 110.08 119.6 95 120C95 112 91.97 107.9 87.2 107.4C82.43 106.9 78.78 103.38 78.4 99C78.14 96.01 79.5 95.4 79.4 92.4C79.3 89.6 73.9 88.6 73.8 85.6C73.66 81.6 79.2 81.19 79 78.4C78.79 75.41 75.6 73.29 72.4 73.4C70 73.48 67.05 71.57 67.4 69.6C69.66 56.8 83.13 53.9 83 46.4C82.74 31.4 67.97 25.97 60 20.8C52.03 25.97 37.26 31.4 37 46.4C36.87 53.9 50.34 56.8 52.6 69.6C52.95 71.57 50 73.48 47.6 73.4C44.4 73.29 41.21 75.41 41 78.4C40.8 81.19 46.34 81.6 46.2 85.6C46.1 88.6 40.7 89.6 40.6 92.4C40.5 95.4 41.86 96.01 41.6 99C41.22 103.38 37.57 106.9 32.8 107.4C28.03 107.9 25 112 25 120ZM60 3.2A6.8 6.8 0 1 0 60 16.8A6.8 6.8 0 1 0 60 3.2ZM62.82 54.02L57.58 48.78L88.38 17.98L93.62 23.22Z',
}
/**
 * Two faces looking at each other. The space between them is a chess bishop, so it's whatever color is behind the mark.
 * The faces take the text color. Use `small` below about 48 pixels. Copies for use elsewhere are in `brand/`.
 */
export const Mark = ({ className, small }: { className?: string; small?: boolean }) => <svg viewBox="0 0 120 120" className={className} fill="currentColor" aria-hidden="true"><path d={shapes[small ? 'small' : 'large']} /></svg>
export const Logo = () => <span className="flex items-center gap-3 text-[1.34rem] font-[680] tracking-[-.03em]"><Mark small className="h-[2.1rem]" />{config.productName}</span>

/** One face of the logo as a large dark area. Its size comes from `--u` in `index.css`. */
export const Half = ({ side, children, className = '' }: { side: 'l' | 'r'; children?: ReactNode; className?: string }) => <div className={`half on-stage ${side} ${className}`}>{children}</div>
