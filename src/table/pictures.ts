/** What `npm run bake` and `npm run stills` have made, by name. */
const files = (all: Record<string, unknown>) => Object.fromEntries(Object.entries(all).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url as string])) as Record<string, string | undefined>
/** Which light reaches which part of a piece, and what falls on the board around it. */
export const baked = files(import.meta.glob('./baked/*.png', { eager: true, query: '?url', import: 'default' }))
/** Still pictures of the board, made by the same renderer: for the first moment, and for computers that can't draw it themselves. */
export const stills = files(import.meta.glob('./stills/*.webp', { eager: true, query: '?url', import: 'default' }))
export const stone = files(import.meta.glob('./stone/*.webp', { eager: true, query: '?url', import: 'default' }))
