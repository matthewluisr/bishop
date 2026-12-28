import type { ReactNode } from 'react'
import { blocks, pieces, type Piece } from '../../lib/written'

const here = () => location.href.split('#')[0] + '#'
const line = (p: Piece, i: number): ReactNode => {
  if (typeof p === 'string') return p
  if ('bold' in p) return <b key={i} className="font-semibold">{p.bold.map(line)}</b>
  // A link to a page of this site opens here. Any other opens beside it, so nobody loses their work.
  return <a key={i} href={p.link} {...(p.link.startsWith(here()) ? {} : { target: '_blank', rel: 'noreferrer' })} className="textlink">{p.text}</a>
}
const say = (text: string) => pieces(text).map(line)

/** Text that someone wrote in Bishop. It's drawn piece by piece and never treated as HTML. */
export function Written({ text, level }: { text: string; level: 3 | 4 }) {
  const H = `h${level}` as const
  return (
    <div className="grid max-w-[68ch] gap-4 text-lg leading-relaxed wrap-anywhere whitespace-pre-line">
      {blocks(text).map((b, i) => {
        if (b.kind === 'heading') return <H key={i} className="say mt-4 text-2xl leading-tight first:mt-0">{say(b.text)}</H>
        if (b.kind === 'steps') return <ol key={i} start={b.start} className="grid list-outside list-decimal gap-2 pl-7 marker:font-semibold">{b.items.map((x, n) => <li key={n} className="pl-1.5">{say(x)}</li>)}</ol>
        if (b.kind === 'list') return <ul key={i} className="grid gap-2">{b.items.map((x, n) => <li key={n} className="flex gap-3"><span aria-hidden="true" className="flex h-[1lh] shrink-0 items-center"><i className="h-[2px] w-3 bg-strong" /></span><span className="min-w-0">{say(x)}</span></li>)}</ul>
        return <p key={i}>{say(b.text)}</p>
      })}
    </div>
  )
}
