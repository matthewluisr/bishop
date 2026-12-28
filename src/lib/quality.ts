/**
 * Whether a photo is good enough for a face check. The Quality check page and the full face check judge it the same way.
 * What counts is the face, not the room behind it, so the face is found first and only that is judged. The decision model answers a few questions about it, for people who can use that model.
 * For everyone else, and when the model doesn't answer, size, sharpness and brightness are measured on the person's own computer.
 */
import { api, ApiError, type ErrorCode, type QualityCheck, type RunEvent, type Sample } from '../api'
import { config } from '../config'
import type { ServiceId } from '../data/services'
import { asPhoto } from './carry'
import { measured } from './local'
import { measure } from './images'

/** From here on, the decision model's yes counts as one. */
const LIKELY = 0.5
export const saidYes = (chances: { name: string; value: number }[]) => (chances.find(c => c.name === 'yes')?.value ?? 0) >= LIKELY

/** What the Quality check page can do for someone, by the services they can use. */
export interface Ways { find: boolean; ask: boolean }
export const waysFor = (services: ServiceId[]): Ways => ({ find: services.includes('face-detection'), ask: config.full.quality === 'ask' && services.includes('decision-model') })
/** One of the standard questions, in either language. */
export const standardOne = (question: string) => config.full.questions.find(q => q.en === question || q.id === question)
/** The least a picture may measure on its short side, in pixels. */
export const smallest = (what: 'face' | 'photo') => (what === 'face' ? config.full.smallestFace : config.full.smallestPhoto)

/** An engine that can't be used right now. Anything else, such as a file nobody can open, is a problem with the photo. */
const away: ErrorCode[] = ['unavailable', 'serviceOff', 'forbidden']
/** The same events, with a refusal as the last one instead of an error. */
async function* calmly(id: ServiceId, ...rest: [Parameters<typeof api.run>[1], AbortSignal]): AsyncGenerator<RunEvent> {
  try { yield* api.run(id, ...rest) } catch (e) { yield { type: 'failed', code: e instanceof ApiError ? e.code : 'unavailable' } }
}

/**
 * Puts the questions to the decision model. Yes has to mean that the photo is good. How large the face is gets measured here, because a model sees a resized copy and can't tell.
 * The standard questions always go in the same language, so an answer doesn't depend on the language of the page. The page shows them in its own.
 * With `instead`, the photo is measured when the model can't be used, and the result says so. That's only right for the standard questions: measuring says nothing about someone's own.
 */
export async function* askAbout(photo: Sample, what: 'face' | 'photo', questions: string[], instead: boolean, signal: AbortSignal): AsyncGenerator<RunEvent> {
  let last: RunEvent | undefined
  for await (const e of calmly('decision-model', { a: photo, options: { questions: questions.map(q => ({ kind: 'yesNo', text: standardOne(q)?.[config.full.askIn] ?? q, options: [] })) } }, signal)) if (e.type === 'progress') yield e; else last = e
  if (signal.aborted) return
  const items = last?.type === 'done' && last.result.kind === 'answers' ? last.result.items : [], code = last?.type === 'failed' ? last.code : 'unavailable'
  if (last?.type === 'done' && items.length === questions.length) {
    const { W, H } = await measure(photo.url), size: QualityCheck = { key: 'resolution', pass: Math.min(W, H) >= smallest(what), detail: `${W} × ${H} px` }
    yield { ...last, result: { kind: 'quality', checks: [...items.map((asked): QualityCheck => ({ key: 'asked', pass: saidYes(asked.chances), detail: '', asked })), size] } }
  } else if (instead && away.includes(code)) yield { type: 'done', at: new Date().toISOString(), result: { kind: 'quality', checks: await measured(photo.url, smallest(what)), note: 'noModel' } }
  else yield { type: 'failed', code }
}

/** The whole Quality check: finds the face, then judges only that. A photo without a face is measured as it is, so it also works for a scan. */
export async function* runQuality(photo: Sample, { find, ask }: Ways, questions: string[], signal: AbortSignal): AsyncGenerator<RunEvent> {
  const start = Date.now(), example = !!photo.example
  const report = async (code: 'ok' | ErrorCode) => { if (!example) await api.logLocal('image-quality-check', code, Math.round((Date.now() - start) / 1000)).catch(() => {}) }
  let face: Sample | undefined, note: 'noFace' | 'noFind' | undefined, end: RunEvent | undefined
  try {
    if (find) for await (const e of calmly('face-detection', { a: photo }, signal)) {
      if (e.type === 'progress') yield e.step === 'analysing' ? { ...e, step: 'finding' } : e
      else if (e.type === 'failed') { if (e.code === 'noFace') note = 'noFace'; else if (away.includes(e.code)) note = 'noFind'; else end = e }
      else if (e.result.kind === 'face') face = { ...photo, edited: true, ...(await asPhoto(e.result.url, photo.name.replace(/(\.\w+)?$/, '-face.png'))) }
    }
    if (signal.aborted) return
    const it = face ?? photo, what = face ? 'face' : 'photo'
    // Questions about a face make no sense without one.
    if (!end && ask && note !== 'noFace') for await (const e of askAbout(it, what, questions, true, signal)) { if (e.type === 'progress') yield e.step === 'uploading' && !find ? e : e.step === 'slow' ? e : { ...e, step: 'judging' }; else end = e }
    else if (!end) { yield { type: 'progress', step: 'analysing' }; end = { type: 'done', at: new Date().toISOString(), result: { kind: 'quality', checks: await measured(it.url, smallest(what)) } } }
    if (signal.aborted) return
  } catch { end = { type: 'failed', code: 'invalidFile' } } // Nothing in it can be shown, so it isn't a picture.
  end ??= { type: 'failed', code: 'unavailable' }
  if (end.type === 'done' && end.result.kind === 'quality') { await report('ok'); yield { ...end, ...(example && { example }), result: { ...end.result, ...(face && { face: face.url }), ...(note && { note: end.result.note ? 'noEngine' : note }) } } }
  else { if (end.type === 'failed' && end.code === 'invalidFile') await report(end.code); yield end } // Any other refusal came from an engine, and is in the log under its name.
}
