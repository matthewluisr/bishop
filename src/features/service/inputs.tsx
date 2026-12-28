import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { AudioLines, EyeOff, FileText, ImagePlus, Maximize2, Mic, Paperclip, Pause, Play, Signature as SignIcon, Square, X } from 'lucide-react'
import type { Sample } from '../../api'
import { config } from '../../config'
import { useI18n } from '../../i18n'
import { imagesInZip, toWav } from '../../lib/media'
import { Button, buttonClass, Dialog, Segmented } from '../../ui'
import { Reading } from '../../ui/Reading'
import { Wave } from '../catalog'

type Kind = Sample['kind']
const limitsFor = (k: Kind) => config.limits[k === 'audio' || k === 'media' ? k : 'image']
const accept = (k: Kind, zip?: boolean) => (k === 'audio' ? 'audio/*,.ogg,.webm' : k === 'media' ? 'image/*,audio/*,video/*' : config.limits.image.types.join() + (zip ? ',.zip' : ''))
const isZip = (f: File) => /\.zip$/i.test(f.name) || /zip/.test(f.type)
export function useFileCheck() {
  const { t } = useI18n()
  return (f: File, kind: Kind): string | Sample => {
    const l = limitsFor(kind)
    if (!l.types.some(x => f.type.startsWith(x))) return t('wrongType', { types: l.label })
    if (f.size > l.maxMb * 1048576) return t('tooBig', { mb: l.maxMb })
    return { kind, name: f.name, url: URL.createObjectURL(f), size: f.size, type: f.type }
  }
}
export interface Item { id: number; sample: Sample }
/** Collects many images and opens any ZIP among them. `note` says what was left out. */
export function useImages(max: number, kind: Kind = 'photo', first?: Sample) {
  const { t } = useI18n(), check = useFileCheck(), held = useRef<Item[]>(first ? [{ id: 0, sample: first }] : []), ids = useRef(1)
  const [items, setItems] = useState<Item[]>(held.current), [note, setNote] = useState(''), put = (x: Item[]) => { held.current = x; setItems(x) }
  const add = (samples: Sample[], problems: string[] = []) => {
    const room = max - held.current.length, more = samples.slice(0, room)
    if (more.length) put([...held.current, ...more.map(sample => ({ id: ids.current++, sample }))]) // Otherwise the list stays the same one, and so do the results that go with it.
    setNote([...problems, ...(samples.length > room ? [t('tooMany', { n: max })] : [])].join(' '))
  }
  const take = async (files: File[]) => {
    const problems: string[] = [], images: File[] = []
    for (const f of files) {
      if (!isZip(f)) { images.push(f); continue }
      if (f.size > config.limits.zipMb * 1048576) { problems.push(`${f.name}: ${t('tooBig', { mb: config.limits.zipMb })}`); continue }
      const inside = await imagesInZip(f, max + 1).catch(() => null)
      if (!inside) { problems.push(`${f.name}: ${t('e_invalidFile')}.`); continue }
      images.push(...inside.images); problems.push(...inside.tooBig.map(n => `${n}: ${t('tooBig', { mb: config.limits.image.maxMb })}`))
      if (!inside.images.length && !inside.tooBig.length) problems.push(`${f.name}: ${t('zipEmpty')}.`)
    }
    const good: Sample[] = []
    for (const f of images) { const r = check(f, kind); if (typeof r === 'string') problems.push(`${f.name}: ${r}`); else good.push(r) }
    add(good, problems.length > 4 ? [...problems.slice(0, 3), t('andMore', { n: problems.length - 3 })] : problems)
  }
  return { items, note, add, take, remove: (id: number) => put(held.current.filter(x => x.id !== id)), clear: () => { put([]); setNote('') } }
}
/** The chosen photos, before a check runs. */
export function Thumbs({ items, onRemove, locked, reading }: { items: Item[]; onRemove: (id: number) => void; locked?: boolean; /** The one an engine has right now. */ reading?: (index: number) => boolean }) {
  const { t } = useI18n()
  return <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.2rem,1fr))] gap-x-4 gap-y-5">{items.map((x, i) => <li key={x.id} className="relative min-w-0"><span className="photo relative block overflow-hidden"><img src={x.sample.url} alt="" className="aspect-[4/5] w-full bg-tint object-cover" /><Reading on={!!reading?.(i)} src={x.sample.url} /></span><p className="mt-1 truncate text-sm">{x.sample.name}</p>
    {!locked && <button type="button" aria-label={`${t('remove')} ${x.sample.name}`} onClick={() => onRemove(x.id)} className="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-full bg-paper hover:bg-tint"><X size={18} /></button>}</li>)}</ul>
}
/**
 * Files dropped anywhere on the page, or pasted, count as chosen. A drop area takes its own first, and a text field keeps what's pasted into it.
 * Returns true while something is being dragged over the page.
 */
