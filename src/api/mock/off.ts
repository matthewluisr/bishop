/** Stands in for the sample data in the server build, so none of it ships. */
import type { About } from '../../data/about'
import type { Key } from '../../i18n'
import type { BishopApi, Sample } from '../types'
export const mockApi = null as unknown as BishopApi
export const resetDemo = () => {}
export const endDemoSession = () => {}
export const scenarios: Record<string, string[]> = {}
export const accounts: [string, Key][] = []
export const demo = { get: () => '', set: () => {} }
export const useScenario = () => ''
export const samplesFor = async (): Promise<{ a?: Sample; b?: Sample }> => ({})
export const batchSamples = (): Sample[] => []
export const sampleAbout: About = { team: [], contact: '' }
export const DesignPage = () => null
export const DemoPanel = () => null
export const portraits = { sariCasual: '' }
