const less = matchMedia('(prefers-reduced-motion: reduce)')
/** Someone asked their computer for less motion: everything stands still, and changes at once. */
export const calm = () => less.matches
