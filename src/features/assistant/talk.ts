import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type ToolCall, type Turn, type Where } from '../../api'
import { serviceById, type Lang } from '../../data/services'
import { withoutNumbers } from '../../lib/numbers'
import type { Done, useHands } from './hands'
import { pageShown, partOf, partsHere } from './page'
import { pageAt } from './places'
import type { Pointer, Step } from './Pointer'

export type Part =
  | { kind: 'text'; text: string }
  | { kind: 'act'; id: string; text: string; undo?: () => void; undone?: boolean; from?: string; at?: string }
  | { kind: 'point'; steps: Step[] }
  /** They did something on the page themselves, so the rest waits until they say so. */
  | { kind: 'held'; calls: ToolCall[] }
  /** What had to wait can't be done anymore, because the page has changed. */
  | { kind: 'gone' }
  | { kind: 'stopped' }
  | { kind: 'failed' }
export interface Entry { id: number; ask: string; /** Long numbers were left out. */ cut: boolean; parts: Part[]; busy: boolean }

/** How much of a conversation goes along with a question, and how often the model may look at what came of it. */
const KEEP = 24, ROUNDS = 5
const HELD = 'The person did something on the page themselves, so this wasn’t done.', STAYED: Done = { ok: false, text: 'This wasn’t done, because they stayed where they were.' }
/** After these, the model hears what's there now, and may want to point something out. */
const looks = ['open_page', 'open_guide', 'choose_option', 'search_services']

const where = (mode: Where['mode'], still: boolean): Where => {
  const path = pageShown(), about = path.startsWith('/docs/') ? path.slice(6) : ''
  return { page: pageAt(path)?.id ?? 'unknown', ...(serviceById(about) && { reading: about }), places: partsHere(), mode, still }
}
/** The last part of the conversation, from a question on: what came of an action makes no sense without the question. */
const recent = (turns: Turn[]) => { const from = Math.max(0, turns.length - KEEP), at = turns.findIndex((t, i) => i >= from && t.role === 'user'); return turns.slice(at < 0 ? turns.findLastIndex(t => t.role === 'user') : at) }

