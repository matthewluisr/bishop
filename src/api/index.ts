import { config } from '../config'
import { runExample } from './examples'
import { httpApi } from './http'
import { mockApi } from './mock/mockApi'
import type { BishopApi } from './types'

const own: BishopApi = config.server ? httpApi : mockApi
export const api: BishopApi = { ...own, run: (id, input, signal) => (input.a?.example || input.b?.example ? runExample(id, input, signal) : own.run(id, input, signal)) }
export * from './types'
