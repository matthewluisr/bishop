import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ScanFace } from 'lucide-react'
import { ApiError, api, type ErrorCode } from '../../api'
import { accounts } from '../../api/mock/demo'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { enter, swap } from '../../lib/motion'
import { useTitle } from '../../lib/title'
import { useSession } from '../../session'
import { Preferences } from '../../Shell'
import { Stand } from '../../table/Table'
import { Button, Logo, TextField } from '../../ui'
import { Still } from '../../ui/AtWork'
import { FaceSignIn } from './FaceSignIn'
import { Password, TermsText } from './parts'
import { useWelcome } from './welcome'

/** Before someone has signed in it's evening, and only one side of the bishop is lit. It stands where it does on the start page, so that's where the light comes up. */
function Split({ lit, children }: { lit?: boolean; children: React.ReactNode }) {
  return (
    <>
      <header className="topbar sticky top-0 z-20 flex h-(--barh) items-center justify-between px-(--gutter)"><Logo /><Preferences className="-mr-3" /></header>
      <div className="two"><main className="open"><div className="words max-w-[33rem]">{children}</div></main>
        <div className="side"><div><Stand className="spot" fixed at="f1" view="evening" light={lit ? 1 : 0} /></div></div><Still /></div>
    </>
  )
}

export function SignIn() {
  const { t } = useI18n(), { ended } = useSession(), [name, greet] = useWelcome()
  const [username, setUsername] = useState(''), [password, setPassword] = useState('')
  const [error, setError] = useState<ErrorCode | null>(null), [tried, setTried] = useState(false), [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false), [face, setFace] = useState(false), box = useRef<HTMLDivElement>(null)
  useTitle(t('signIn'))
  useEffect(() => { api.faceReady().then(setReady, () => {}) }, [])
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true); setError(null)
    if (!username.trim() || !password) return
    setBusy(true)
    try { const me = await api.signIn(username, password); swap(() => greet(me), { within: box.current, wait: 0.1 }) } catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) }
  }
  return (
    <Split lit={!!name}><div ref={box}>
      <div role="status">{name && <h1 className="say big">{t('welcome', { name })}</h1>}</div>
      {!name && <><h1 className="say title">{t('signIn')}</h1>
      <p className="mt-3 text-lg">{t('signInLead')}</p>
      <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
        {ended && !error && <p role="status" className="rounded-2xl bg-tint px-5 py-4 text-lg font-semibold">{t('e_signedOut')}. {t('e_signedOut_body')}</p>}
        <div role="alert" className={error ? 'rounded-2xl bg-alarm px-5 py-4 text-lg font-semibold' : 'hidden'}>{error && t(`e_${error}` as Key)}</div>
        <TextField label={t('username')} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={e => setUsername(e.target.value)} error={tried && !username.trim() ? t('enterUsername') : ''} />
        <Password value={password} onChange={e => setPassword(e.target.value)} error={tried && !password ? t('enterPassword') : ''} />
        <div className="grid gap-3"><Button type="submit" big disabled={busy}>{busy ? t('signingIn') : t('signIn')}</Button>
          {ready && <Button variant="outline" big disabled={busy} onClick={() => setFace(true)}><ScanFace size={22} strokeWidth={2.2} aria-hidden="true" />{t('faceSignIn')}</Button>}</div>
      </form>
      {face && <FaceSignIn onClose={() => setFace(false)} onSpent={() => setReady(false)} />}
      <p className="mt-5">{t('noAccount')}</p>
      {config.demo && <div className="card mt-8 p-5"><h2 className="font-semibold">{t('demoAccounts')}</h2><div className="mt-2 flex flex-wrap gap-2">
        {accounts.map(([u, k]) => <Button key={u} variant="light" onClick={() => { setUsername(u); setPassword('bishop'); setError(null) }}>{t(k)}</Button>)}
      </div></div>}</>}
    </div></Split>
  )
}

export function Terms() {
  const { t } = useI18n(), { setMe, signOut, lost } = useSession(), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false)
  const agree = async () => {
    setBusy(true); setFailed(false)
    try { const me = await api.acceptTerms(); enter(() => setMe(me)) } catch (x) { if (x instanceof ApiError && x.code === 'signedOut') lost(); else { setFailed(true); setBusy(false) } }
  }
  useTitle(t('termsTitle'))
  return (
    <Split lit>
      <h1 className="say title">{t('termsTitle')}</h1>
      <TermsText />
      <div role="alert" className={failed ? 'mt-7 rounded-2xl bg-alarm px-5 py-4 text-lg font-semibold' : 'hidden'}>{failed && t('saveFailed')}</div>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2"><Button big disabled={busy} onClick={agree}>{t('termsAgree')}</Button><Button variant="quiet" onClick={signOut}>{t('termsDecline')}</Button></div>
    </Split>
  )
}
