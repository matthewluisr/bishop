import { useEffect, useState, type FormEvent } from 'react'
import { ScanFace } from 'lucide-react'
import { ApiError, api, type ErrorCode } from '../../api'
import { accounts } from '../../api/mock/demo'
import { config } from '../../config'
import { useI18n, type Key } from '../../i18n'
import { enter, glide } from '../../lib/motion'
import { useSession } from '../../session'
import { Preferences, useTitle } from '../../Shell'
import { Button, Half, Logo, TextField } from '../../ui'
import { FaceSignIn } from './FaceSignIn'
import { useWelcome } from './welcome'

/** The left-hand face waits here. Once someone is in, the other one arrives and the two of them make the bishop. */
function Split({ children }: { children: React.ReactNode }) {
  return (
    <div className="door relative grid min-h-dvh lg:grid-cols-2">
      <header className="relative min-h-24 max-lg:bg-rind"><div className="on-stage absolute inset-0 max-lg:hidden"><div className="fixed inset-y-0 left-0 w-full"><Half side="l" /></div></div><div className="on-stage fixed top-0 left-(--gutter) z-10 flex h-(--barh) items-center max-lg:absolute"><Logo /></div></header>
      <main className="relative flex flex-col px-(--gutter) pt-3.5 pb-24 lg:pl-[clamp(3rem,6vw,8rem)]"><Preferences className="-mr-3 self-end" /><div className="mx-auto my-auto w-full max-w-[36rem] py-6">{children}</div></main>
    </div>
  )
}

export function SignIn() {
  const { t } = useI18n(), { ended } = useSession(), [name, greet] = useWelcome()
  const [username, setUsername] = useState(''), [password, setPassword] = useState(''), [show, setShow] = useState(false)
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
    <Split>
      <div role="status">{name && <h1 className="say title">{t('welcome', { name })}</h1>}</div>
      {!name && <><h1 className="say title">{t('signIn')}</h1>
      <p className="mt-3 text-lg">{t('signInLead')}</p>
      <form onSubmit={submit} noValidate className="mt-8 grid gap-5">
        {ended && !error && <p role="status" className="rounded-3xl bg-tint px-5 py-4 text-lg font-semibold">{t('e_signedOut')}. {t('e_signedOut_body')}</p>}
        <div role="alert" className={error ? 'rounded-3xl bg-alarm px-5 py-4 text-lg font-semibold' : 'hidden'}>{error && t(`e_${error}` as Key)}</div>
        <TextField label={t('username')} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={e => setUsername(e.target.value)} error={tried && !username.trim() ? t('enterUsername') : ''} />
        <div className="relative">
          <TextField label={t('password')} name="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} error={tried && !password ? t('enterPassword') : ''} />
          <button type="button" onClick={() => setShow(!show)} className="absolute -top-2 right-0 h-11 textlink">{show ? t('hidePassword') : t('showPassword')}</button>
        </div>
        <div className="grid gap-3"><Button type="submit" big disabled={busy}>{busy ? t('signingIn') : t('signIn')}</Button>
          {ready && <Button variant="outline" big disabled={busy} onClick={() => setFace(true)}><ScanFace size={22} strokeWidth={2.2} aria-hidden="true" />{t('faceSignIn')}</Button>}</div>
      </form>
      {face && <FaceSignIn onClose={() => setFace(false)} onSpent={() => setReady(false)} />}
      <p className="mt-5">{t('noAccount')}</p>
      {config.demo && <div className="mt-8 rounded-3xl bg-tint p-5"><h2 className="font-semibold">{t('demoAccounts')}</h2><div className="mt-2 flex flex-wrap gap-2">
        {accounts.map(([u, k]) => <Button key={u} variant="light" onClick={() => { setUsername(u); setPassword('bishop'); setError(null) }}>{t(k)}</Button>)}
      </div></div>}</>}
    </Split>
  )
}

/** The wording in `i18n/dict.ts` is approved. Don't change it without a new approval. */
export function Terms() {
  const { t } = useI18n(), { setMe, signOut } = useSession(), [busy, setBusy] = useState(false)
  useTitle(t('termsTitle'))
  return (
    <Split>
      <h1 className="say title">{t('termsTitle')}</h1>
      <p className="mt-3 text-lg">{t('termsLead')}</p>
      <ul className="mt-6 grid gap-2.5">{([1, 2, 3, 4] as const).map(n => (
        <li key={n} className={`rounded-3xl px-5 py-4 bg-tint`}><h2 className="text-xl say">{t(`terms${n}`)}</h2><p className="mt-1 text-lg">{t(`terms${n}Body`)}</p></li>
      ))}</ul>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2"><Button big disabled={busy} onClick={async () => { setBusy(true); try { const me = await api.acceptTerms(); enter(() => setMe(me)) } catch { setBusy(false) } }}>{t('termsAgree')}</Button><Button variant="quiet" onClick={signOut}>{t('termsDecline')}</Button></div>
    </Split>
  )
}
