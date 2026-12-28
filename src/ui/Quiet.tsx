import type { ReactNode } from 'react'
import type { Scene } from '../art/plates'
import { Picture, Print } from './Picture'

/** A whole page with one message: it isn't there, or someone can't use it. Behind it is the picture of the start page, in gray and standing still. Color comes with the services themselves. */
export function QuietPage({ title, scene, action, more, children }: { title: string; scene?: Scene; action?: ReactNode; more?: ReactNode; children?: ReactNode }) {
  return <div className="two"><section data-clear="left up down" className="words open"><div className="@container"><h1 className="say title">{title}</h1>{children && <p className="mt-4 max-w-[34em] text-xl">{children}</p>}{action && <div className="mt-8">{action}</div>}{more}</div></section><Picture full quiet gray scene={scene} /></div>
}

/** A list with nothing in it. The bishop waits beside the words. `low`: something else comes after it. */
export function Empty({ title, action, low, children }: { title: string; action?: ReactNode; low?: boolean; children?: ReactNode }) {
  return <div className={low ? 'empty low' : 'empty'}><Print gray x={0.77} bare={0.5} /><div><h2 className="say mid">{title}</h2>{children && <p className="mt-3 text-lg">{children}</p>}{action && <div className="mt-7">{action}</div>}</div></div>
}