interface Job { stop: AbortController; taken: boolean }
/** One conversation. It's only here: a reload, signing out or a new conversation ends it. */
export function useTalk({ hands, pointer, lang, mode, still, onFail }: { hands: ReturnType<typeof useHands>; pointer: Pointer; lang: Lang; mode: Where['mode']; still: boolean; onFail: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([]), turns = useRef<Turn[]>([]), job = useRef<Job | null>(null), next = useRef(1), now = useRef({ lang, mode, still })
  now.current = { lang, mode, still }
  const change = useCallback((id: number, f: (e: Entry) => Entry) => setEntries(l => l.map(e => (e.id === id ? f(e) : e))), [])
  const add = useCallback((id: number, p: Part) => change(id, e => {
    const last = e.parts.at(-1)
    if (p.kind === 'text' && last?.kind === 'text') return { ...e, parts: [...e.parts.slice(0, -1), { kind: 'text', text: last.text + p.text }] }
    if (p.kind === 'point' && last?.kind === 'point') return { ...e, parts: [...e.parts.slice(0, -1), { kind: 'point', steps: [...last.steps.filter(s => s.place !== p.steps[0].place), ...p.steps] }] }
    return { ...e, parts: [...e.parts, p] }
  }), [change])
  const show = useCallback((id: number, call: ToolCall, d: Done) => {
    if (d.point) add(id, { kind: 'point', steps: [d.point] })
    else if (d.line) add(id, { kind: 'act', id: call.id, text: d.line, undo: d.undo, from: d.from, at: d.at })
  }, [add])

  const run = useCallback(async (id: number) => {
    const mine: Job = { stop: new AbortController(), taken: false }, { signal } = mine.stop, going = () => !mine.taken && !signal.aborted
    job.current = mine
    let said = false, seen = false, failed = false, moved = false, pointed = false, before = '', whole = ''
    try {
      for (let round = 0; round < ROUNDS && !signal.aborted; round++) {
        const turn: Extract<Turn, { role: 'assistant' }> = { role: 'assistant', text: '', calls: [] }, came = new Map<string, Done>(), held: ToolCall[] = []
        let line = Promise.resolve(), stayed = false
        // An answer that's cut off still counts, and every call needs to have come to something.
        const keep = () => { if (turn.text || turn.calls.length) turns.current.push(turn, ...turn.calls.map(c => ({ role: 'tool' as const, id: c.id, text: came.get(c.id)?.text ?? HELD }))) }
        try {
          for await (const e of api.talk(now.current.lang, recent(turns.current), signal)) {
            if (e.type === 'text') { const text = turn.text ? e.text : e.text.trimStart(); if (!text) continue; if (!turn.text && said) add(id, { kind: 'text', text: '\n\n' }); turn.text += text; said = true; whole += text; add(id, { kind: 'text', text }) }
            else {
              const call: ToolCall = { id: e.id, name: e.name, input: e.input }
              turn.calls.push(call)
              line = line.then(async () => { const d = !going() ? null : stayed ? STAYED : await hands.act(call, going); stayed ||= !!d?.stayed; if (d && going()) { came.set(call.id, d); show(id, call, d); seen ||= !!(d.point || d.line); pointed ||= !!d.point; moved ||= d.ok && ['open_page', 'choose_option'].includes(call.name) } else if (d?.ok) came.set(call.id, d); else held.push(call) })
            }
          }
          await line
        } catch (e) { await line; keep(); throw e }
        keep()
        if (signal.aborted) break
        if (held.length) { add(id, { kind: 'held', calls: held }); seen = true; break }
        if (!turn.calls.length) break
        const last = turn.calls.at(-1)!.name, wrong = [...came.values()].some(d => !d.ok), wants = JSON.stringify(turn.calls.map(c => [c.name, c.input]))
        if (wants === before) break // It's going round in circles.
        before = wants
        if (!wrong && said && !(looks.includes(last) && came.get(turn.calls.at(-1)!.id)?.line)) break
      }
      if (!pointed && going()) {
        for (const d of await hands.next(moved, whole, going)) add(id, { kind: 'point', steps: [d.point!] })
        const last = turns.current.findLast(t => t.role === 'tool')
        if (last && pointer.step) last.text += ` The page points at ${pointer.step.place} now.`
      }
      failed = !said && !seen
    } catch (e) { if (!signal.aborted && !(e instanceof ApiError && e.code === 'cancelled')) { failed = true; onFail() } }
    if (signal.aborted) add(id, { kind: 'stopped' })
    else if (failed) add(id, { kind: 'failed' })
    change(id, e => ({ ...e, busy: false }))
    if (job.current === mine) job.current = null
  }, [add, change, hands, onFail, pointer, show])

  const stop = useCallback(() => { job.current?.stop.abort(); job.current = null }, [])
  const send = useCallback((typed: string) => {
    const { text, cut } = withoutNumbers(typed.trim())
    if (!text) return
    stop(); pointer.clear()
    const id = next.current++
    turns.current.push({ role: 'user', text, where: where(now.current.mode, now.current.still) })
    setEntries(l => [...l.map(e => ({ ...e, busy: false })), { id, ask: text, cut, parts: [], busy: true }])
    run(id)
  }, [pointer, run, stop])
  /** Asks the last question again, after it failed. */
  const retry = useCallback(() => {
    const e = entries.at(-1)
    if (!e) return
    turns.current = turns.current.slice(0, turns.current.findLastIndex(t => t.role === 'user') + 1)
    change(e.id, x => ({ ...x, parts: [], busy: true })); run(e.id)
  }, [change, entries, run])
  const clear = useCallback(() => { stop(); pointer.clear(); turns.current = []; setEntries([]) }, [pointer, stop])
  const undo = useCallback((id: number, act: string) => change(id, e => ({ ...e, parts: e.parts.map(p => { if (p.kind !== 'act' || p.id !== act || !p.undo) return p; queueMicrotask(p.undo); return { ...p, undo: undefined, undone: true } }) })), [change])
  /** Does what had to wait, now that they say so. */
  const goOn = useCallback(async (id: number) => {
    const held = entries.find(e => e.id === id)?.parts.find(p => p.kind === 'held')
    if (!held) return
    stop()
    const mine: Job = { stop: new AbortController(), taken: false }, on = () => !mine.taken && !mine.stop.signal.aborted
    job.current = mine
    change(id, e => ({ ...e, busy: true, parts: e.parts.filter(p => p !== held) }))
    for (const call of held.calls) {
      if (!on()) break
      const d = await hands.act(call, on), turn = turns.current.find(t => t.role === 'tool' && t.id === call.id)
      if (turn?.role === 'tool') turn.text = d.text
      if (d.ok || (d.line && on())) show(id, call, d); else if (on()) add(id, { kind: 'gone' })
      if (!d.ok) break
    }
    change(id, e => ({ ...e, busy: false }))
    if (job.current === mine) job.current = null
  }, [add, change, entries, hands, show, stop])

  // Whoever does something on the page is in charge of it from then on. An answer in words goes on, but the page is left alone.
  useEffect(() => {
    const over = (e: Event) => {
      const el = e.target as Element
      if (!e.isTrusted || el.closest?.('.talk, .aside-note') || hands.asking()) return
      if (e instanceof KeyboardEvent && (['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'Tab', 'CapsLock', 'Escape'].includes(e.key) || e.ctrlKey || e.metaKey)) return
      if (job.current) job.current.taken = true
      if (e instanceof KeyboardEvent || !pointer.step) return
      // Pressing what it points at is the next step. Pressing anything else means they've seen it.
      if (partOf(pointer.step.place)?.contains(el) && pointer.at < pointer.steps.length - 1) { const at = pointer.at; setTimeout(() => { if (pointer.at === at) pointer.to(at + 1) }, 450) } else pointer.clear()
    }
    addEventListener('pointerdown', over, true); addEventListener('keydown', over, true)
    return () => { removeEventListener('pointerdown', over, true); removeEventListener('keydown', over, true) }
  }, [hands, pointer])
  useEffect(() => stop, [stop])
  return { entries, busy: !!entries.at(-1)?.busy, send, stop: useCallback(() => { stop(); pointer.clear() }, [pointer, stop]), retry, clear, undo, goOn }
}
