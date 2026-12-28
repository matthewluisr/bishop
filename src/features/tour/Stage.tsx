import { useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { piece } from '../../art/mark'
import { useI18n } from '../../i18n'
import { Button, useToast } from '../../ui'
import { ArrowRight, X } from '../../ui/icons'
import type { Guide, Stop } from './guide'

/** The chess bishop on its square. It's the space between the two faces of the logo. */
export const Piece = () => <svg viewBox="0 0 12 19" shapeRendering="crispEdges" aria-hidden="true"><path d={piece} /></svg>

/** What the tour puts over a page: the veil with its openings, the piece, and the note beside it. `guide.ts` moves them. */
export function Stage({ guide }: { guide: Guide }) {
  const { t, tx } = useI18n(), id = useId(), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), man = useRef<HTMLDivElement>(null), note = useRef<HTMLElement>(null), kept = useRef<{ stop: Stop; n: number; last: boolean; act?: Stop['act'] }>(undefined)
  const toast = useToast(), stop = () => { const early = !guide.last || !!guide.act; guide.end(); if (early) toast(t('tour_again')) }
  useSyncExternalStore(guide.watch, guide.seen)
  useLayoutEffect(() => { guide.use({ stage: stage.current!, canvas: canvas.current!, piece: man.current!, note: note.current! }); return () => guide.use(null) }, [guide])
  if (guide.state !== 'off' && guide.stop) kept.current = { stop: guide.stop, n: guide.n, last: guide.last, act: guide.act }
  const shown = kept.current, total = guide.stops.length // While it goes, the note keeps its words.
  return (
    <div ref={stage} hidden className="tour">
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={man} aria-hidden="true" className="tour-piece"><Piece /></div>
      <section ref={note} inert role="dialog" aria-labelledby={`${id}t`} aria-describedby={`${id}b`} className="tour-note on-paper raised lifted" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); stop() } }}>
        {shown && <>
          <div className="on-wall flex items-stretch justify-between gap-3 bg-wall pl-5"><h2 id={`${id}t`} className="say py-2.5 text-xl leading-snug">{tx(shown.stop.title)}</h2><button type="button" onClick={stop} aria-label={t('tour_end')} title={t('tour_end')} className="key h-auto! min-h-12 w-12!"><X /></button></div>
          <p className="flex gap-0.5 pt-0.5"><span className="sr-only">{t('tour_step', { n: shown.n + 1, total })}</span>{guide.stops.map((_, i) => <i key={i} aria-hidden="true" className={`h-2 flex-1 ${i < shown.n ? 'bg-wall' : i === shown.n ? 'bg-sky' : 'bg-line'}`} />)}</p>
          <p id={`${id}b`} className="px-5 pt-4 leading-relaxed text-pretty">{tx(shown.stop.body)}</p>
          <div className="flex flex-wrap items-center justify-end gap-x-2 px-5 pt-4 pb-5">
            {shown.n > 0 && <Button variant="quiet" className="mr-auto" onClick={() => guide.back()}>{t('tour_back')}</Button>}
            <Button data-main cap={shown.last || shown.act ? undefined : ArrowRight} onClick={() => guide.next()}>{shown.act ? tx(shown.act.label) : t(shown.last ? 'tour_done' : 'next')}</Button>
          </div>
        </>}
      </section>
      <p aria-live="polite" className="sr-only">{guide.state === 'here' && guide.aloud && guide.stop && `${tx(guide.stop.title)}. ${tx(guide.stop.body)}`}</p>
      {guide.state === 'away' && <div role="status" className="tour-chip on-rind fade"><i className="tour-tile"><Piece /></i><b className="pr-2 pl-4 font-semibold">{t('tour_paused')}</b><Button variant="quiet" className="px-3!" onClick={() => guide.resume()}>{t('tour_on')}</Button><button type="button" onClick={stop} aria-label={t('tour_end')} title={t('tour_end')} className="key"><X /></button></div>}
    </div>
  )
}
