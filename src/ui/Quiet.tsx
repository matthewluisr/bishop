import type { ReactNode } from 'react'
import { useMode } from '../lib/mode'
import type { Square } from '../table/board'
import { stills } from '../table/pictures'
import { Stand } from '../table/Table'
import type { ViewName } from '../table/views'

/** A whole page with one message: it isn't there, or someone can't use it. The board shows the same in less light than usual, and nothing moves by itself. */
export function QuietPage({ title, at, view = 'quiet', action, more, children }: { title: string; at?: Square; view?: ViewName; action?: ReactNode; more?: ReactNode; children?: ReactNode }) {
  return <div className="two"><section className="open @container"><div className="words"><h1 className="say title">{title}</h1>{children && <p className="mt-4 max-w-[34em] text-xl">{children}</p>}{action && <div className="mt-8">{action}</div>}{more}</div></section>
    <div className="side"><div><Stand className="spot" fixed at={at} view={view} /></div></div></div>
}

/** A list with nothing in it, and an empty corner of the board beside the words. `low`: something else comes after it. */
export function Empty({ title, action, low, children }: { title: string; action?: ReactNode; low?: boolean; children?: ReactNode }) {
  return <div className={low ? 'empty low' : 'empty'}><img src={stills[`corner-${useMode()}`]} alt="" /><div><h2 className="say mid">{title}</h2>{children && <p className="mt-3 text-lg text-quiet">{children}</p>}{action && <div className="mt-7">{action}</div>}</div></div>
}