export function useAnywhere(onFiles: (f: File[]) => void, on = true) {
  const [over, setOver] = useState(false), latest = useRef(onFiles)
  latest.current = onFiles
  useEffect(() => {
    if (!on) return
    let timer = 0
    const files = (d: DataTransfer | null) => [...(d?.files ?? [])], busy = () => !!document.querySelector('dialog[open]')
    const drag = (e: globalThis.DragEvent) => { if (!e.dataTransfer?.types.includes('Files') || busy()) return; e.preventDefault(); setOver(true); clearTimeout(timer); timer = window.setTimeout(() => setOver(false), 200) }
    const drop = (e: globalThis.DragEvent) => { clearTimeout(timer); setOver(false); if (e.defaultPrevented || busy()) return; const f = files(e.dataTransfer); if (f.length) { e.preventDefault(); latest.current(f) } }
    const paste = (e: ClipboardEvent) => { const f = files(e.clipboardData); if (f.length && !busy() && !(e.target as Element).closest?.('textarea, input:not([type=file])')) { e.preventDefault(); latest.current(f) } }
    addEventListener('dragover', drag); addEventListener('drop', drop); addEventListener('paste', paste)
    return () => { clearTimeout(timer); setOver(false); removeEventListener('dragover', drag); removeEventListener('drop', drop); removeEventListener('paste', paste) }
  }, [on])
  return over
}
/** Shows that the whole page takes the files. */
export const DropSign = ({ on }: { on: boolean }) => { const { t } = useI18n(); return on && <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-30 grid place-items-center rounded-3xl border-3 border-dashed border-yes bg-paper/60"><p className="rounded-full bg-ink px-7 py-4 text-xl font-semibold text-ground shadow-xl">{t('dropAnywhere')}</p></div> }
export function FileLabel({ onFiles, kind = 'media', types, multiple, className, label, children }: { onFiles: (f: File[]) => void; kind?: Kind; types?: string; multiple?: boolean; className?: string; label: string; children: ReactNode }) {
  return <label className={`cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus) ${className}`}><input type="file" accept={types ?? accept(kind, multiple)} multiple={multiple} aria-label={label} className="sr-only" onChange={e => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) onFiles(f) }} />{children}</label>
}
export function DropArea({ onFiles, kind, multiple, narrow, className = '', label, hint, ask = 'file', children }: { onFiles: (f: File[]) => void; /** What the assistant calls it. */ ask?: string; kind: Kind; multiple?: boolean; /** Only the most needed words, where there's little room. */ narrow?: boolean; className?: string; label: string; hint?: string; children?: ReactNode }) {
  const { t } = useI18n(), [over, setOver] = useState(false), l = limitsFor(kind)
  const Icon = { photo: ImagePlus, audio: AudioLines, signature: SignIcon, document: FileText, media: Paperclip }[kind]
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = [...e.dataTransfer.files]; if (f.length) onFiles(multiple ? f : f.slice(0, 1)) }
  return (
    <div data-ask={ask} onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={drop} className={`relative flex flex-col items-center justify-center rounded-2xl border border-dashed bg-tint text-center transition ${narrow ? 'p-2' : 'p-5'} ${over ? 'scale-[1.02] border-yes ring-3 ring-yes/30' : 'border-edge hover:border-strong'} ${className}`}>
      <FileLabel onFiles={onFiles} kind={kind} multiple={multiple} label={label} className="flex flex-col items-center gap-1.5 rounded-2xl p-2"><Icon size={36} strokeWidth={1.4} className="text-yes" aria-hidden="true" /><span className="mt-1 text-lg leading-tight textlink">{label}</span>{!narrow && <span className="text-balance max-sm:hidden">{t(multiple ? 'orDropMany' : 'orDrop')}</span>}</FileLabel>
      <p className="mt-1 text-sm text-balance text-quiet">{hint ?? t('fileHint', { types: l.label, mb: l.maxMb })}</p>{children}
    </div>
  )
}

