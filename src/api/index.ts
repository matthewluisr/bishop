import { config } from '../config'
import { httpApi } from './http'
import { mockApi } from './mock/mockApi'
import type { BishopApi } from './types'

export const api: BishopApi = config.server ? httpApi : mockApi
export * from './types'
