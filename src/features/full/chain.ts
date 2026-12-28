import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, api, type ErrorCode, type RunEvent, type RunInput, type Sample } from '../../api'
import type { ServiceId } from '../../data/services'
import { asPhoto } from '../../lib/carry'
import { runLocal } from '../../lib/local'
import { askAbout, smallest } from '../../lib/quality'
import { statusChanged } from '../status'

/** In the order they run, which is also their place on the board. */
export const steps = ['find', 'quality', 'live', 'match'] as const
export type StepId = (typeof steps)[number]

/** What someone can change about the full check. `config.full` has the standard. */
export interface Plan {
  /** By putting questions to the decision model, or measured on the person's own computer. */
  quality: 'measure' | 'ask'; questions: string[]
  /** What each step gets: the cut-out face, or the photo as it was taken. */
  gets: Record<Exclude<StepId, 'find'>, 'face' | 'photo'>
  engines: Partial<Record<ServiceId, string>>
  /** Whether it stops at the first step that doesn't pass. */
  stops: boolean
}
export const serviceOf = (step: StepId, plan: Pick<Plan, 'quality'>): ServiceId => (step === 'find' ? 'face-detection' : step === 'live' ? 'spoof-detection' : step === 'match' ? 'face-matching' : plan.quality === 'ask' ? 'decision-model' : 'image-quality-check')

export type Done = Extract<RunEvent, { type: 'done' }>
/** Passed, for a person to look at, or not passed. */
export type Says = 'yes' | 'look' | 'no'
/** Why a step is left out: no access, switched off by an administrator, no second photo, or because the person said so. */
export type Why = 'locked' | 'off' | 'noPhoto' | 'chosen'
export type State =
  | { at: 'next' } | { at: 'now'; sending: boolean; slow: boolean } | { at: 'done'; done: Done; says: Says; /** What it was given. */ got: 'face' | 'photo' }
  | { at: 'failed'; code: ErrorCode } | { at: 'out'; why: Why }

/** A photo that isn't good enough, and a score between the two answers, are for a person to look at. */
const judge = ({ result: r }: Done): Says =>
  r.kind === 'quality' ? (r.checks.every(c => c.pass) ? 'yes' : 'look')
  : r.kind !== 'verdict' || r.verdict === 'match' || r.verdict === 'real' ? 'yes' : r.verdict === 'inconclusive' ? 'look' : 'no'

export interface Given { photo: Sample; other?: Sample; plan: Plan }
const blank: State[] = steps.map(() => ({ at: 'next' }))

/**
 * Runs the steps one after the other. Each is an ordinary check of its own service, so access, the activity log and the engines work as they do on the page of that service.
 * It stops at a step that doesn't pass or doesn't answer, and `run` goes on from any step, with what the ones before it found.
 * `instead` says whether the photo may be measured when the decision model doesn't answer.
 */
export function useChain(out: (step: StepId, given: Given) => Why | null, instead: (plan: Plan) => boolean) {
  const [states, setStates] = useState(blank), [face, setFace] = useState<Sample>(), ctrl = useRef<AbortController | null>(null), began = useRef(0), ask = useRef({ out, instead })
  ask.current = { out, instead }
  const reset = useCallback(() => { ctrl.current?.abort(); ctrl.current = null; setStates(blank); setFace(undefined) }, [])
  useEffect(() => () => ctrl.current?.abort(), [])
  const run = useCallback(async (from: number, given: Given, was: State[] = blank, cut?: Sample) => {
    ctrl.current?.abort(); began.current = Date.now()
    const c = (ctrl.current = new AbortController()), { photo, other, plan } = given, now = steps.map((_, i) => (i < from ? was[i] : blank[i]))
    const put = (i: number, s: State) => { now[i] = s; setStates([...now]) }
    setStates([...now]); if (!from) { cut = undefined; setFace(undefined) }
    for (let i = from; i < steps.length; i++) {
      const step = steps[i], why = ask.current.out(step, given)
      if (why) { put(i, { at: 'out', why }); continue }
      const id = serviceOf(step, plan), got = step !== 'find' && cut && plan.gets[step] === 'face' ? 'face' : 'photo', a = got === 'face' ? cut! : photo
      const input: RunInput = { a, ...(step === 'match' && { b: other }), options: { engine: plan.engines[id] } }
      put(i, { at: 'now', sending: true, slow: false })
      let last: State = { at: 'failed', code: 'unavailable' }
      try {
        for await (const e of id === 'image-quality-check' ? runLocal(id, input, smallest(got)) : step === 'quality' ? askAbout(a, got, plan.questions, ask.current.instead(plan), c.signal) : api.run(id, input, c.signal)) {
          if (c.signal.aborted) return
          if (e.type === 'progress') put(i, { at: 'now', sending: e.step === 'uploading', slow: e.step === 'slow' })
          else last = e.type === 'done' ? { at: 'done', done: e, says: judge(e), got } : { at: 'failed', code: e.code }
        }
        if (last.at === 'done' && last.done.result.kind === 'quality' && last.done.result.note === 'noModel') api.logLocal('image-quality-check', 'ok', 0).catch(() => {}) // The model's silence is in the log already.
        if (last.at === 'done' && last.done.result.kind === 'face') { cut = { kind: 'photo', edited: true, isSample: photo.isSample, example: photo.example, ...(await asPhoto(last.done.result.url, photo.name.replace(/(\.\w+)?$/, '-face.png'))) }; if (!c.signal.aborted) setFace(cut) }
      } catch (e) { last = { at: 'failed', code: e instanceof ApiError ? e.code : 'unavailable' } }
      if (c.signal.aborted) return
      put(i, last)
      if (id !== 'image-quality-check') statusChanged()
      if (last.at === 'failed' || (plan.stops && last.at === 'done' && last.says !== 'yes')) return
    }
  }, [])
  /** For the Stop button. It ignores the second half of a double click on the button that started it. */
  const stop = () => { if (Date.now() - began.current <= 600) return false; ctrl.current?.abort(); ctrl.current = null; setStates(s => s.map(x => (x.at === 'now' ? { at: 'next' } : x))); return true }
  const now = states.findIndex(s => s.at === 'now'), last = states.reduce((at, s, i) => (s.at === 'next' ? at : i), -1)
  return {
    states, face, run, reset, stop, /** The step that's running, or -1. */ now, running: now >= 0, /** The last step that has been dealt with, or -1. */ last,
    /** Where it stands still, with steps left to do, or because the last one failed. */
    held: now < 0 && last >= 0 && (last < steps.length - 1 || states[last].at === 'failed') ? last : -1, over: now < 0 && last === steps.length - 1 && states[last].at !== 'failed',
    /** Leaves the photo and everything found before step `i` as it is. */ forget: (i: number) => setStates(s => s.map((x, n) => (n < i ? x : blank[n]))),
  }
}