export interface SlotProps { ask?: string; sample?: Sample; onChange: (s?: Sample) => void; label: string; bad?: boolean; locked?: boolean; /** An engine has it right now. */ reading?: boolean }
interface ImageSlotProps extends SlotProps { /** Only where the check works without it. */ onRemove?: () => void; kind: Kind; height: string; /** Which way the answer is. */ toward?: 1 | -1; /** One of two, so its name goes on the photo. The faces leave little room under it. */ paired?: boolean; points?: { x: number; y: number }[]; concealed?: boolean }
export function ImageSlot({ ask = 'file', sample, onChange, onRemove, label, bad, locked, reading = false, toward, paired, kind, height, points, concealed }: ImageSlotProps) {
  const { t } = useI18n(), check = useFileCheck(), [error, setError] = useState(''), [full, setFull] = useState(false), [shown, setShown] = useState(false)
  useEffect(() => setShown(false), [sample?.url])
  const take = ([f]: File[]) => { const r = check(f, kind); if (typeof r === 'string') setError(r); else { setError(''); onChange(r) } }
  const hide = concealed && !shown, ring = bad ? 'outline-6 -outline-offset-6 outline-danger' : ''
  // Scans and marked-up photos are shown whole: what's cut off could matter.
  const whole = kind === 'signature' || kind === 'document' || !!points?.length
  return (
    <figure className="min-w-0">
      {sample ? (
        <div key={sample.url} data-ask={ask} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length && !locked) take(f) }} className={`fade relative overflow-hidden rounded-2xl ${height} ${points?.length ? 'w-fit' : whole ? 'flex items-center justify-center bg-white ring-1 ring-line ring-inset' : ''} ${ring}`}>
          <div className={whole ? 'relative max-h-full' : 'size-full'}>
            <img src={sample.url} alt={hide ? '' : `${label}: ${sample.name}`} className={`block ${whole ? 'mx-auto max-w-full object-contain' : 'size-full object-cover'} ${hide ? 'scale-110 blur-2xl' : ''}`} style={whole ? { maxHeight: 'calc(84 * var(--u))' } : undefined} />
            {!hide && points?.map((p, i) => <i key={i} className="pop absolute size-3 -translate-1/2 rounded-full bg-white shadow-[0_0_0_2.5px_#2b5cff]" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, animationDelay: `${i * 80}ms` }} />)}
            {whole && <Reading on={reading} src={hide ? undefined : sample.url} kind="page" toward={toward} />}
          </div>
          {!locked && onRemove && <button type="button" onClick={onRemove} aria-label={`${t('remove')}: ${label}`} title={t('remove')} className="on-light absolute top-2 right-2 z-1 flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-black/15 hover:ring-black"><X size={18} /></button>}
          {hide && <div className="absolute inset-0 bg-tint/85" />}
          {!whole && <Reading on={reading} src={hide ? undefined : sample.url} toward={toward} />}
          {paired && <span aria-hidden="true" className="on-light absolute bottom-3 left-3 rounded-md bg-white px-3 py-1 text-sm font-semibold ring-1 ring-black/15">{label}</span>}
          {hide && <div className="absolute inset-0 flex items-center justify-center text-center font-semibold"><span className="flex flex-col items-center gap-2 rounded-3xl bg-paper/90 px-6 py-5"><EyeOff size={32} strokeWidth={1.6} aria-hidden="true" />{t('hidden')}</span></div>}
        </div>
      ) : locked ? <div className={`rounded-2xl bg-tint ${height}`} /> : <DropArea ask={ask} kind={kind} onFiles={take} label={t(kind === 'photo' ? 'choosePhoto' : kind === 'document' ? 'chooseDocument' : 'chooseImage')} className={`${height} ${ring}`} />}
      <figcaption className="mt-2">
        <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">{!(paired && sample) && <span className="font-semibold">{label}</span>}
          {sample && <>
            {concealed && <Button variant="light" onClick={() => setShown(!shown)}>{shown ? t('hide') : t('reveal')}</Button>}
            {!hide && <button type="button" onClick={() => setFull(true)} aria-label={`${t('viewFull')}: ${label}`} title={t('viewFull')} className="flex size-11 items-center justify-center rounded-full text-strong ring-1 ring-edge ring-inset hover:bg-strong/7 hover:ring-strong"><Maximize2 size={17} /></button>}
            {!locked && <FileLabel kind={kind} onFiles={take} label={`${t('replace')}: ${label}`} className={buttonClass('light')}>{t('replace')}</FileLabel>}
          </>}
        </div>
        {error && <p role="alert" className="mt-1 font-semibold text-danger">{error}</p>}
      </figcaption>
      {full && sample && <Dialog wide title={`${label}: ${sample.name}`} onClose={() => setFull(false)}><img src={sample.url} alt={sample.name} className="mx-auto max-h-[72vh] rounded-2xl object-contain" /></Dialog>}
    </figure>
  )
}

