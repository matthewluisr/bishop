// Runs before anything is drawn. `vite.config.ts` puts it at the top of the page.
{
  const root = document.documentElement
  // Light or dark, so a dark page never flashes white.
  let mode = null
  try { mode = localStorage.getItem('bishop-mode') } catch { /* Nothing remembered. */ }
  root.dataset.mode = mode ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  // The board: the side of a square, a multiple of four pixels that grows with the text, and the column where the picture on the start page begins.
  const fit = () => {
    const w = innerWidth, s = 4 * Math.round(Math.min(21, Math.max(16, w * .005 + 8.8)) * .7)
    root.style.setProperty('--s', `${s}px`); root.style.setProperty('--x0', String(Math.round(w / 2 / s)))
  }
  fit(); addEventListener('resize', fit)
}
