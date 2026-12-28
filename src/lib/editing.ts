import { marker } from './written'

/** What the buttons above a text do. */
export type Format = 'heading' | 'list' | 'steps' | 'bold' | 'link'

/** Puts text where the selection is, as if it were typed. The browser can then undo it, which it can't after setting the value. */
function type(el: HTMLTextAreaElement, text: string) {
  el.focus()
  if (el.selectionStart === el.selectionEnd && !text) return
  if (document.execCommand(text ? 'insertText' : 'delete', false, text)) return
  el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end'); el.dispatchEvent(new Event('input', { bubbles: true }))
}

/** `words` stands in for the words someone hasn't selected, and is left selected so typing replaces it. */
export function format(el: HTMLTextAreaElement, how: Format, words: string) {
  const all = el.value
  let from = el.selectionStart, to = el.selectionEnd
  if (how === 'bold' || how === 'link') {
    while (from < to && /\s/.test(all[from])) from++
    while (to > from && /\s/.test(all[to - 1])) to--
    const picked = all.slice(from, to)
    if (how === 'link') {
      const isAddress = /^https?:\/\/\S+$/.test(picked), name = isAddress ? words : picked.replace(/[[\]\n]/g, ' ') || words, target = isAddress ? picked : 'https://'
      el.setSelectionRange(from, to); type(el, `[${name}](${target})`)
      // The part still to fill in is selected.
      const at = isAddress ? from + 1 : from + name.length + 3
      return el.setSelectionRange(at, at + (isAddress ? name : target).length)
    }
    if (all.slice(from - 2, from) === '**' && all.slice(to, to + 2) === '**') { el.setSelectionRange(from - 2, to + 2); type(el, picked); return el.setSelectionRange(from - 2, to - 2) }
    const next = picked.includes('\n') ? picked.split('\n').map(l => { const m = marker.exec(l)?.[0] ?? '', rest = l.slice(m.length).trim(); return rest ? `${m}**${rest}**` : l }).join('\n') : `**${picked || words}**`
    el.setSelectionRange(from, to); type(el, next)
    return picked.includes('\n') ? el.setSelectionRange(from, from + next.length) : el.setSelectionRange(from + 2, from + next.length - 2)
  }
  if (to > from && all[to - 1] === '\n') to--
  from = from && all.lastIndexOf('\n', from - 1) + 1
  const end = all.indexOf('\n', to), stop = end < 0 ? all.length : end, lines = all.slice(from, stop).split('\n'), filled = lines.filter(l => l.trim())
  const is = { heading: /^\s*#{1,6}\s/, list: /^\s*[-*•]\s/, steps: /^\s*\d{1,3}[.)]\s/ }[how], on = filled.length > 0 && filled.every(l => is.test(l))
  let n = 0
  // Pressing the same button again takes the signs away.
  const next = lines.map(l => { const bare = l.replace(marker, ''); return on || (!l.trim() && lines.length > 1) ? bare : `${how === 'heading' ? '## ' : how === 'list' ? '- ' : `${++n}. `}${bare}` }).join('\n')
  el.setSelectionRange(from, stop); type(el, next)
  if (lines.length > 1) el.setSelectionRange(from, from + next.length)
}

/** Enter inside a list starts the next entry. On an empty one, it ends the list. */
export function nextEntry(el: HTMLTextAreaElement): boolean {
  const { value, selectionStart: at, selectionEnd: end } = el, from = at && value.lastIndexOf('\n', at - 1) + 1, line = value.slice(from, at), m = /^(\s*)(?:([-*•])|(\d{1,3})([.)]))\s+/.exec(line)
  if (!m || at !== end) return false
  if (line === m[0]) { el.setSelectionRange(from, at); type(el, '\n'); return true } // The empty line keeps what follows out of the list.
  type(el, `\n${m[1]}${m[2] ?? `${Number(m[3]) + 1}${m[4]}`} `)
  return true
}
