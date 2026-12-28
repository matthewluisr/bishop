import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Download } from 'lucide-react'
import type { Box } from '../../api'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { Button, buttonClass, saveFile, Segmented } from '../../ui'
import { DropArea, FileLabel, useFileCheck, DropSign, useAnywhere } from './inputs'
import { SendOn } from './SendOn'
import { useJob } from './useJob'
import { Bench, useSamples } from './Workbench'

type Ratio = 'free' | '1:1' | '2:3' | '3:4' | '4:6'
const value = (r: Ratio) => { if (r === 'free') return null; const [a, b] = r.split(':').map(Number); return a / b }
const corners = ['nw', 'ne', 'sw', 'se'] as const
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export function CropPage({ service }: { service: Service }) {
  const { t } = useI18n(), job = useJob(service), check = useFileCheck(), { files, setFile, clear, load } = useSamples(service.id, job.reset)
  const [box, setBox] = useState<Box>({ x: 0.15, y: 0.1, w: 0.7, h: 0.7 }), [ratio, setRatio] = useState<Ratio>('free'), [aspect, setAspect] = useState(1), [known, setKnown] = useState(''), [error, setError] = useState('')
  const frame = useRef<HTMLDivElement>(null), drag = useRef<{ mode: string; px: number; py: number; box: Box } | null>(null)
  const img = files.a, result = job.done?.result.kind === 'image' ? job.done.result : null
  const take = ([f]: File[]) => { const r = check(f, 'photo'); if (typeof r === 'string') setError(r); else { setError(''); setFile('a', r) } }

  const over = useAnywhere(take, !job.running)

  /** Largest centred box of this shape. `a` is the image's own width over height. */
  const fit = (r: Ratio, a = aspect) => {
    const v = value(r)
    setRatio(r)
    if (!v) return
    let w = 0.8, h = (w * a) / v
    if (h > 0.9) { h = 0.9; w = (h * v) / a }
    setBox({ x: (1 - w) / 2, y: (1 - h) / 2, w, h })
  }
  /** Resizes from a corner while the opposite corner stays put. */
  const resize = (from: Box, corner: string, dx: number, dy: number): Box => {
    const west = corner.includes('w'), north = corner.includes('n'), ax = west ? from.x + from.w : from.x, ay = north ? from.y + from.h : from.y
    const maxW = west ? ax : 1 - ax, maxH = north ? ay : 1 - ay, v = value(ratio)
    let w = clamp(from.w + (west ? -dx : dx), 0.05, maxW), h = clamp(from.h + (north ? -dy : dy), 0.05, maxH)
    if (v) { h = (w * aspect) / v; if (h > maxH) { h = maxH; w = (h * v) / aspect } }
    return { x: west ? ax - w : ax, y: north ? ay - h : ay, w, h }
  }
  const move = (b: Box, dx: number, dy: number): Box => ({ ...b, x: clamp(b.x + dx, 0, 1 - b.w), y: clamp(b.y + dy, 0, 1 - b.h) })
  const down = (mode: string) => (e: PointerEvent) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { mode, px: e.clientX, py: e.clientY, box } }
  const onMove = (e: PointerEvent) => {
    const d = drag.current, r = frame.current?.getBoundingClientRect()
    if (!d || !r) return
    const dx = (e.clientX - d.px) / r.width, dy = (e.clientY - d.py) / r.height
    setBox(d.mode === 'move' ? move(d.box, dx, dy) : resize(d.box, d.mode, dx, dy))
  }
  const key = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!d) return
    e.preventDefault()
    setBox(b => (e.shiftKey ? resize(b, 'se', (value(ratio) ? d[0] + d[1] : d[0]) * 0.02, d[1] * 0.02) : move(b, d[0] * 0.01, d[1] * 0.01)))
  }
  const visual = result ? <img src={result.url} alt={t('cropped')} className="max-w-full rounded-[.1rem] bg-white object-contain" style={{ aspectRatio: result.width / result.height, height: `min(${result.height}px, calc(var(--tall) - 1.1rem))` }} /> : img ? (
    <div ref={frame} data-place="frame" className={`relative w-fit max-w-full touch-none select-none ${known === img.url ? 'fade' : 'invisible'}`} onPointerMove={onMove} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
      <img src={img.url} alt={img.name} draggable={false} onLoad={e => { const a = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight; setAspect(a); setKnown(img.url); if (ratio !== 'free') fit(ratio, a) }} onError={() => setError(t('e_invalidFile'))} className="block max-h-[calc(var(--tall)-1.1rem)] max-w-full" />
      <div className="absolute inset-0 overflow-hidden"><div className="absolute shadow-[0_0_0_9999px_color-mix(in_srgb,var(--ebony)_72%,transparent)]" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }} /></div>
      <div role="application" aria-label={t('cropBox')} tabIndex={0} onKeyDown={key} onPointerDown={down('move')} className="absolute cursor-move border-2 border-white outline-offset-4 focus-visible:outline-white" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}>
        {corners.map(c => <i key={c} onPointerDown={down(c)} className={`absolute flex size-11 items-center justify-center ${c.includes('n') ? '-top-5.5' : '-bottom-5.5'} ${c.includes('w') ? '-left-5.5' : '-right-5.5'} ${c === 'nw' || c === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}`}><b className="size-5 rounded-full border-3 border-[#234a37] bg-white" /></i>)}
      </div>
    </div>
  ) : <DropArea kind="photo" onFiles={take} label={t('chooseImage')} className="slot" />
  return (<>
    <Bench service={service} job={job} visual={<figure className="print on-light">{visual}{error && <p role="alert" className="mt-2 px-1 font-semibold text-danger">{error}</p>}</figure>} actions={
      result ? <><Button big onClick={() => saveFile('crop.png', result.url)}><Download size={20} aria-hidden="true" />{t('download')}</Button><SendOn from={service.id} input={img} url={result.url} change="crop" /><Button big variant="light" onClick={job.reset}>{t('adjust')}</Button><Button data-place="again" variant="quiet" onClick={clear}>{t('startOver')}</Button></> : <>
        <Button big data-ask="start-button" data-place="start" disabled={!img || !!error || job.running} onClick={() => job.run({ ...files, options: { box } })}>{job.failed ? t('retry') : t('runCrop')}</Button>
        {img ? <FileLabel kind="photo" onFiles={take} label={t('replace')} className={buttonClass('light', true)}>{t('replace')}</FileLabel> : config.examples && <Button data-place="example" big variant="light" onClick={load}>{t('useSample')}</Button>}</>}>
      {img && !result && !job.running && <div><p className="mb-2 font-semibold">{t('cropRatio')}</p><Segmented label={t('cropRatio')} value={ratio} onChange={r => fit(r)} options={[['free', t('free')], ['1:1', t('square')], ['2:3', '2 × 3'], ['3:4', '3 × 4'], ['4:6', '4 × 6']]} /></div>}
    </Bench><DropSign on={over} /></>
  )
}
