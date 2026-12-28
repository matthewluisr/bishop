import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api, type ErrorCode, type FaceState, type Sample } from '../../api'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { inWindow } from '../../lib/motion'
import { useMe, useSession } from '../../session'
import { Button, Check, Dialog, Notice, Sign, TextField, useToast } from '../../ui'
import { AtWork } from '../../ui/Reading'
import { Camera } from './Camera'

/** The photo itself is no good, so there's no point in keeping it. */
const BAD_PHOTO: ErrorCode[] = ['noFace', 'notLive', 'invalidFile', 'tooLarge']

/** Turning on sign-in by face, from the account menu. Always after signing in with a password, and always optional. */
export function FaceSetup({ onClose }: { onClose: () => void }) {
  const { t } = useI18n(), me = useMe(), { refresh } = useSession(), toast = useToast()
  const [state, setState] = useState<FaceState | null>(null), [failed, setFailed] = useState(false), [step, setStep] = useState<'about' | 'photo'>('about')
  const [agreed, setAgreed] = useState(false), [photo, setPhoto] = useState<Sample | null>(null), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState<ErrorCode | null>(null)
  const load = () => { setFailed(false); api.faceState().then(s => inWindow(() => setState(s)), () => setFailed(true)) }
  useEffect(load, [])
  const done = async (said: Key) => { await refresh(); toast(t(said)); onClose() }
  const off = async () => { setBusy(true); setError(null); try { await api.faceOff(); await done('faceOffDone') } catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) } }
  const turnOn = async (e: FormEvent) => {
    e.preventDefault()
    if (!photo || !password || busy) return
    inWindow(() => { setBusy(true); setError(null) })
    try { await api.faceOn(photo, password); await done('faceOnDone') } catch (x) { inWindow(() => { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) }) }
  }
  const spoiled = !!error && BAD_PHOTO.includes(error), wrong = error === 'badCredentials' ? t('faceWrongPassword') : error === 'tooManyAttempts' ? t('e_tooManyAttempts') : ''
  const failure = error && !wrong && <p role="alert" className="flex items-start gap-3 text-lg font-semibold"><Sign tone={spoiled ? 'alert' : 'bad'} />{t(`e_${error}` as Key)}. {t(spoiled ? 'faceAgain' : error === 'noStorage' ? 'faceNoStorage' : 'faceLater')}</p>
  const isOn = !!state?.computers
  return (
    <Dialog title={t(step === 'photo' ? 'faceStepPhoto' : 'faceSignIn')} onClose={onClose}>
      {failed ? <Notice tone="bg-alarm" title={t('loadFailed')} action={<Button onClick={load}>{t('retry')}</Button>}>{t('loadFailedBody')}</Notice> : !state ? <p role="status" className="min-h-40 text-lg text-quiet">{t('loading')}</p>
        : me.face === 'blocked' ? <><p className="text-lg">{t('faceBlocked')}</p>{failure && <div className="mt-5">{failure}</div>}<div className="mt-7 flex flex-wrap gap-3">{isOn && <Button disabled={busy} onClick={off}>{t('faceDelete')}</Button>}<Button variant="outline" onClick={onClose}>{t('close')}</Button></div></>
        : step === 'about' ? <>
          {isOn && <p className="mb-6 flex items-center gap-3 text-xl font-semibold"><Sign tone={state.here ? 'good' : 'info'} />{t(!state.here ? 'faceOnElsewhere' : state.computers > 1 ? 'faceOnHereToo' : 'faceOnHere', { n: state.here ? state.computers - 1 : state.computers })}</p>}
          <ul className="grid gap-4 text-lg">{(['faceFact1', 'faceFact2', 'faceFact3', 'faceFact4'] as const).map(k => <li key={k} className="border-t border-line pt-4 first:border-0 first:pt-0">{t(k, { days: state.days })}</li>)}</ul>
          {!state.here && <Check className="mt-6 rounded-2xl bg-tint px-5 py-4! text-lg" checked={agreed} onChange={e => setAgreed(e.target.checked)}>{t('faceAgree')}</Check>}
          {failure && <div className="mt-5">{failure}</div>}
          <div className="mt-6 flex flex-wrap items-center gap-3"><Button variant={state.here ? 'outline' : 'primary'} disabled={!state.here && !agreed} onClick={() => inWindow(() => setStep('photo'))}>{t(state.here ? 'faceNewPhoto' : 'continue')}</Button>{isOn && <Button variant="outline" disabled={busy} onClick={off}>{t(state.computers > 1 || !state.here ? 'faceTurnOffAll' : 'faceTurnOff')}</Button>}</div>
        </> : <form onSubmit={turnOn} noValidate>
          <Camera photo={photo} busy={busy} onPhoto={s => inWindow(() => { setPhoto(s); setError(null) })} />
          {photo && <div className="mt-5 grid gap-5">
            {failure}
            {busy ? <p role="status" className="flex min-h-12 items-center gap-3 text-lg"><AtWork />{t('faceChecking')}</p> : <>
              {!spoiled && <TextField label={t('faceYourPassword')} type="password" name="password" autoComplete="current-password" autoFocus value={password} onChange={e => { setPassword(e.target.value); setError(null) }} error={wrong} />}
              <div className="flex flex-wrap gap-3">{!spoiled && <Button type="submit" disabled={!password}>{t('faceTurnOn')}</Button>}<Button variant={spoiled ? 'primary' : 'outline'} onClick={() => inWindow(() => { setPhoto(null); setError(null) })}>{t('faceRetake')}</Button></div></>}
          </div>}
        </form>}
      {config.demo && me.face !== 'blocked' && <p className="mt-6 text-sm text-quiet">{t('faceDemo')}</p>}
    </Dialog>
  )
}
