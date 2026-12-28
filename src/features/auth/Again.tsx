import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { ApiError, api, type ErrorCode, type Me } from '../../api'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { useLeaving } from '../../leaving'
import { inWindow, useModal } from '../../lib/motion'
import { useCall } from '../../lib/title'
import { useMe, useSession } from '../../session'
import { Button } from '../../ui'
import { ScanHead } from '../../ui/ServiceIcon'
import { FaceSignIn } from './FaceSignIn'
import { Password, TermsText } from './parts'

/**
 * Signing in again on top of a page, which stays as it is: what someone typed, chose or found is still there, and a check that was running goes on.
 * Until then the page is covered, so nobody else can read it. The terms come with every sign-in, so they come here too.
 */
export function Again() {
  const { t, clock } = useI18n(), me = useMe(), { ended, lost, setMe, setEarly, signOut } = useSession(), { leave } = useLeaving(), ref = useModal(), id = useId()
  const [terms, setTerms] = useState(false), [password, setPassword] = useState(''), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<ErrorCode | 'saveFailed' | null>(null), [ready, setReady] = useState(false), [face, setFace] = useState(false)
  useCall(ended ? t('signIn') : '')
  // Never to the button that accepts them, or a second press of Enter after the password would agree to terms nobody read.
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (terms) title.current!.focus() }, [terms])
  useEffect(() => { api.faceReady().then(setReady, () => {}) }, [])
  /** The new session takes the place of the old one at once, so from here on there's no way back without the terms. */
  const next = (m: Me) => { lost(); if (m.termsAccepted) setMe(m); else inWindow(() => { setTerms(true); setFace(false); setBusy(false); setError(null) }) }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true); setError(null)
    if (!password) return
    setBusy(true)
    try { next(await api.signIn(me.username, password)) } catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) }
  }
  const agree = async () => {
    setBusy(true); setError(null)
    try { setMe(await api.acceptTerms()) } catch (x) { const over = x instanceof ApiError && x.code === 'signedOut'; inWindow(() => { if (over) setTerms(false); setError(over ? 'signedOut' : 'saveFailed'); setBusy(false) }) }
  }
  const must = ended || terms, close = () => { if (!must) setEarly(false) }
  const problem = <div role="alert" className={error ? 'rounded-2xl bg-alarm px-5 py-4 text-lg font-semibold' : 'hidden'}>{error && t((error === 'saveFailed' ? error : `e_${error}`) as Key)}</div>
  return (
    // Without a session there's nothing to go back to, so Escape does nothing. Where the browser closes it anyway, it opens again.
    <dialog ref={ref} aria-labelledby={id} closedby={must ? 'none' : 'closerequest'} onKeyDown={e => { if (must && e.key === 'Escape') e.preventDefault() }} onCancel={e => { if (e.target === ref.current) { e.preventDefault(); close() } }} onClose={e => { if (e.target === ref.current) { if (must) ref.current?.showModal(); else setEarly(false) } }}
      className="again m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-3xl bg-paper p-6 sm:p-9">
      <div className="flex items-start justify-between gap-4"><h1 ref={title} id={id} tabIndex={-1} className="say title outline-none">{t(terms ? 'termsTitle' : 'againTitle')}</h1>{!must && <button type="button" onClick={close} aria-label={t('close')} className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-tint"><X /></button>}</div>
      {terms ? <>
        <TermsText />
        <div className="mt-7 grid gap-5">{problem}<div className="flex flex-wrap items-center gap-x-6 gap-y-2"><Button big disabled={busy} onClick={agree}>{t('termsAgree')}</Button><Button variant="quiet" onClick={() => leave(signOut)}>{t('termsDecline')}</Button></div></div>
      </> : <>
        <p className="mt-3 text-lg">{ended ? t('againBody') : t('againEarly', { time: clock(me.sessionEndsAt) })}</p>
        <form onSubmit={submit} noValidate className="mt-7 grid gap-5">
          <p className="rounded-2xl bg-tint px-5 py-4"><b className="block text-lg leading-snug">{me.displayName}</b><span className="typed text-quiet">{me.username}</span></p>
          {/* For password managers, which go by the username. */}
          <input type="text" name="username" autoComplete="username" value={me.username} readOnly tabIndex={-1} aria-hidden="true" className="sr-only" />
          {problem}
          <Password data-first value={password} onChange={e => setPassword(e.target.value)} error={tried && !password ? t('enterPassword') : ''} />
          <div className="grid gap-3"><Button type="submit" big disabled={busy}>{busy ? t('signingIn') : t('signIn')}</Button>
            {ready && <Button variant="outline" big disabled={busy} onClick={() => setFace(true)}><ScanHead size={22} strokeWidth={2.2} aria-hidden="true" />{t('faceSignIn')}</Button>}</div>
        </form>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1"><Button variant="quiet" onClick={() => leave(signOut)}>{t('someoneElse')}</Button>{config.demo && <Button variant="quiet" onClick={() => setPassword('bishop')}>{t('demoPassword')}</Button>}</div>
        {face && <FaceSignIn only={{ ...me, onIn: next, onOther: lost }} onClose={() => setFace(false)} onSpent={() => setReady(false)} />}
      </>}
    </dialog>
  )
}
