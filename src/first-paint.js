// Picks light or dark before anything is drawn, so a dark page never flashes white. `vite.config.ts` puts it at the top of the page.
{
  let mode = null
  try { mode = localStorage.getItem('bishop-mode') } catch { /* Nothing remembered. */ }
  document.documentElement.dataset.mode = mode ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
}