export function AudioSlot({ ask = 'file', sample, onChange, label, bad, locked, reading = false }: SlotProps) {
  const { t, num } = useI18n(), check = useFileCheck()
  const [error, setError] = useState(''), [levels, setLevels] = useState<number[]>(), [length, setLength] = useState(0), [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [rec, setRec] = useState<number | null>(null)
  const audio = useRef<HTMLAudioElement>(null), recorder = useRef<MediaRecorder | null>(null)
  const take = ([f]: File[]) => { const r = check(f, 'audio'); if (typeof r === 'string') setError(r); else { setError(''); onChange(r) } }
  useEffect(() => {
    setLevels(undefined); setAt(0); setPlaying(false); setLength(0)
    if (!sample) return
    let live = true
    ;(async () => {
      try {
        const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await fetch(sample.url)).arrayBuffer()), d = buf.getChannelData(0), n = 64, step = Math.max(1, Math.floor(d.length / n))
        const peaks = Array.from({ length: n }, (_, i) => { let m = 0; for (let j = i * step; j < (i + 1) * step && j < d.length; j += 8) m = Math.max(m, Math.abs(d[j])); return m })
        const top = Math.max(...peaks, 0.01)
        if (live) { setLevels(peaks.map(p => Math.max(0.04, p / top))); setLength(buf.duration) }
      } catch { if (live) setError(t('e_invalidFile')) }
    })()
    return () => { live = false }
  }, [sample, t])
  useEffect(() => { if (rec === null) return; const id = setInterval(() => setRec(n => (n ?? 0) + 1), 1000); return () => clearInterval(id) }, [rec === null]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => recorder.current?.stream.getTracks().forEach(x => x.stop()), [])
  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), r = (recorder.current = new MediaRecorder(stream)), parts: Blob[] = []
      r.ondataavailable = e => parts.push(e.data)
      r.onstop = async () => {
        stream.getTracks().forEach(x => x.stop()); setRec(null)
        try { const b = await toWav(new Blob(parts, { type: r.mimeType })); onChange({ kind: 'audio', name: `${t('recording')}.wav`, url: URL.createObjectURL(b), size: b.size, type: b.type }) } catch { setError(t('e_invalidFile')) }
      }
      setError(''); r.start(); setRec(0)
    } catch { setError(t('micBlocked')) }
  }
  const recordButton = rec === null ? <Button variant={sample ? 'light' : 'primary'} onClick={record}><Mic size={18} aria-hidden="true" />{t('record')}</Button> : <Button variant="danger" onClick={() => recorder.current?.stop()}><Square size={16} fill="currentColor" aria-hidden="true" />{t('stop', { s: rec })}</Button>
  const ring = bad ? 'outline-6 -outline-offset-6 outline-danger' : ''
  return (
    <figure className="min-w-0">
      {sample ? (
        <div data-ask={ask} className={`slot flex min-h-80 flex-col justify-between gap-6 rounded-2xl bg-tint p-6 sm:p-8 ${ring}`}>
          <div className="relative min-h-32 w-full flex-1"><Wave levels={levels} played={length ? Math.max(at / length, playing ? 0 : at ? 0 : 1) : 1} className={`absolute inset-0 size-full transition-opacity duration-300 ${reading ? 'opacity-0' : ''}`} /><Reading on={reading} kind="voice" levels={levels} /></div>
          <div className="flex items-center gap-4"><button type="button" onClick={() => (playing ? audio.current?.pause() : audio.current?.play())} aria-label={t(playing ? 'pause' : 'play')} className="flex size-14 shrink-0 items-center justify-center rounded-full bg-strong text-ground hover:bg-strong-soft">{playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</button><span className="min-w-0 flex-1 leading-snug"><b className="block truncate font-semibold" title={sample.name}>{sample.name}</b>{length > 0 && <span className="text-sm text-quiet tabular-nums">{t('seconds', { n: num(length, 1) })}</span>}</span></div>
          <audio ref={audio} src={sample.url} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setAt(0)} onTimeUpdate={e => setAt(e.currentTarget.currentTime)} />
        </div>
      ) : <DropArea ask={ask} kind="audio" onFiles={take} label={t('chooseAudio')} className={`slot min-h-80 ${ring}`}><div className="mt-4">{recordButton}</div></DropArea>}
      <figcaption className="mt-2"><div className="flex min-h-11 flex-wrap items-center gap-3"><span className="font-semibold">{label}</span>{sample && !locked && <><FileLabel kind="audio" onFiles={take} label={`${t('replace')}: ${label}`} className={buttonClass('light')}>{t('replace')}</FileLabel>{recordButton}</>}</div>{error && <p role="alert" className="mt-1 font-semibold text-danger">{error}</p>}</figcaption>
    </figure>
  )
}

