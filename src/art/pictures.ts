/** The photos in `pictures/`, by file name. Most of them are only seen through the lens on the start page. */
export const pictures = Object.fromEntries(Object.entries(import.meta.glob<string>('./pictures/*.{png,jpg,jpeg,webp}', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ''), url])) as Record<string, string | undefined>
