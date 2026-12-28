import type { ReactNode } from 'react'
import type { Scene } from '../art/shapes'
import { Still, useWater } from './Water'

/** A whole page with one message: it isn't there, or someone can't use it. The bishop stands over it in gray. Color comes with the services themselves. */
export function QuietPage({ title, scene = 'bishop', action, more, children }: { title: string; scene?: Scene; action?: ReactNode; more?: ReactNode; children?: ReactNode }) {
  useWater({ scene, at: 'room', says: 'plain' })
  return <div className="pond"><section className="open"><i data-water aria-hidden="true" className="space" /><h1 className="say title">{title}</h1>{children && <p className="mx-auto mt-4 max-w-[34em] text-xl">{children}</p>}{action && <div className="mt-8 flex flex-wrap justify-center gap-3">{action}</div>}{more}</section><Still /></div>
}

/** A list with nothing in it. `low`: something else comes after it. */
export function Empty({ title, action, low, children }: { title: string; action?: ReactNode; low?: boolean; children?: ReactNode }) {
  return <div className={low ? 'empty low' : 'empty'}><h2 className="say mid">{title}</h2>{children && <p className="mt-3 text-lg text-quiet">{children}</p>}{action && <div className="mt-7">{action}</div>}</div>
}
