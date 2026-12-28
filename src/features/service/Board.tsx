import { useState, type ReactNode } from 'react'
import { batchSamples } from '../../api/mock/demo'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { calm } from '../../lib/motion'
import { Ask, Button, buttonClass } from '../../ui'
import { Dots } from '../../ui/Dots'
import { Head } from './Frame'
import { DropArea, DropSign, FileLabel, useAnywhere, type useImages } from './inputs'
import { Purpose } from './Purpose'

type Images = ReturnType<typeof useImages>
interface Props { service: Service; top?: ReactNode; title: string; body: string; actions?: ReactNode; images: Images; max: number; kind?: 'photo' | 'signature'; busy: boolean; progress?: [number, number]; children: ReactNode }
/** Fills up as the work gets done. The dots move only in the filled part, and only while an engine works. */
export const Progress = ({ at, on }: { at: number; on: boolean }) => <div className="relative h-7 overflow-hidden rounded-xl bg-line"><div className={`absolute inset-y-0 left-0 ${calm() ? 'bg-strong' : 'bg-rind'} transition-[width] duration-300 ease-out`} style={{ width: `${at * 100}%` }} />{!calm() && <Dots on={on} kind="bar" progress={at} />}</div>
/** The full-width frame for checking many files at once. */
export function Board({ service, top, title, body, actions, images, max, kind = 'photo', busy, progress, children }: Props) {
  const { t } = useI18n(), empty = !images.items.length, over = useAnywhere(images.take, !busy)
  return (
    <div className="flex-1 pb-32"><Head service={service} top={!busy && top} /><div className="wrap">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5 border-t-[1.5px] border-line pt-6"><div aria-live="polite" className="min-w-0"><h2 className="say mid">{title}</h2>{body && <p className="mt-1.5 max-w-[60ch] text-lg text-quiet">{body}</p>}</div>{!empty && <div className="flex flex-wrap items-center gap-3">{actions}</div>}</div>
      {images.note && <p role="alert" className="mt-4 font-semibold text-danger">{images.note}</p>}
      {progress && progress[1] > 0 && <div className="mt-6" role="progressbar" aria-valuemin={0} aria-valuemax={progress[1]} aria-valuenow={progress[0]} aria-label={title}><Progress at={progress[0] / progress[1]} on={busy} /></div>}
      {empty ? <div className="mt-7"><DropArea kind={kind} multiple onFiles={images.take} label={t(kind === 'photo' ? 'choosePhotos' : 'chooseMany')} hint={t('batchHint', { n: max })} className="min-h-[44vh] bg-tint">{config.demo && <Button className="mt-4" onClick={() => images.add(batchSamples(service.id))}>{t('useSample')}</Button>}</DropArea><Purpose id={service.id} wide className="mt-12" /></div> : children}
    </div><DropSign on={over} /></div>
  )
}
export function AddMore({ images, kind = 'photo' }: { images: Images; kind?: 'photo' | 'signature' }) {
  const { t } = useI18n()
  return <FileLabel kind={kind} multiple onFiles={images.take} label={t('addMore')} className={buttonClass('light', true)}>{t('addMore')}</FileLabel>
}
/** Clears the page. When there are results, it asks first, because they're kept nowhere else. */
export function StartOver({ ask, onClear }: { ask: boolean; onClear: () => void }) {
  const { t } = useI18n(), [asking, setAsking] = useState(false)
  return <><Button variant="quiet" onClick={() => (ask ? setAsking(true) : onClear())}>{t('startOver')}</Button>{asking && <Ask title={t('clearAsk')} yes={t('clearYes')} onYes={() => { setAsking(false); onClear() }} onClose={() => setAsking(false)}>{t('clearAsk_body')}</Ask>}</>
}
