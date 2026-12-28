import { useState, type InputHTMLAttributes } from 'react'
import { useI18n } from '../../i18n'
import { TextField } from '../../ui'

/** A password, which can be shown to check it. */
export function Password({ error, ...p }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  const { t } = useI18n(), [show, setShow] = useState(false)
  return (
    <div className="relative">
      <TextField label={t('password')} name="password" type={show ? 'text' : 'password'} autoComplete="current-password" error={error} {...p} />
      <button type="button" onClick={() => setShow(!show)} className="absolute -top-2 right-0 h-11 textlink">{show ? t('hidePassword') : t('showPassword')}</button>
    </div>
  )
}

/** The wording in `i18n/dict.ts` is approved. Don't change it without a new approval. */
export function TermsText() {
  const { t } = useI18n()
  return (
    <>
      <p className="mt-3 text-lg">{t('termsLead')}</p>
      <ul className="mt-7 grid gap-4">{([1, 2, 3, 4] as const).map(n => (
        <li key={n} className="border-t border-line pt-4"><h2 className="text-lg font-semibold">{t(`terms${n}`)}</h2><p className="mt-1 text-quiet">{t(`terms${n}Body`)}</p></li>
      ))}</ul>
    </>
  )
}
