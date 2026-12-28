const less = matchMedia('(prefers-reduced-motion: reduce)')
/** Someone asked their computer for less movement: everything stands still and changes at once. */
export const calm = () => less.matches
export const onCalm = (f: () => void) => less.addEventListener('change', f)