/** Two images under one draggable line. Shows both images whole, never cropped. */
export function SplitView({ a, b, labelA, labelB, height }: { a: string; b: string; labelA: string; labelB: string; height: string }) {
  const { t } = useI18n(), [at, setAt] = useState(50), tag = 'on-light absolute bottom-3 rounded-md bg-white px-3 py-1 text-sm font-semibold ring-1 ring-black/15'
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-tint has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus) ${height}`}>
      <img src={b} alt={labelB} className="absolute inset-0 size-full object-contain" />
      <div className="absolute inset-0 bg-tint" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}><img src={a} alt={labelA} className="size-full object-contain" /></div>
      <span className={`${tag} left-3`}>{labelA}</span><span className={`${tag} right-3`}>{labelB}</span>
      <i className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(0_0_0/.18)]" style={{ left: `${at}%` }}><b className="on-light absolute top-1/2 left-1/2 flex size-11 -translate-1/2 items-center justify-center rounded-full bg-white not-italic shadow-[0_0_0_1px_rgb(0_0_0/.18),0_.3rem_1rem_-.3rem_rgb(0_0_0/.4)]" aria-hidden="true">‹›</b></i>
      <input type="range" min="0" max="100" value={at} onChange={e => setAt(+e.target.value)} aria-label={t('splitLabel')} className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  )
}

const MOST = 6, still = { zoom: 1, x: 0, y: 0 }
/** Fills the window with two images. Zooming or dragging one does the same to the other, so the same place can be compared. */
export function CompareDialog({ a, b, labelA, labelB, title, onClose, children, onStep }: { a: string; b: string; labelA: string; labelB: string; title: string; onClose: () => void; /** The score and what it means. */ children?: ReactNode; /** Goes to the pair before or after this one. */ onStep?: { prev?: () => void; next?: () => void } }) {
  const { t, num } = useI18n(), [split, setSplit] = useState(false), [view, setView] = useState(still), drag = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => setView(still), [a, b])
  // `x` and `y` are how far the middle has moved, as a part of the image's own size, and never past its edge.
  const place = (zoom: number, x: number, y: number) => { const z = Math.max(1, Math.min(MOST, zoom)), far = (z - 1) / 2, hold = (n: number) => Math.max(-far, Math.min(far, n)); setView({ zoom: z, x: hold(x), y: hold(y) }) }
  const pane = (url: string, label: string) => (
    <div key={label} className="relative min-h-0 overflow-hidden rounded-2xl bg-tint" tabIndex={0} role="group" aria-label={label}
      onWheel={e => place(view.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), view.x, view.y)} onDoubleClick={() => (view.zoom > 1 ? setView(still) : place(2.5, 0, 0))}
      onPointerDown={e => { if (view.zoom > 1) { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY } } }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
      onPointerMove={e => { const d = drag.current, r = e.currentTarget.getBoundingClientRect(); if (!d) return; place(view.zoom, view.x + (e.clientX - d.x) / r.width, view.y + (e.clientY - d.y) / r.height); drag.current = { x: e.clientX, y: e.clientY } }}
      onKeyDown={e => { const k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k && view.zoom > 1) { e.preventDefault(); place(view.zoom, view.x + k[0] * 0.08, view.y + k[1] * 0.08) } else if (e.key === '+' || e.key === '=') place(view.zoom * 1.25, view.x, view.y); else if (e.key === '-') place(view.zoom / 1.25, view.x, view.y) }}>
      <img src={url} alt={label} draggable={false} className={`absolute inset-0 size-full object-contain select-none ${view.zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`} style={{ transform: `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.zoom})` }} />
      <span aria-hidden="true" className="on-light absolute bottom-3 left-3 rounded-md bg-white px-3 py-1 text-sm font-semibold ring-1 ring-black/15">{label}</span>
    </div>
  )
  return (
    <Dialog full title={title} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center gap-x-8 gap-y-3">{children}
        <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-3">
          {!split && <label className="flex items-center gap-3 font-semibold">{t('zoom')}<input type="range" min={1} max={MOST} step={0.1} value={view.zoom} onChange={e => place(+e.target.value, view.x, view.y)} aria-valuetext={`${num(view.zoom, 1)}×`} className="w-40 accent-strong" /><span className="w-10 tabular-nums">{num(view.zoom, 1)}×</span></label>}
          <Segmented label={t('compareClosely')} value={split ? 'split' : 'side'} onChange={v => setSplit(v === 'split')} options={[['side', t('sideBySide')], ['split', t('splitView')]]} />
          {onStep && <div className="flex gap-2"><Button variant="outline" disabled={!onStep.prev} onClick={onStep.prev}>{t('prev')}</Button><Button variant="outline" disabled={!onStep.next} onClick={onStep.next}>{t('next')}</Button></div>}
        </div></div>
      {split ? <SplitView a={a} b={b} labelA={labelA} labelB={labelB} height="min-h-0 flex-1" /> : <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">{pane(a, labelA)}{pane(b, labelB)}</div>}
    </Dialog>
  )
}

/** Any image, recording or video, shown the way it plays. */
export function MediaView({ url, media, name }: { url: string; media: 'image' | 'audio' | 'video'; name: string }) {
  if (media === 'audio') return <div className="slot flex items-center rounded-2xl bg-tint p-6"><audio controls src={url} aria-label={name} className="w-full" /></div>
  if (media === 'video') return <video controls src={url} aria-label={name} className="max-h-[calc(84*var(--u))] w-full rounded-2xl bg-black" />
  return <img src={url} alt={name} className="max-h-[calc(84*var(--u))] max-w-full rounded-2xl bg-white object-contain" />
}
