import { useState } from 'react'
import { Forward } from 'lucide-react'
import { useNavigate } from 'react-router'
import type { Sample } from '../../api'
import { serviceById, services, type ServiceId } from '../../data/services'
import { useI18n } from '../../i18n'
import { asPhoto, hand, needsOriginal, takesPicture, type Change } from '../../lib/carry'
import { useMe } from '../../session'
import { Button, Dialog, useToast } from '../../ui'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { StatusMark } from '../status'

interface Props { from: ServiceId; /** What was put in. */ input?: Sample; /** The picture that came out, and what was done to it. Without it, the photo itself is passed on. */ url?: string; change?: Change; big?: boolean; className?: string }
/** Takes a picture straight to another check, without saving it and choosing it again. */
export function SendOn({ from, input, url, change, big = true, className }: Props) {
  const { t, tx } = useI18n(), me = useMe(), go = useNavigate(), toast = useToast(), [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const edited = (!!change && change !== 'decoded') || !!input?.edited, mine = services.filter(s => me.services.includes(s.id) && takesPicture(s, from, change)), left = edited ? mine.filter(s => needsOriginal.includes(s.id)) : [], list = mine.filter(s => !left.includes(s)), shown = url ?? input?.url
  if (!list.length || !shown || input?.example) return null
  const send = async (to: ServiceId) => {
    setBusy(true)
    try {
      const base = (input?.name ?? 'photo').replace(/\.\w+$/, ''), file = await asPhoto(shown, change ? `${base}-${change}` : base)
      hand(to, { kind: to === 'encoding-converter' ? 'media' : 'photo', ...file, edited }); setOpen(false); go(`/s/${to}`)
      toast(t(url ? 'carriedResult' : 'carriedPhoto', { from: tx(serviceById(from)!.name) }))
    } catch { setBusy(false); toast(t('carryFailed')) }
  }
  return <><Button big={big} variant="light" data-ask="send-on" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}><Forward size={big ? 20 : 18} aria-hidden="true" />{t(url ? 'sendResult' : 'sendPhoto')}</Button>
    {open && <Dialog wide title={t(url ? 'sendResult' : 'sendPhoto')} onClose={() => setOpen(false)}>
      <div className="grid items-start gap-8 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <img src={shown} alt={t('picture')} className="photo max-h-56 w-full bg-white object-contain ring-1 ring-line max-sm:w-32" />
        <div><p className="mb-3 text-lg">{t('sendBody')}</p>
          <ul className="grid gap-x-6 gap-y-1 md:grid-cols-2">{list.map(s => <li key={s.id}><button type="button" disabled={busy} onClick={() => send(s.id)} className="group -mx-3.5 flex h-full w-[calc(100%+1.75rem)] items-start gap-3.5 rounded-2xl px-3.5 py-2.5 text-left leading-snug hover:bg-tint disabled:opacity-60"><ServiceIcon id={s.id} className="size-6" /><span className="min-w-0"><b className="block font-semibold group-hover:underline group-hover:underline-offset-4">{tx(s.name)}</b><span className="block text-sm text-quiet">{tx(s.description)}</span><StatusMark id={s.id} /></span></button></li>)}</ul>
          {left.length > 0 && <p className="mt-5 border-t border-line pt-4 text-sm text-quiet">{t('needOriginal', { names: left.map(s => tx(s.name)).join(', '), n: left.length })}</p>}</div>
      </div>
    </Dialog>}</>
}
