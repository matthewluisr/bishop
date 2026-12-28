import { useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { useI18n } from '../../i18n'
import { Button, ChessBishop, useToast } from '../../ui'
import type { Guide, Stop } from './guide'

/** The bishop on its round tile. It's the space between the two faces of the logo. */
export const Tile = ({ className = '' }: { className?: string }) => <i aria-hidden="true" className={`tour-tile raised ${className}`}><ChessBishop /></i>

/** What the tour puts over a page: the veil with its openings, the bishop, and the note beside it. `guide.ts` moves them. */
export function Stage({ guide }: { guide: Guide }) {
  const { t, tx } = useI18n(), id = useId(), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), man = useRef<HTMLDivElement>(null), note = useRef<HTMLElement>(null), kept = useRef<{ stop: Stop; n: number; last: boolean; act?: Stop['act'] }>(undefined)
  const toast = useToast(), stop = () => { const early = !guide.last || !!guide.act; guide.end(); if (early) toast(t('tour_again')) }
  useSyncExternalStore(guide.watch, guide.seen)
  useLayoutEffect(() => { guide.use({ stage: stage.current!, canvas: canvas.current!, piece: man.current!, note: note.current! }); return () => guide.use(null) }, [guide])
  if (guide.state !== 'off' && guide.stop) kept.current = { stop: guide.stop, n: guide.n, last: guide.last, act: guide.act }
  const shown = kept.current, total = guide.stops.length, cross = 'flex size-10 shrink-0 items-center justify-center rounded-xl hover:bg-strong/8' // While it goes, the note keeps its words.
  return (
    <div ref={stage} hidden className="tour">
      <canvas ref={canvas} aria-hidden="true" data-mode="dark" />{/* The veil is dark in both modes, so it reads the colors of the dark one. */}
      <section ref={note} inert role="dialog" aria-labelledby={`${id}t`} aria-describedby={`${id}b`} className="tour-note on-paper raised lifted" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); stop() } }}>
        {shown && <>
          <div className="flex items-start justify-between gap-3"><h2 id={`${id}t`} className="say pt-1.5 text-2xl leading-tight">{tx(shown.stop.title)}</h2><button type="button" onClick={stop} aria-label={t('tour_end')} title={t('tour_end')} className={`-mr-2 ${cross}`}><X size={20} aria-hidden="true" /></button></div>
          <p id={`${id}b`} className="mt-2 leading-relaxed text-pretty">{tx(shown.stop.body)}</p>
          <p className="tour-way"><span className="sr-only">{t('tour_step', { n: shown.n + 1, total })}</span><i aria-hidden="true" style={{ clipPath: `inset(0 ${100 - ((shown.n + 1) / total) * 100}% 0 0 round 9px)` }} /></p>
          <div className="flex flex-wrap items-center justify-end gap-x-3">
            {shown.n > 0 && <Button variant="quiet" className="mr-auto" onClick={() => guide.back()}>{t('tour_back')}</Button>}
            <Button data-main onClick={() => guide.next()}>{shown.act ? tx(shown.act.label) : t(shown.last ? 'tour_done' : 'next')}{!shown.last && !shown.act && <ArrowRight size={18} aria-hidden="true" />}</Button>
          </div>
        </>}
      </section>
      <div ref={man} aria-hidden="true" className="tour-piece"><Tile /></div>
      <p aria-live="polite" className="sr-only">{guide.state === 'here' && guide.aloud && guide.stop && `${tx(guide.stop.title)}. ${tx(guide.stop.body)}`}</p>
      {guide.state === 'away' && <div role="status" className="tour-chip on-paper raised lifted fade"><Tile /><b className="pr-1 pl-3 font-semibold">{t('tour_paused')}</b><Button variant="quiet" className="px-3!" onClick={() => guide.resume()}>{t('tour_on')}</Button><button type="button" onClick={stop} aria-label={t('tour_end')} title={t('tour_end')} className={cross}><X size={18} aria-hidden="true" /></button></div>}
    </div>
  )
}
