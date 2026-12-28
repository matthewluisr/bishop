/** Counting for the pages that check many files. Everything here runs in the browser and nothing is kept. */
export interface Scored { key: string; score: number; answer?: boolean }

export const BINS = 20, NEAR = 0.05
export const binOf = (score: number) => Math.max(0, Math.min(BINS - 1, Math.floor(score * BINS + 1e-9)))
export const isNear = (score: number, threshold: number) => Math.abs(score - threshold) <= NEAR + 1e-9
/** True when the threshold would put this one on the wrong side. Unknown answers are never wrong. */
export const isWrong = (r: Scored, threshold: number) => r.answer !== undefined && r.score >= threshold !== r.answer

/** `wrong` scored too high to be stopped, `missed` scored too low to get through. */
export function mistakes(rows: Scored[], threshold: number) {
  let yes = 0, no = 0, wrong = 0, missed = 0
  for (const r of rows) if (r.answer) { yes++; if (r.score < threshold) missed++ } else if (r.answer === false) { no++; if (r.score >= threshold) wrong++ }
  return { yes, no, wrong, missed }
}
const steps = Array.from({ length: 101 }, (_, i) => i / 100)
/** The middle of the widest stretch of thresholds with the fewest mistakes. */
export function fewest(rows: Scored[]) {
  const all = steps.map(t => { const m = mistakes(rows, t); return m.wrong + m.missed }), least = Math.min(...all)
  let best = [0, -1], from = -1
  all.forEach((n, i) => { if (n !== least) { from = -1; return } if (from < 0) from = i; if (i - from > best[1] - best[0]) best = [from, i] })
  return { threshold: Math.round((best[0] + best[1]) / 2) / 100, mistakes: least }
}
/** The gentlest threshold that makes none of one kind of mistake. */
export function none(rows: Scored[], kind: 'wrong' | 'missed') {
  const threshold = (kind === 'wrong' ? steps : [...steps].reverse()).find(t => mistakes(rows, t)[kind] === 0)
  return threshold === undefined ? null : { threshold, other: mistakes(rows, threshold)[kind === 'wrong' ? 'missed' : 'wrong'] }
}
/** What a file name says it belongs to: its folder in the ZIP, or the name without the number at the end. */
export const groupOf = (name: string) => (name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : name.replace(/\.\w+$/, '').replace(/[\s_-]*\(?\d+\)?$/, '')).trim().toLowerCase()
