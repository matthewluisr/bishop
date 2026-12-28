import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, api, type RunEvent, type RunInput } from '../../api'
import type { Service } from '../../data/services'
import { config } from '../../config'
import { useI18n } from '../../i18n'
import { runLocal } from '../../lib/local'
import { runQuality, waysFor } from '../../lib/quality'
import { useTab } from '../../lib/title'
import { useMe } from '../../session'
import { useToast } from '../../ui'
import { statusChanged } from '../status'

/** Runs one check and tracks its progress. Inputs stay untouched, whatever happens. */
export function useJob({ id, runsIn }: Service) {
  const [event, setEvent] = useState<RunEvent | null>(null), ctrl = useRef<AbortController | null>(null), began = useRef(0), { t, lang } = useI18n(), toast = useToast(), { find, ask } = waysFor(useMe().services), quality = id === 'image-quality-check', sends = runsIn === 'engine' || (quality && (find || ask))
  const reset = useCallback(() => { ctrl.current?.abort(); ctrl.current = null; setEvent(null) }, [])
  const run = useCallback(async (input: RunInput) => {
    ctrl.current?.abort(); began.current = Date.now()
    const c = (ctrl.current = new AbortController())
    try { for await (const e of quality ? runQuality(input.a!, { find, ask }, config.full.questions.map(q => q[lang]), c.signal) : runsIn === 'browser' ? runLocal(id, input) : api.run(id, input, c.signal)) if (!c.signal.aborted) setEvent(e) }
    catch (e) { if (!c.signal.aborted) setEvent({ type: 'failed', code: e instanceof ApiError ? e.code : 'unavailable' }) }
    if (sends && !c.signal.aborted) statusChanged()
  }, [id, runsIn, quality, sends, find, ask, lang])
  /** For the Stop button. It ignores the second half of a double click on the button that started the check. */
  const stop = () => { if (Date.now() - began.current > 600) { reset(); toast(t('stopped')) } }
  useEffect(() => () => ctrl.current?.abort(), [])
  useTab(event?.type === 'progress' && t('b_working'), t(event?.type === 'failed' ? 'tabNoResult' : 'tabDone'))
  return { event, run, reset, stop, /** Whether anything goes to an engine. */ sends, running: event?.type === 'progress', /** Still on its way to the engine. */ sending: event?.type === 'progress' && event.step === 'uploading', done: event?.type === 'done' ? event : null, failed: event?.type === 'failed' ? event.code : null }
}
export type Job = ReturnType<typeof useJob>
