import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Sample } from '../../api'
import { cells } from '../../art/board'
import { path } from '../../art/tiles'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { portraits } from '../../api/mock/faces'
import { Button, Notice } from '../../ui'
import { Reading } from '../../ui/Reading'

type Trouble = 'Blocked' | 'Missing' | 'Busy' | 'Unsafe'
const WIDEST = 1280, LOOK = 2400
/** Under the photo, the prompt and the answer take up the same space, so the window doesn't jump. */
const room = config.demo ? 'min-h-21' : 'min-h-11'
/** Where the face goes, in squares: what's dark around it, and the outline in steps that start at the top and go around once. */
const COLS = 50, ROWS = 38, STEPS = 24, oval = (() => {
  const on = cells(COLS, ROWS, x => { x.scale(1 / 8, 1 / 8); x.fill(new Path2D('M200 40c51 0 84 40 84 98 0 66-41 122-84 122s-84-56-84-122c0-58 33-98 84-98Z')) }), at = (i: number, j: number) => !!on[j * COLS + i]
  const ring = (i: number, j: number) => !at(i, j) && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)), turn = (i: number, j: number) => Math.floor(((Math.atan2(i + 0.5 - COLS / 2, 18.7 - j - 0.5) / Math.PI / 2 + 1) % 1) * STEPS)
  return { dark: path(COLS, ROWS, (i, j) => !at(i, j)), ring: path(COLS, ROWS, ring), steps: Array.from({ length: STEPS }, (_, k) => path(COLS, ROWS, (i, j) => ring(i, j) && turn(i, j) === k)) }
})()

/**
 * Takes one photo of whoever sits in front of the computer. With `auto`, it takes it by itself once the camera has been on for a moment.
 * The camera is off again as soon as there's a photo, and whenever this leaves the page.
 */
export function Camera({ photo, busy, auto, onPhoto, children }: { photo: Sample | null; /** An engine is looking at the photo. */ busy?: boolean; auto?: boolean; onPhoto: (s: Sample) => void; /** Stands under the photo once it's taken, in the same space as the prompt before it. */ children?: ReactNode }) {
  const { t } = useI18n(), video = useRef<HTMLVideoElement>(null), [on, setOn] = useState(false), [trouble, setTrouble] = useState<Trouble | null>(null), [turn, setTurn] = useState(0), [still, setStill] = useState(''), done = useRef(onPhoto)
  done.current = onPhoto
  useEffect(() => {
    if (photo) return
    let stream: MediaStream | undefined, gone = false
    setOn(false); setTrouble(null); setStill('')
    const start = async () => {
      // Browsers only offer a camera to pages with a secure address.
      if (!navigator.mediaDevices?.getUserMedia) return setTrouble('Unsafe')
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: WIDEST } }, audio: false })
        if (gone) return s.getTracks().forEach(x => x.stop())
        stream = s; video.current!.srcObject = s; await video.current!.play()
        if (!gone) setOn(true)
      } catch (e) {
        const name = e instanceof DOMException ? e.name : ''
        if (!gone) setTrouble(name === 'NotAllowedError' || name === 'SecurityError' ? 'Blocked' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'Missing' : 'Busy')
      }
    }
    start()
    return () => { gone = true; stream?.getTracks().forEach(x => x.stop()) }
  }, [photo, turn])
  // Nothing of the photo stays behind in the browser.
  useEffect(() => () => { if (photo?.url.startsWith('blob:')) URL.revokeObjectURL(photo.url) }, [photo])
  const take = useCallback(() => {
    const v = video.current
    if (!v?.videoWidth) return
    const c = document.createElement('canvas'), k = Math.min(1, WIDEST / v.videoWidth)
    c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    c.toBlob(b => {
      if (!b) return
      const url = URL.createObjectURL(b), i = new Image()
      // Closed in the meantime: then there's no photo.
      const go = () => { if (video.current) done.current({ kind: 'photo', name: 'face.jpg', url, size: b.size, type: b.type }); else URL.revokeObjectURL(url) }
      // The photo takes the camera's place first, so nothing flickers when the rest of the window changes.
      const show = () => { setStill(url); requestAnimationFrame(() => requestAnimationFrame(go)) }
      i.src = url; i.decode().then(show, show)
    }, 'image/jpeg', 0.92)
  }, [])
  useEffect(() => { if (on && auto && !photo && !still) { const id = setTimeout(take, LOOK); return () => clearTimeout(id) } }, [on, auto, photo, still, take])
  const sample = config.demo && !photo && <Button variant={trouble ? 'primary' : 'quiet'} onClick={() => onPhoto({ kind: 'photo', name: 'sample-face.png', url: portraits.sariCasual, size: 1, type: 'image/png', isSample: true })}>{t('faceSample')}</Button>
  if (trouble && !photo) return <Notice tone="bg-tint" title={t(`camera${trouble}` as Key)} action={<div className="flex flex-wrap items-center gap-x-5 gap-y-2">{sample}{trouble !== 'Unsafe' && <Button variant="outline" onClick={() => setTurn(turn + 1)}>{t('retry')}</Button>}</div>}>{t(`camera${trouble}_body` as Key)}</Notice>
  return (
    <div>
      <div className="relative aspect-3/2 overflow-hidden bg-rind">
        {/* As in a mirror, which is how people expect to see themselves. The photo itself isn't turned around. */}
        {/* The camera's last picture stays underneath until the photo shows, so there's no dark moment between them. */}
        <video ref={video} muted playsInline aria-label={t('facePreview')} aria-hidden={!!photo} className={`h-full w-full -scale-x-100 object-cover ${on ? '' : 'opacity-0'}`} />
        {(photo || still) && <img decoding="sync" src={photo?.url ?? still} alt={t('facePhoto')} className={`absolute inset-0 h-full w-full object-cover ${photo?.isSample ? 'object-[50%_30%]' : '-scale-x-100'}`} />}
        <svg viewBox={`0 0 ${COLS} ${ROWS}`} preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges" aria-hidden="true" className={`absolute inset-0 h-full w-full ${photo ? 'hidden' : ''}`}><path d={oval.dark} className="fill-rind/60" /><path d={oval.ring} className="fill-white/45" />
          {on && auto && oval.steps.map((d, k) => <path key={k} d={d} className="look fill-white" style={{ animationDelay: `${(k / STEPS) * LOOK}ms` }} />)}</svg>
        <Reading on={!!busy} src={photo?.url} flip={!photo?.isSample} middle={photo?.isSample ? 0.3 : 0.5} />
      </div>
      {photo ? children && <div className={`mt-4 ${room}`}>{children}</div> : <div className={`mt-4 ${auto ? room : ''}`}>
        <p role="status" className="text-lg">{t(!on ? 'cameraStarting' : auto ? 'faceLookAuto' : 'faceLook')}</p>
        {(!auto || sample) && <div className="mt-3 flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">{!auto && <Button disabled={!on || !!still} onClick={take}>{t('faceTake')}</Button>}{sample}</div>}
      </div>}
    </div>
  )
}
