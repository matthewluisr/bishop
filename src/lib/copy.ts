/** Puts text on the clipboard. Browsers only offer that to pages with a secure address, so there's an older way for a server without one. */
export async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* Not on this address. */ }
  const was = document.activeElement as HTMLElement | null, el = Object.assign(document.createElement('textarea'), { value: text, readOnly: true })
  el.style.cssText = 'position: fixed; opacity: 0; pointer-events: none'
  ;(was?.closest('dialog') ?? document.body).append(el); el.select() // While a window is open, nothing outside it can be selected.
  const done = document.execCommand('copy')
  el.remove(); was?.focus()
  return done
}
