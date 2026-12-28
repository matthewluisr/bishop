import type { ReactNode } from 'react'
import { blocks, pieces, type Piece } from '../../lib/written'
import { serviceById } from '../../data/services'
import { starts } from '../../data/ways'
import { useI18n } from '../../i18n'
import { useMe } from '../../session'
import { partOf, placeNamed, tidy } from './page'
import { called, optionsOf, pageAt, pages, placeIds, places, type PlaceId } from './places'

/** While an answer comes in, a word in bold can still miss its end. */
const whole = (s: string) => { const at = s.lastIndexOf('**'); return s.split('**').length % 2 ? s : s.slice(0, at) + s.slice(at + 2) }

/** An answer from the assistant. It's drawn piece by piece and never treated as HTML. The name of a page, or of something on this page, can be pressed. */
export function Say({ text, onPage, onPlace }: { text: string; onPage: (id: string) => void; onPlace: (id: PlaceId) => void }) {
  const me = useMe(), { t, tx } = useI18n()
  const here = pageAt(location.hash.slice(1)), at = here && serviceById(here.id)
  /** A model sometimes writes the key it uses itself, such as start-button. Then the name on the page takes its place. */
  const named = (key: string) => {
    const page = pages.find(p => called(p.id) === key), place = placeIds.find(p => p === key), start = at && place === 'start-button' && starts[at.id], option = at && optionsOf(at.id).find(o => o.id === key)
    return page ? tx(page.name) : start ? t(start) : place ? tx(places[place][0]) : option ? tx(option.name) : key
  }
  /** Outside bold, only what can't be an ordinary word: “first-day” or “right-answers” can. */
  const words = (text: string) => text.replace(/\b[a-z0-9]+(?:-[a-z0-9]+)+\b/g, k => (k === 'start-button' || pages.some(p => serviceById(p.id) && called(p.id) === k) ? named(k) : k))
  const name = (written: string, key: number): ReactNode => {
    const [, bare, end] = written.match(/^(.*?)([.,:;!?]*)$/s)!, id = tidy(bare), said = (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(bare) ? named(bare) : bare) + end
    const page = id && (pages.find(p => Object.values(p.name).some(n => tidy(n) === id)) ?? pages.find(p => called(p.id) === id)), place = id && placeNamed(id)?.place
    if (page && (!page.need || me.permissions.includes(page.need)) && (!serviceById(page.id) || me.available.includes(page.id as never)) && here !== page) return <button key={key} type="button" onClick={() => onPage(page.id)} className="textlink text-left">{said}</button>
    if (place && partOf(place)) return <button key={key} type="button" onClick={() => onPlace(place)} className="textlink text-left">{said}</button>
    return <b key={key} className="font-semibold">{said}</b>
  }
  const plain = (p: Piece): string => (typeof p === 'string' ? p : 'bold' in p ? p.bold.map(plain).join('') : p.text)
  const say = (line: string) => pieces(line).map((p, i) => (typeof p === 'string' ? words(p) : 'bold' in p ? name(plain(p), i) : p.text)) // An address in an answer stays words: the model could have made it up.
  return <div className="grid gap-2.5 leading-relaxed wrap-anywhere whitespace-pre-line">{blocks(whole(text)).map((b, i) => (
    b.kind === 'steps' ? <ol key={i} start={b.start} className="grid list-outside list-decimal gap-1.5 pl-6 marker:font-semibold marker:text-quiet">{b.items.map((x, n) => <li key={n} className="pl-1">{say(x)}</li>)}</ol>
      : b.kind === 'list' ? <ul key={i} className="grid gap-1.5">{b.items.map((x, n) => <li key={n} className="flex gap-2.5"><span aria-hidden="true" className="flex h-[1lh] shrink-0 items-center"><i className="h-[1.5px] w-2.5 bg-yes" /></span><span className="min-w-0">{say(x)}</span></li>)}</ul>
        : <p key={i} className={b.kind === 'heading' ? 'font-semibold' : ''}>{say(b.text)}</p>))}</div>
}
