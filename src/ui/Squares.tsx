import type { Tone } from './index'
import { Alert, Check, Eye, X, type Icon } from './icons'
import { AtWork } from './Reading'

/** What a square says: nothing yet, that an engine has it right now, that it's done (when one answer isn't enough), or the answer. */
export type Says1 = 'waiting' | 'working' | 'done' | Tone
const looks: Partial<Record<Says1, [string, Icon?]>> = { done: ['bg-strong text-ground', Check], good: ['bg-yes text-ground', Check], alert: ['bg-no text-ground', X], warn: ['bg-marker text-[#141414]', Eye], bad: ['bg-ink text-paper', Alert] }

/**
 * A bulk check as a board: one square for each file. It's empty until the engine has answered, and then it turns to the color of the answer.
 * With many files the squares get smaller and lose their signs. The list below says the same in words, so this is only for the eye.
 */
export function Squares({ of, dim }: { of: Says1[]; /** Which of them to step back, because something else was picked. */ dim?: (says: Says1) => boolean }) {
  const part = of.length > 400 ? 4 : of.length > 100 ? 2 : 1
  return (
    <div aria-hidden="true" className="flex flex-wrap" style={{ '--side': `calc(var(--s) / ${part})` } as React.CSSProperties}>{of.map((says, i) => {
      const [color, Sign] = looks[says] ?? []
      return <i key={i} className={`grid size-(--side) place-items-center ${i % 2 ? 'bg-tint' : 'bg-line'}`}>{color ? <i key={says} className={`fade col-start-1 row-start-1 grid size-(--side) place-items-center ${color} ${dim?.(says) ? 'opacity-20' : ''}`}>{part === 1 && Sign && <Sign />}</i> : says === 'working' && part === 1 && <AtWork />}</i>
    })}</div>
  )
}
