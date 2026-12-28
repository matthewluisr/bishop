import { useState } from 'react'
import { ApiError, api, type AccessRequest, type ErrorCode } from '../../api'
import { serviceById } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { day } from '../../lib/dates'
import { useMe } from '../../session'
import { Page, PageHead, useWaitingReload } from '../../Shell'
import { Badge, Button, Check, DataTable, Dialog, Loadable, Notice, TextArea, TextField, useLoad, useToast } from '../../ui'

type Settled = { approved: boolean; expiresOn: string | null }
/**
 * Access has no end unless the approver sets one. Once it's decided, the card stays where it is and says so,
 * because the next one moving up under the pointer would be approved by a second click. Undo stands in the opposite corner for the same reason.
 */
function Waiting({ q, own, settled, onDecide, onDecline, onUndo }: { q: AccessRequest; own: boolean; settled?: Settled; onDecide: (expiresOn: string | null) => Promise<void>; onDecline: () => void; onUndo: () => Promise<void> }) {
  const { t, tx, time, date } = useI18n(), [limited, setLimited] = useState(false), [until, setUntil] = useState(day(30)), [busy, setBusy] = useState(false), late = limited && !(until >= day())
  const hold = async (work: () => Promise<void>) => { setBusy(true); await work(); setBusy(false) }
  return (
    <li className={`flex flex-col rounded-3xl p-7 ${settled ? 'bg-tint' : 'bg-marker'}`}>
      <div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="text-lg"><b>{q.userName}</b></p><p>{q.department ?? t('noDepartment')}. {q.roleNames.length ? t('nowHas', { roles: q.roleNames.join(', '), count: q.roleNames.length }) : t('noRole')}</p></div>{settled && <Button variant="outline" disabled={busy} onClick={() => hold(onUndo)}>{t('undo')}</Button>}</div>
      <h3 className="say mt-3 text-2xl leading-tight">{tx(serviceById(q.serviceId)!.name)}</h3><p className="mt-3 rounded-2xl bg-paper p-4 text-lg break-words">{q.reason}</p><p className="mt-3 text-sm">{time(q.createdAt)}</p>
      {own ? <p className="mt-4 font-semibold">{t('e_ownRequest')}</p> : settled ? <div role="status" className="mt-4"><Badge wrap tone={settled.approved ? 'good' : 'plain'}>{t(settled.approved ? 'approvedTitle' : 'declinedTitle')}</Badge>{settled.approved && <p className="mt-1.5">{settled.expiresOn ? t('until', { date: date(settled.expiresOn) }) : t('noEnd')}</p>}</div> : <>
        <div className="mt-2 mb-4"><Check checked={limited} onChange={() => setLimited(!limited)}><b>{t('setEnd')}</b>{!limited && <span className="block text-sm">{t('noEndHint')}</span>}</Check>
          {limited && <div className="mt-1 max-w-72"><TextField type="date" label={t('lastDay')} min={day()} value={until} onChange={e => setUntil(e.target.value)} error={late ? t('endInPast') : ''} /></div>}</div>
        <div className="mt-auto flex flex-wrap gap-3"><Button disabled={busy || late} onClick={() => hold(() => onDecide(limited ? until : null))}>{t('approve')}</Button><Button variant="outline" disabled={busy} onClick={onDecline}>{t('decline')}</Button></div></>}
    </li>
  )
}

export function RequestsPage() {
  const { t, tx, time, date } = useI18n(), me = useMe(), toast = useToast(), list = useLoad(() => api.listRequests(), []), recount = useWaitingReload(), [settled, setSettled] = useState<Record<string, Settled | null>>({}) // Null is one that was undone.
  const [declining, setDeclining] = useState<AccessRequest | null>(null), [note, setNote] = useState(''), [busy, setBusy] = useState(false)
  const name = (q: AccessRequest) => tx(serviceById(q.serviceId)?.name ?? { en: q.serviceId, id: q.serviceId }), says = (e: unknown) => toast(t(`e_${(e instanceof ApiError ? e.code : 'unavailable') as ErrorCode}` as Key))
  const decide = async (q: AccessRequest, approve: boolean, expiresOn: string | null) => {
    setBusy(true)
    try { await api.decideRequest(q.id, { approve, note: approve ? '' : note, expiresOn }); setSettled(s => ({ ...s, [q.id]: { approved: approve, expiresOn } })); toast(!approve ? t('declinedToast') : expiresOn ? t('approvedUntilToast', { name: q.userName, service: name(q), date: date(expiresOn) }) : t('approvedToast', { name: q.userName, service: name(q) })); setDeclining(null); setNote('') }
    catch (e) { says(e) }
    setBusy(false); list.reload(); recount()
  }
  const undo = async (q: AccessRequest) => {
    try { await api.undoDecision(q.id); setSettled(s => ({ ...s, [q.id]: null })); toast(t('undoneToast', { name: q.userName })) } catch (e) { says(e) }
    list.reload(); recount()
  }
  // What was decided on this visit keeps its place, whatever order the list comes back in.
  const waiting = list.data?.filter(q => q.status === 'pending' || q.id in settled).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) ?? [], decided = list.data?.filter(q => q.status !== 'pending' && !(q.id in settled)) ?? []
  return (
    <>
      <PageHead title={t('requests')} lead={t('requestsLead')} />
      <Page><Loadable state={list}>
        <h2 className="say mb-5 text-2xl">{t('waiting')}</h2>
        {waiting.length === 0 ? <Notice title={t('noRequests')}>{t('noRequestsBody')}</Notice> : <ul className="grid gap-5 lg:grid-cols-2 min-[118.75rem]:grid-cols-3">{waiting.map(q => <Waiting key={q.id} q={q} own={q.userId === me.id} settled={settled[q.id] ?? undefined} onUndo={() => undo(q)} onDecide={d => decide(q, true, d)} onDecline={() => setDeclining(q)} />)}</ul>}
        {decided.length > 0 && <><h2 className="say mt-14 mb-3 text-2xl">{t('decided')}</h2><DataTable label={t('decided')} rows={decided} rowKey={q => q.id} columns={[
          { head: t('person'), cell: q => <b>{q.userName}</b> }, { head: t('service'), cell: name }, { head: t('why'), className: 'lg:max-w-sm', cell: q => <div className="[overflow-wrap:anywhere]">{q.reason}{q.note && <span className="block text-quiet">“{q.note}”</span>}</div> },
          { head: t('outcome'), cell: q => <><Badge wrap tone={q.status === 'approved' ? 'good' : 'plain'}>{t(q.status === 'approved' ? 'approvedBy' : 'declinedBy', { name: q.decidedBy ?? '' })}</Badge>{q.status === 'approved' && <span className="mt-1 block text-sm">{q.expiresOn ? t('until', { date: date(q.expiresOn) }) : t('noEnd')}</span>}</> }, { head: t('when'), cell: q => q.decidedAt && time(q.decidedAt) }]} /></>}
      </Loadable></Page>
      {declining && <Dialog title={t('declineTitle', { name: declining.userName })} onClose={() => setDeclining(null)}><TextArea label={t('declineNote')} rows={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} /><div className="mt-5 flex flex-wrap gap-3"><Button variant="danger" disabled={busy} onClick={() => decide(declining, false, null)}>{t('decline')}</Button><Button variant="outline" onClick={() => setDeclining(null)}>{t('cancel')}</Button></div></Dialog>}
    </>
  )
}
