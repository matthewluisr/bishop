import { useEffect, useState, type ReactNode } from 'react'
import { batchSamples } from '../../api/mock/demo'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { useTab } from '../../lib/title'
import { useWork, type As } from '../../lib/work'
import { Ask, Button, buttonClass } from '../../ui'
import { Reading } from '../../ui/Reading'
import { Head } from './Frame'
import { DropArea, DropSign, FileLabel, useAnywhere, type useImages } from './inputs'
import type { useAnswers } from './Insights'
import { Purpose } from './Purpose'

type Images = ReturnType<typeof useImages>
interface Props { service: Service; top?: ReactNode; title: string; body: string; actions?: ReactNode; images: Images; max: number; kind?: 'photo' | 'signature'; busy: boolean; /** There are results to read. */ read: boolean; progress?: [number, number]; children: ReactNode }
/** A channel that fills as the work gets done. The ink moves at the end of the filled part, and only while an engine works. */
export const Progress = ({ at, on }: { at: number; on: boolean }) => <div className="relative h-7 overflow-hidden rounded-full bg-line"><div className="absolute inset-y-0 left-0 rounded-full bg-strong transition-[width] duration-300 ease-out" style={{ width: `${at * 100}%` }} /><Reading on={on} kind="bar" progress={at} /></div>
/** The full-width frame for checking many files at once. */
export function Board({ service, top, title, body, actions, images, max, kind = 'photo', busy, read, progress, children }: Props) {
  const { t } = useI18n(), empty = !images.items.length, over = useAnywhere(images.take, !busy)
  return (
    <div className="flex-1 pb-32"><Head service={service} top={top} busy={busy} label={read ? 'howToRead' : 'howItWorks'} /><div className="wrap">
      <div className={`flex flex-wrap items-end justify-between gap-x-10 gap-y-5 border-t border-line pt-6 ${top ? '' : 'mt-5'}`}><div aria-live="polite" data-ask={read ? 'answer' : undefined} className="min-w-0"><h2 className="say mid">{title}</h2>{body && <p className="mt-1.5 max-w-[60ch] text-lg text-quiet">{body}</p>}</div>{!empty && <div className="flex flex-wrap items-center gap-3">{actions}</div>}</div>
      {images.note && <p role="alert" className="mt-4 font-semibold text-danger">{images.note}</p>}
      {progress && progress[1] > 0 && <div className="mt-6" role="progressbar" aria-valuemin={0} aria-valuemax={progress[1]} aria-valuenow={progress[0]} aria-label={title}><Progress at={progress[0] / progress[1]} on={busy} /></div>}
      {empty ? <div className="mt-7"><div data-place="file"><DropArea kind={kind} multiple onFiles={images.take} label={t(kind === 'photo' ? 'choosePhotos' : 'chooseMany')} hint={t('batchHint', { n: max })} className="min-h-[44vh]">{config.demo && <Button className="mt-4" onClick={() => images.add(batchSamples(service.id))}>{t('useSample')}</Button>}</DropArea></div><Purpose id={service.id} wide className="mt-12" /></div> : children}
    </div><DropSign on={over} /></div>
  )
}
export function AddMore({ images, kind = 'photo' }: { images: Images; kind?: 'photo' | 'signature' }) {
  const { t } = useI18n()
  return <FileLabel kind={kind} multiple onFiles={images.take} label={t('addMore')} className={buttonClass('light', true)}>{t('addMore')}</FileLabel>
}
/**
 * Looks after what a bulk check found, which is kept nowhere else. It asks before anyone leaves or clears it, until all of it has been downloaded.
 * Meanwhile the browser's tab says how far the check is. `clear` asks first and then does what it's given, and `question` belongs somewhere on the page.
 */
export function useResults({ busy, seen, total, failed, answers: { marks }, save, as = 'csv' }: { busy: boolean; /** How many results there are. */ seen: number; total: number; failed: boolean; answers: ReturnType<typeof useAnswers>; /** Saves every result. */ save: () => void | Promise<void>; as?: As }) {
  const { t } = useI18n(), [kept, setKept] = useState(false), [then, setThen] = useState<(() => void) | null>(null), some = !busy && seen > 0 && !kept
  useEffect(() => { if (busy || Object.keys(marks).length) setKept(false) }, [busy, marks]) // What someone marked since then is in no file yet.
  useWork(busy ? 'running' : some && 'results', busy ? undefined : save, as)
  useTab(busy && `${seen}/${total}`, t(failed ? 'tabStopped' : 'tabDone'))
  const clear = (go: () => void) => (some ? setThen(() => go) : go())
  return { clear, /** For after a download with every result in it. */ keep: () => setKept(true), question: then && <Ask title={t('clearAsk')} yes={t('clearYes')} onYes={() => { setThen(null); setKept(false); then() }} onClose={() => setThen(null)}>{t(as === 'faces' ? 'clearAsk_faces' : 'clearAsk_body')}</Ask> }
}
