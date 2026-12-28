import { useEffect, useRef, useState } from 'react'
import { ApiError, api, type ErrorCode, type Me, type Sample } from '../../api'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { inWindow } from '../../lib/motion'
import { Button, Dialog, Sign } from '../../ui'
import { Engraved } from '../../ui/Engraved'
import { AtWork } from '../../ui/Reading'
import { Camera } from './Camera'
import { useWelcome } from './welcome'

/** Opened from the sign-in page, on a computer where someone turned it on. With `only`, for the one person whose page is waiting: see `Again.tsx`. */
export function FaceSignIn({ only, onClose, onSpent, onMet }: { only?: { id: string; displayName: string; onIn: (m: Me) => void; onOther: () => void }; onClose: () => void; /** It takes a password now. */ onSpent: () => void; /** It knows who that is. */ onMet?: () => void }) {
  const { t } = useI18n(), [name, greet] = useWelcome(), [photo, setPhoto] = useState<Sample | null>(null), [error, setError] = useState<ErrorCode | 'other' | null>(null), here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  const look = async (s: Sample) => {
    setPhoto(s); setError(null)
    try {
      const me = await api.signInByFace(s)
      const other = !!only && me.id !== only.id
      if (other) only.onOther() // The new session took the place of theirs.
      if (!here.current || other) { await api.signOut(); if (other) inWindow(() => setError('other')) } // Or they closed the window while the engine was still looking.
      else if (only) only.onIn(me); else { greet(me); onMet?.() }
    } catch (x) {
      const code = x instanceof ApiError ? x.code : 'unavailable'
      inWindow(() => setError(code)); if (code === 'faceNeedsPassword') onSpent()
    }
  }
  return (
    <Dialog title={t('faceSignIn')} onClose={name ? () => {} : onClose}>
      <Camera auto photo={photo} busy={!!photo && !error && !name} onPhoto={look}>
        {error ? <div role="alert" className="pt-1"><p className="flex items-center gap-3 text-xl font-semibold"><Sign tone={error === 'unavailable' ? 'bad' : 'alert'} />{t(error === 'other' ? 'faceOther' : (`e_${error}` as Key), { name: only?.displayName ?? '' })}</p><p className="mt-2 text-lg">{t(error === 'other' ? 'faceOther_body' : error === 'unavailable' ? 'faceDown' : error === 'noFace' ? 'faceNone' : error === 'faceNeedsPassword' ? 'faceNeeds' : 'faceNot')}</p></div>
          : <p role="status" className="flex min-h-11 items-center gap-3 text-lg">{name ? <><Sign tone="good" className="pop size-8" /><b className="say text-2xl"><Engraved>{t('welcome', { name })}</Engraved></b></> : <><AtWork />{t('faceChecking')}</>}</p>}
      </Camera>
      <div className={`mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 ${name ? 'invisible' : ''}`}>{error && error !== 'faceNeedsPassword' && <Button autoFocus onClick={() => inWindow(() => { setPhoto(null); setError(null) })}>{t('retry')}</Button>}<Button variant={error === 'faceNeedsPassword' ? 'primary' : 'outline'} onClick={onClose}>{t('facePassword')}</Button></div>
      {config.demo && <p className="mt-5 text-sm text-quiet">{t('faceDemo')}</p>}
    </Dialog>
  )
}
