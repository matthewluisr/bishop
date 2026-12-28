import { useCallback, useEffect, useLayoutEffect, useRef, type HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLElement> { as?: 'div' | 'nav' | 'ul'; /** What the plate looks like. */ plate?: string }
/** One plate behind a list. It goes along with the pointer and the keyboard, and comes in squares at every item. Mark the items with `data-stop`. */
export function Follow({ as: Tag = 'div', plate = 'bg-tint', className = '', children, ...more }: Props) {
  const box = useRef<HTMLElement>(null), mark = useRef<HTMLElement>(null), at = useRef<Element | null>(null)
  const place = useCallback((el: Element | null) => {
    const m = mark.current
    at.current = el
    if (!m) return // The list has gone, and what had the focus in it says so on its way out.
    delete m.dataset.on
    if (!el) return
    const a = el.getBoundingClientRect(), b = box.current!.getBoundingClientRect()
    if (!a.width) return
    Object.assign(m.style, { width: `${a.width}px`, height: `${a.height}px`, transform: `translate(${a.left - b.left + box.current!.scrollLeft}px, ${a.top - b.top}px)` })
    m.dataset.on = ''
  }, []), home = useCallback(() => place(null), [place])
  // The item under the pointer may be gone after a change, and a window that changes its size moves all of them.
  useLayoutEffect(() => { if (at.current && !box.current!.contains(at.current)) home() })
  useEffect(() => { const size = new ResizeObserver(() => { if (at.current) home() }); size.observe(box.current!); return () => size.disconnect() }, [home])
  const over = (e: { target: EventTarget }) => { const el = (e.target as Element).closest('[data-stop]'); if (el && el !== at.current && box.current!.contains(el)) place(el) }
  return (
    <Tag {...more} ref={box as never} className={`relative isolate ${className}`} onPointerOver={over} onPointerLeave={home} onFocus={(e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) over(e) }} onBlur={(e: React.FocusEvent) => { if (!e.currentTarget.contains(e.relatedTarget)) home() }}>
      {Tag === 'ul' ? <li aria-hidden="true" role="presentation" className="contents"><i ref={mark} className={`follow ${plate}`} /></li> : <i ref={mark} aria-hidden="true" className={`follow ${plate}`} />}
      {children}
    </Tag>
  )
}
