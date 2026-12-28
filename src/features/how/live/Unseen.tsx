import { useMemo, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { spoofing as says } from '../../../data/how'
import { useI18n } from '../../../i18n'
import { small, useFill } from '../Story'
import { all, EACH, KINDS, PEOPLE, PHOTOS } from './data'
import { everyKind, isCopy, judge } from './learn'

/** Measured the same way, with 32 numbers about color, brightness, edges and sharpness for every square, and the learning settings that suit them best. */
const simple = 57
const cut = (i: number) => ({ backgroundImage: `url(${all})`, backgroundSize: `${EACH * 100}% ${PEOPLE * 100}%`, backgroundPosition: `${((i % EACH) / (EACH - 1)) * 100}% ${(Math.floor(i / EACH) / (PEOPLE - 1)) * 100}%` })
const photos = Array.from({ length: PHOTOS }, (_, i) => i), copies = photos.filter(isCopy), live = photos.filter(i => !isCopy(i))

/** Lets people take kinds of copies away from the training, and see what slips through then. */
export function Unseen({ children }: { children: ReactNode }) {
  const { tx, num } = useI18n(), fill = useFill(), [kinds, setKinds] = useState(everyKind), taken = useMemo(() => judge(kinds), [kinds])
  const tile = (i: number) => <i key={i} className={`aspect-5/6 rounded-[14%] transition-[opacity,box-shadow] duration-300 ${taken[i] === isCopy(i) ? 'opacity-45' : 'ring-[3px] ring-no'}`} style={cut(i)} />
  return (
    <div>
      <div className="lead mb-[clamp(1.1rem,3.4vh,3rem)] grid gap-x-[var(--col)] gap-y-6 lg:grid-cols-2"><div>{children}</div><div className="grid content-end gap-3"><p role="status" className="say text-[clamp(1.5rem,2vw,2.5rem)] leading-tight">{fill(says.tally, { a: num(copies.filter(i => taken[i]).length), n: num(copies.length), b: num(live.filter(i => !taken[i]).length), m: num(live.length) })}</p>{small(fill(says.fair, { n: num(simple), all: num(PHOTOS) }))}</div></div>
      <div className="kinds"><div role="group" aria-label={tx(says.learnsFrom)}>{Array.from({ length: KINDS }, (_, k) => <div key={k} className="min-w-0">
        <button type="button" aria-pressed={kinds[k]} onClick={() => setKinds(kinds.map((v, i) => (i === k ? !v : v)))} className={`mb-2.5 flex min-h-11 w-full items-center gap-2 rounded-full border px-3 text-left leading-tight font-semibold ${kinds[k] ? 'border-strong bg-strong text-ground' : 'border-edge hover:bg-tint'}`}><span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-full ${kinds[k] ? 'bg-ground text-strong' : 'border border-edge'}`}>{kinds[k] && <Check size={13} strokeWidth={3.4} />}</span>{tx(says.names[k + 1])}</button>
        <div aria-hidden="true" className="grid grid-cols-3 gap-1.5">{copies.filter(i => i % EACH === EACH - KINDS + k).map(tile)}</div></div>)}</div>
        <div className="min-w-0"><p className="mb-2.5 flex min-h-11 items-center font-semibold">{tx(says.live36)}</p><div aria-hidden="true" className="people">{live.map(tile)}</div></div></div>
    </div>
  )
}
