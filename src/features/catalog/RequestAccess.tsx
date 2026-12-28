import { useState, type FormEvent } from 'react'
import { api } from '../../api'
import { connected, type Service, type ServiceId } from '../../data/services'
import { purposes } from '../../data/purposes'
import { useI18n } from '../../i18n'
import { useTitle } from '../../lib/title'
import { useMe, useSession } from '../../session'
import { Bar, Button, Cancel, Check, Dialog, QuietPage, TextArea, useToast } from '../../ui'
import { Purpose } from '../service/Purpose'

export function RequestAccess({ service, onClose }: { service: Service; onClose: () => void }) {
  const { t, tx } = useI18n(), { refresh } = useSession(), me = useMe(), toast = useToast()
  const [reason, setReason] = useState(''), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false)
  const last = me.requests.find(q => q.serviceId === service.id), [more, setMore] = useState<ServiceId[]>([])
  const others = connected.filter(s => s.id !== service.id && me.available.includes(s.id) && !me.services.includes(s.id) && !me.requests.some(q => q.serviceId === s.id && q.status === 'pending'))
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true)
    if (!reason.trim()) return
    setBusy(true); setFailed(false)
    try { for (const id of [service.id, ...more]) await api.requestAccess(id, reason); await refresh(); toast(more.length ? t('requestsSent', { n: more.length + 1 }) : t('requestSent')); onClose() } catch { setFailed(true); setBusy(false) }
  }
  return (
    <Dialog changed={!!reason.trim() && !busy} title={t('requestTitle', { service: tx(service.name) })} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <p className="text-lg">{tx(purposes[service.id].why)}</p>
        {last?.status === 'declined' && <div className="rounded-3xl bg-alarm p-5"><p className="font-semibold">{t('lastDeclined')}</p>{last.note && <p>{last.note}</p>}</div>}
        <TextArea label={t('reason')} hint={t('reasonHint')} rows={4} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} error={tried && !reason.trim() ? t('reasonMissing') : ''} />
        {others.length > 0 && <details className="rounded-3xl bg-tint px-5 py-3"><summary className="min-h-9 pt-1 font-semibold">{t('alsoAsk')}</summary><div className="mt-1 grid gap-x-6 sm:grid-cols-2">{others.map(s => <Check key={s.id} checked={more.includes(s.id)} onChange={() => setMore(m => (m.includes(s.id) ? m.filter(x => x !== s.id) : [...m, s.id]))}>{tx(s.name)}</Check>)}</div></details>}
        {failed && <p role="alert" className="rounded-3xl bg-alarm p-4 font-semibold">{t('saveFailed')}</p>}
        <Bar><Button type="submit" disabled={busy}>{t('sendRequest', { n: more.length + 1 })}</Button><Cancel /></Bar>
      </form>
    </Dialog>
  )
}

/** Shown when someone opens a link to a service they can't use. */
export function LockedService({ service }: { service: Service }) {
  const { t, tx } = useI18n(), me = useMe(), [asking, setAsking] = useState(false)
  const pending = me.requests.some(q => q.serviceId === service.id && q.status === 'pending')
  useTitle(tx(service.name))
  return <><QuietPage scene={service.category} title={t('lockedTitle', { service: tx(service.name) })} action={!pending && <Button big data-ask="request-access" onClick={() => setAsking(true)}>{t('requestAccess')}</Button>} more={<Purpose id={service.id} className="mx-auto mt-10 max-w-[40rem] text-left" />}>{t(pending ? 'lockedPending' : 'lockedBody')}</QuietPage>{asking && <RequestAccess service={service} onClose={() => setAsking(false)} />}</>
}
