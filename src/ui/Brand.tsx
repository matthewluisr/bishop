import { config } from '../config'
import { useMode } from '../lib/mode'
import { stills } from '../table/pictures'

/** The mark, and the area behind the space in it. `small` has fewer details and a bolder cut. */
const shapes = {
  large: 'M60 17.8C52.95 22.55 42.8 27.2 42.8 40.6C42.8 49.6 50.22 54.15 53.9 60.8C54.82 62.46 53.79 64.85 51.3 65.9C49.09 66.84 47.71 68.22 47.4 70.4C47.11 72.48 51.49 73.4 51.6 76.5C51.67 78.4 49.78 79.89 47.7 79.6C49.56 80 51.14 81.7 51 84.4C50.85 87.2 47.05 87.81 46.8 90.2C46.55 92.59 49.15 93.6 49.2 96.4C49.29 101.6 44.99 105.78 39 106.2C34.01 106.55 28.8 111.6 28.8 120C9.92 119.6 0 110.08 0 88V32C0 9.92 9.92 0 32 0H88C110.08 0 120 9.92 120 32V88C120 110.08 110.08 119.6 91.2 120C91.2 111.6 85.99 106.55 81 106.2C75.01 105.78 70.71 101.6 70.8 96.4C70.85 93.6 73.45 92.59 73.2 90.2C72.95 87.81 69.15 87.2 69 84.4C68.86 81.7 70.44 80 72.3 79.6C70.22 79.89 68.33 78.4 68.4 76.5C68.51 73.4 72.89 72.48 72.6 70.4C72.29 68.22 70.91 66.84 68.7 65.9C66.21 64.85 65.18 62.46 66.1 60.8C69.78 54.15 77.2 49.6 77.2 40.6C77.2 27.2 67.05 22.55 60 17.8ZM60 3.2A5.6 5.6 0 1 0 60 14.4A5.6 5.6 0 1 0 60 3.2ZM61.46 46.46L58.14 43.14L87.84 13.44L91.16 16.76Z',
  small: 'M60 20.4C52.54 25.43 40.82 30.2 40.6 42.6C40.47 50 52.88 53.85 53.8 62.6C54.07 65.19 46.44 66.83 46 70.4C45.71 72.78 51.09 74.2 51.2 77.4C51.31 80.6 46.17 81.8 46 85C45.84 88 50.2 89.6 50.2 93.6C50.2 99 44.4 105.38 38 105.6C31.4 105.83 26.24 113 26 120C9.92 119.6 0 110.08 0 88V32C0 9.92 9.92 0 32 0H88C110.08 0 120 9.92 120 32V88C120 110.08 110.08 119.6 94 120C93.76 113 88.6 105.83 82 105.6C75.6 105.38 69.8 99 69.8 93.6C69.8 89.6 74.16 88 74 85C73.83 81.8 68.69 80.6 68.8 77.4C68.91 74.2 74.29 72.78 74 70.4C73.56 66.83 65.93 65.19 66.2 62.6C67.12 53.85 79.53 50 79.4 42.6C79.18 30.2 67.46 25.43 60 20.4ZM60 3A6.8 6.8 0 1 0 60 16.6A6.8 6.8 0 1 0 60 3ZM62.87 49.67L57.93 44.73L91.87 10.78L96.82 15.73Z',
}
/**
 * Two faces looking at each other. The space between them is a chess bishop, so it's whatever color is behind the mark.
 * The faces take the text color. Use `small` below about 48 pixels. Copies for use elsewhere are in `brand/`.
 */
export const Mark = ({ className, small }: { className?: string; small?: boolean }) => <svg viewBox="0 0 120 120" className={className} fill="currentColor" aria-hidden="true"><path d={shapes[small ? 'small' : 'large']} /></svg>
export const Logo = () => <span className="flex items-center gap-2.5 text-[1.3rem] font-[680] tracking-[-.03em]"><Mark small className="h-[1.95rem]" />{config.productName}</span>
/** The bishop by itself, for a button or a line of text. Where there's room for it, use `Piece`. */
export const ChessBishop = ({ className = '' }: { className?: string }) => <svg viewBox="25 1 70 119" className={`bishop ${className}`} aria-hidden="true"><path d="M94 120C93.76 113 88.6 105.83 82 105.6C75.6 105.38 69.8 99 69.8 93.6C69.8 89.6 74.16 88 74 85C73.83 81.8 68.69 80.6 68.8 77.4C68.91 74.2 74.29 72.78 74 70.4C73.56 66.83 65.93 65.19 66.2 62.6C67.12 53.85 79.53 50 79.4 42.6C79.35 39.68 78.66 37.19 77.54 35.01L62.87 49.67L57.93 44.73L73.2 29.45C69.19 25.7 63.99 23.09 60 20.4C52.54 25.43 40.82 30.2 40.6 42.6C40.47 50 52.88 53.85 53.8 62.6C54.07 65.19 46.44 66.83 46 70.4C45.71 72.78 51.09 74.2 51.2 77.4C51.31 80.6 46.17 81.8 46 85C45.84 88 50.2 89.6 50.2 93.6C50.2 99 44.4 105.38 38 105.6C31.4 105.83 26.24 113 26 120ZM60 3A6.8 6.8 0 1 0 60 16.6A6.8 6.8 0 1 0 60 3Z" /></svg>
/** The piece from the board, as a small picture of it. */
export const Piece = () => <img src={stills[`piece-${useMode()}`]} alt="" />
