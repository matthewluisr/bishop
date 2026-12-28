import { useEffect, useState, type FormEvent } from 'react'
import { ScanFace } from 'lucide-react'
import { ApiError, api, type ErrorCode } from '../../api'
import { accounts } from '../../api/mock/demo'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { enter, glide } from '../../lib/motion'
import { useTitle } from '../../lib/title'
import { useSession } from '../../session'
import { Preferences } from '../../Shell'
import { Button, Logo, Still, TextField, useWater } from '../../ui'
import { FaceSignIn } from './FaceSignIn'
import { Password, TermsText } from './parts'
import { useWelcome } from './welcome'

/** The ink is still loose here, at both sides of the words. Once someone is in, it runs together and finds its form: see `open` in `art/stage.ts`. */
function Door({ children }: { children: React.ReactNode }) {
  useWater({ scene: 'loose', at: 'edges' })
  return (
    <>
      <header className="topbar sticky top-0 z-20 flex h-(--barh) items-center justify-between px-(--gutter)"><Logo /><Preferences className="-mr-3" /></header>
      <div className="door"><main data-quiet>{children}</main><Still /></div>
    </>
  )
}

export function SignIn() {
  const { t } = useI18n(), { ended } = useSession(), [name, greet] = useWelcome()
  const [username, setUsername] = useState(''), [password, setPassword] = useState('')
  const [error, setError] = useState<ErrorCode | null>(null), [tried, setTried] = useState(false), [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false), [face, setFace] = useState(false)
  useTitle(t('signIn'))
  useEffect(() => { api.faceReady().then(setReady, () => {}) }, [])
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true); setError(null)
    if (!username.trim() || !password) return
    setBusy(true)
    try { const me = await api.signIn(username, password); glide(() => greet(me), { whole: 'quick' }) } catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) }
  }
  return (
    <Door>
      <div role="status">{name && <h1 className="greeting say big">{t('welcome', { name })}</h1>}</div>
      {!name && <><h1 className="say title">{t('signIn')}</h1>
      <p className="mt-3 text-lg text-quiet">{t('signInLead')}</p>
      <form onSubmit={submit} noValidate className="mt-9 grid gap-6">
        {ended && !error && <p role="status" className="rounded-2xl bg-tint px-5 py-4 text-lg font-semibold">{t('e_signedOut')}. {t('e_signedOut_body')}</p>}
        <div role="alert" className={error ? 'rounded-2xl bg-alarm px-5 py-4 text-lg font-semibold' : 'hidden'}>{error && t(`e_${error}` as Key)}</div>
        <TextField label={t('username')} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={e => setUsername(e.target.value)} error={tried && !username.trim() ? t('enterUsername') : ''} />
        <Password value={password} onChange={e => setPassword(e.target.value)} error={tried && !password ? t('enterPassword') : ''} />
        <div className="mt-2 grid gap-3"><Button type="submit" big disabled={busy}>{busy ? t('signingIn') : t('signIn')}</Button>
          {ready && <Button variant="outline" big disabled={busy} onClick={() => setFace(true)}><ScanFace size={22} strokeWidth={1.8} aria-hidden="true" />{t('faceSignIn')}</Button>}</div>
      </form>
      {face && <FaceSignIn onClose={() => setFace(false)} onSpent={() => setReady(false)} />}
      <p className="mt-6 text-quiet">{t('noAccount')}</p>
      {config.demo && <div className="mt-8"><h2 className="text-sm text-quiet">{t('demoAccounts')}</h2><div className="mt-1 -ml-1 flex flex-wrap gap-x-4">
        {accounts.map(([u, k]) => <Button key={u} variant="quiet" onClick={() => { setUsername(u); setPassword('bishop'); setError(null) }}>{t(k)}</Button>)}
      </div></div>}</>}
    </Door>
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
    <Door>
      <h1 className="say title">{t('termsTitle')}</h1>
      <TermsText />
      <div role="alert" className={failed ? 'mt-7 rounded-2xl bg-alarm px-5 py-4 text-lg font-semibold' : 'hidden'}>{failed && t('saveFailed')}</div>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2"><Button big disabled={busy} onClick={agree}>{t('termsAgree')}</Button><Button variant="quiet" onClick={signOut}>{t('termsDecline')}</Button></div>
    </Door>
  )
}
