import { useCallback, useEffect, useLayoutEffect, useRef, type HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLElement> { as?: 'div' | 'nav' | 'ul'; /** What the drop looks like. `line` is a line under it. */ plate?: string; /** It goes along with the pointer and the keyboard. */ hover?: boolean; /** It rests on the current one. */ rest?: boolean; /** What it's called, for a change of page that moves it along. See `lib/motion.ts`. */ name?: string }
/** One drop behind a row or a list. It flows to whatever is pointed at, instead of every item lighting up by itself: the side that goes first is quicker, so it stretches on its way and settles when it's there. Mark the items with `data-stop`. */
export function Follow({ as: Tag = 'div', plate = 'rounded-2xl bg-tint', hover, rest, name, className = '', children, onPointerLeave, ...more }: Props) {
  const box = useRef<HTMLElement>(null), mark = useRef<HTMLElement>(null), at = useRef<Element | null>(null)
  const place = useCallback((el: Element | null) => {
    const m = mark.current, was = at.current
    at.current = el
    if (!m) return // The list has gone, and what had the focus in it says so on its way out.
    if (!el) { m.style.opacity = '0'; return }
    const a = el.getBoundingClientRect(), b = box.current!.getBoundingClientRect(), slid = box.current!.scrollLeft
    if (!a.width) { m.style.opacity = '0'; return }
    const x = a.left - b.left + slid, y = a.top - b.top, right = parseFloat(m.style.left) < x, down = parseFloat(m.style.top) < y
    if (!was || m.style.opacity === '0') m.style.transition = 'opacity .18s'
    else { m.style.transition = ''; for (const [side, first] of [['--r', right], ['--l', !right], ['--b', down], ['--t', !down]] as const) m.style.setProperty(side, first ? '.24s' : '.4s') }
    Object.assign(m.style, { opacity: '1', left: `${x}px`, top: `${y}px`, right: `${b.width - x - a.width}px`, bottom: `${b.height - y - a.height}px` })
  }, [])
  const home = useCallback(() => place((rest && box.current?.querySelector('[data-stop]:is([aria-current], [aria-pressed="true"])')) || null), [place, rest])
  useLayoutEffect(() => { if (rest && !(hover && box.current!.matches(':hover'))) home() }) // Only a plate that goes along with the pointer waits for it to leave.
  useEffect(() => { const size = new ResizeObserver(() => { if (at.current) home() }); size.observe(box.current!); return () => size.disconnect() }, [home])
  const over = (e: { target: EventTarget }) => { const el = (e.target as Element).closest('[data-stop]'); if (el && el !== at.current && box.current!.contains(el)) place(el) }
  return (
    <Tag {...more} ref={box as never} className={`relative isolate ${className}`} {...(hover && { onPointerOver: over, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { home(); onPointerLeave?.(e) }, onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) over(e) }, onBlur: (e: React.FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget)) home() } })}>
      {Tag === 'ul' ? <li aria-hidden="true" role="presentation" className="contents"><i ref={mark} data-plate={name} className={`follow ${plate}`} /></li> : <i ref={mark} data-plate={name} aria-hidden="true" className={`follow ${plate}`} />}
      {children}
    </Tag>
  )
}
