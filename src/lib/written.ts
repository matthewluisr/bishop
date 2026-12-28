/** Reads the few signs people use when they write a page: a heading, two kinds of list, bold and links. Everything else stays as typed. */
export type Block = { kind: 'heading' | 'text'; text: string } | { kind: 'list'; items: string[] } | { kind: 'steps'; items: string[]; start: number }
export type Piece = string | { bold: Piece[] } | { link: string; text: string }

const heading = /^#{1,6}\s+(.+)$/, bullet = /^[-*•]\s+(.+)$/, step = /^(\d{1,3})[.)]\s+(.+)$/
export const marker = /^(\s*)(#{1,6}|[-*•]|\d{1,3}[.)])\s+/

export function blocks(source: string): Block[] {
  const out: Block[] = []
  let open = false // False after an empty line: what follows starts something new.
  for (const raw of source.split(/\r\n?|\n/)) {
    const line = raw.trim(), last = out.at(-1), h = heading.exec(line), b = bullet.exec(line), n = step.exec(line)
    if (!line) { open = false; continue }
    if (h) { out.push({ kind: 'heading', text: h[1] }); open = false; continue }
    // Empty lines between the entries of a list don't break it. A second "1." does.
    if (b) { if (last?.kind === 'list') last.items.push(b[1]); else out.push({ kind: 'list', items: [b[1]] }) }
    else if (n) { if (last?.kind === 'steps' && (open || n[1] !== '1')) last.items.push(n[2]); else out.push({ kind: 'steps', items: [n[2]], start: Number(n[1]) }) }
    else if (open && last && 'items' in last) last.items[last.items.length - 1] += `\n${line}`
    else if (open && last) (last as { text: string }).text += `\n${line}`
    else out.push({ kind: 'text', text: line })
    open = true
  }
  return out
}

const signs = /(?<![\p{L}\p{N}])\*\*(?=\S)(.+?)(?<=\S)\*\*|\[([^\]\n]+)\]\(((?:[^\s()]|\([^\s()]*\))+)\)|(https?:\/\/[^\s<>]+)/gu
/** Only addresses that open a page or an email. Anything else, such as javascript:, is left as plain text. */
const safe = (url: string) => /^(https?:\/\/[^/\s]|mailto:\S)/i.test(url)

/** The end of a sentence isn't part of an address, and neither is a bracket that was opened before it. */
const trim = (url: string): string => { const cut = url.replace(/[.,;:!?'"\]*]+$/, ''); return cut.endsWith(')') && cut.split(')').length > cut.split('(').length ? trim(cut.slice(0, -1)) : cut }

export function pieces(text: string, plain = false): Piece[] {
  const out: Piece[] = []
  let at = 0
  for (const m of text.matchAll(signs)) {
    const [all, bold, name, target, bare] = m
    let used = all, piece: Piece | undefined
    if (bold !== undefined) piece = plain ? undefined : { bold: pieces(bold, true) }
    else if (target !== undefined) piece = safe(target) ? { link: target, text: name } : undefined
    else if (safe(bare)) { used = trim(bare); piece = { link: used, text: used } }
    if (!piece) continue
    if (m.index > at) out.push(text.slice(at, m.index))
    out.push(piece); at = m.index + used.length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}
