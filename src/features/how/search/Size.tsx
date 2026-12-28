import { useState, type ReactNode } from 'react'
import { searching as says } from '../../../data/how'
import { useI18n } from '../../../i18n'
import { Segmented } from '../../../ui'
import { small, useFill } from '../Story'
import { COLS, file, ON_FILE, own } from './data'

const cut = (i: number) => ({ backgroundImage: `url(${file})`, backgroundSize: `${COLS * 100}% ${(ON_FILE / COLS) * 100}%`, backgroundPosition: `${((i % COLS) / (COLS - 1)) * 100}% ${(Math.floor(i / COLS) / (ON_FILE / COLS - 1)) * 100}%` })
/** The 90 others, and the order in which they'd go wrong: scattered, but always the same. */
const people = Array.from({ length: ON_FILE }, (_, i) => i).filter(i => !own.includes(i)), turn = new Map([...people].sort((a, b) => ((a * 37) % 97) - ((b * 37) % 97)).map((i, n) => [i, n]))
const RATES = { often: 1e4, seldom: 1e6, rarely: 1e8 }
/** A slider from 0 to 1 stands for 100 to 10 million people, in round numbers. */
const FROM = 2, TO = 7, sizeOf = (v: number) => { const n = 10 ** (FROM + v * (TO - FROM)), unit = 10 ** Math.floor(Math.log10(n)); return Math.round(n / unit) * unit }

/** How many people who aren't on file would be taken for someone who is, for a list of any length. */
export function Size({ children }: { children: ReactNode }) {
  const { tx, num } = useI18n(), fill = useFill(), [at, setAt] = useState(0.6), [rate, setRate] = useState<keyof typeof RATES>('seldom')
  // The chance that at least one of so many comparisons goes wrong.
  const list = sizeOf(at), wrong = Math.round(people.length * -Math.expm1(list * Math.log1p(-1 / RATES[rate])))
  return (
    <div>
      <div className="lead mb-[clamp(1.1rem,4vh,3.5rem)] grid gap-x-[var(--col)] gap-y-8 lg:grid-cols-2">
        <div>{children}</div>
        <div className="grid content-end gap-5"><div><p aria-hidden="true" className="mb-2 font-semibold">{tx(says.mix)}</p><Segmented label={tx(says.mix)} value={rate} onChange={setRate} options={(Object.keys(RATES) as (keyof typeof RATES)[]).map(k => [k, tx(says[k])])} /></div>
          <p role="status" className="say text-[clamp(1.7rem,2.3vw,2.9rem)] leading-tight">{fill(says.get, { n: num(wrong), all: num(people.length) })}</p>{small(tx(says.size3))}</div>
      </div>
      <div aria-hidden="true" className="crowd">{people.map(i => { const taken = turn.get(i)! < wrong; return <i key={i} className={`aspect-square rounded-[16%] transition-[opacity,box-shadow] duration-300 ${taken ? 'opacity-100 ring-[3px] ring-no' : 'opacity-40'}`} style={cut(i)} /> })}</div>
      <div className="mt-4 px-6"><div className="relative"><input type="range" min={0} max={1} step={0.01} value={at} onChange={e => setAt(+e.target.value)} aria-label={tx(says.people)} aria-valuetext={num(list)} className="on-axis block" />
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-strong px-3 py-1 font-semibold whitespace-nowrap text-ground tabular-nums" style={at > 0.6 ? { right: `calc(${(1 - at) * 100}% + 26px)` } : { left: `calc(${at * 100}% + 26px)` }}>{num(list)}</span></div>
        <div aria-hidden="true" className="relative mt-1.5 h-6 text-sm text-quiet tabular-nums">{[2, 3, 4, 5, 6, 7].map(e => <span key={e} className="absolute top-1 -translate-x-1/2 whitespace-nowrap" style={{ left: `${((e - FROM) / (TO - FROM)) * 100}%` }}>{num(10 ** e)}</span>)}</div>
        <p aria-hidden="true" className="mt-1.5 text-right text-sm text-quiet">{tx(says.people)}</p></div>
    </div>
  )
}
