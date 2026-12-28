import { useEffect, useRef } from 'react'
import { config } from '../config'

let name = '', note = '', call = '', over = false
const write = () => { document.title = [call || note, name, config.productName].filter(Boolean).join(' · ') }
/** The page's name, in the browser's tab. */
export function useTitle(title: string) { useEffect(() => { name = title; write() }, [title]) }

/**
 * Says in the tab how far a check is, such as "18/55", so people can do something else meanwhile.
 * If they aren't looking when it ends, the tab says `ended` until they're back.
 */
export function useTab(now: string | false, ended: string) {
  const ran = useRef(false)
  useEffect(() => {
    if (now) { ran.current = true; over = false; note = now }
    else if (ran.current) { ran.current = false; over = document.hidden; note = over ? ended : '' }
    else return
    write()
  }, [now, ended])
  useEffect(() => () => { over = false; note = ''; write() }, [])
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && over) { over = false; note = ''; write() } })
/** Comes before anything else, for when nothing goes on without the person. */
export function useCall(text: string) { useEffect(() => { call = text; write(); return () => { call = ''; write() } }, [text]) }
