/** The browser tools. They work the same with or without a server, and files never leave the computer. */
import { api, ApiError, type RunEvent, type RunInput, type RunResult } from '../api'
import type { ServiceId } from '../data/services'
import { crop, loadImage, measure } from './images'
import { fromBase64, toBase64 } from './media'

async function work(id: ServiceId, input: RunInput, smallest: number): Promise<RunResult> {
  if (id === 'image-cropper') return { kind: 'image', ...(await crop(input.a!.url, input.options!.box!)) }
  if (id === 'image-quality-check') {
    const m = await measure(input.a!.url), b = Math.round(m.brightness * 100)
    return { kind: 'quality', checks: [
      { key: 'resolution', pass: Math.min(m.W, m.H) >= smallest, detail: `${m.W} × ${m.H} px` },
      { key: 'sharpness', pass: m.sharpness >= 9, detail: `${Math.min(100, Math.round(m.sharpness * 4))}/100` },
      { key: 'brightness', pass: b >= 25 && b <= 85, detail: `${b}%` }] }
  }
  if (input.a) return { kind: 'text', text: await toBase64(input.a.url) }
  const f = fromBase64(input.text ?? '')
  if (!f) throw new ApiError('invalidText')
  if (f.media === 'image') await loadImage(f.url).catch(() => { throw new ApiError('invalidText') })
  return { kind: 'media', media: f.media, url: f.url, extension: f.extension }
}
/** `smallest` is the least a picture may measure on its short side, in pixels. */
export async function* runLocal(id: ServiceId, input: RunInput, smallest = 480): AsyncGenerator<RunEvent> {
  const start = Date.now(), example = !!input.a?.example, report = async (code: 'ok' | ApiError['code']) => { if (!example) await api.logLocal(id, code, Math.round((Date.now() - start) / 1000)).catch(() => {}) }
  yield { type: 'progress', step: 'analysing' }
  try {
    const result = await work(id, input, smallest)
    await report('ok')
    yield { type: 'done', result, at: new Date().toISOString(), ...(example && { example }) }
  } catch (e) {
    const code = e instanceof ApiError ? e.code : 'invalidFile'
    await report(code)
    yield { type: 'failed', code }
  }
}
