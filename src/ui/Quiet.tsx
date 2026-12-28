import type { ReactNode } from 'react'
import type { Scene } from '../art/scenes'
import { Wall } from './Wall'

/** A whole page with one message: it isn't there, or someone can't use it. The opening in the wall is mostly closed again. */
export function QuietPage({ title, scene, action, more, children }: { title: string; scene?: Scene; action?: ReactNode; more?: ReactNode; children?: ReactNode }) {
  return <div className="on-wall black two"><Wall scene={scene} shut /><section className="open short"><div className="@container"><h1 className="say title">{title}</h1>{children && <p className="mt-4 max-w-[34em] text-xl">{children}</p>}{action && <div className="mt-8">{action}</div>}{more}</div></section></div>
}

/** A list with nothing in it: a piece of the wall, with the bishop beside the words. `low`: something else comes after it. */
export function Empty({ title, action, low, children }: { title: string; action?: ReactNode; low?: boolean; children?: ReactNode }) {
  return <div className={`on-wall boxed empty ${low ? 'low' : ''}`}><Wall boxed="side" /><div><h2 className="say mid">{title}</h2>{children && <p className="mt-3 text-lg">{children}</p>}{action && <div className="mt-7">{action}</div>}</div></div>
}
