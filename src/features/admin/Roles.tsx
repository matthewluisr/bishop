import { useState, type FormEvent } from 'react'
import { Plus, ScrollText, UserCheck, Users } from 'lucide-react'
import { ApiError, api, type Permission, type Role, type RoleDraft } from '../../api'
import { config } from '../../config'
import { categories, connected, type Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useMe, useSession } from '../../session'
import { Page, PageHead } from '../../Shell'
import { Ask, Bar, Button, Check, Dialog, Loadable, Switch, Tag, TextField, useLoad, useToast } from '../../ui'
import { lookAgain, turnedOff } from '../assistant'

const permissions: Permission[] = config.features.accessRequests ? ['manage-users', 'review-requests', 'view-activity'] : ['manage-users', 'view-activity']
const signs: Record<Permission, typeof Users> = { 'manage-users': Users, 'review-requests': UserCheck, 'view-activity': ScrollText }
const engines = connected.filter(s => s.runsIn === 'engine')
const byCategory = categories.map(c => ({ ...c, services: engines.filter(s => s.category === c.id) })).filter(c => c.services.length)

function RoleForm({ role, onClose, onSaved }: { role: (Role & { members: number }) | null; onClose: () => void; onSaved: (message: string) => void }) {
  const { t, tx } = useI18n(), [d, setD] = useState<RoleDraft>(role ?? { name: '', description: '', services: [], permissions: [] }), [changed, setChanged] = useState(false)
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [removing, setRemoving] = useState(false)
  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]), set = (p: Partial<RoleDraft>) => { setD(x => ({ ...x, ...p })); setChanged(true); setError(null) }
  const attempt = async (work: () => Promise<string>) => { setBusy(true); try { onSaved(await work()) } catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) } }
  const submit = (e: FormEvent) => {
    e.preventDefault(); setTried(true)
    if (d.name.trim()) attempt(async () => t(role ? 'roleSaved' : 'roleCreated', { name: (await api.saveRole({ id: role?.id, name: d.name.trim(), description: d.description.trim(), services: d.services, permissions: d.permissions })).name }))
  }
  return (
    <Dialog side changed={changed} title={role ? t('editUser', { name: role.name }) : t('newRole')} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        <TextField label={t('roleName')} maxLength={60} value={d.name} onChange={e => set({ name: e.target.value })} error={error === 'roleNameTaken' ? t('e_roleNameTaken') : tried && !d.name.trim() ? t('roleNameMissing') : ''} />
        <TextField label={t('description')} maxLength={160} value={d.description} onChange={e => set({ description: e.target.value })} />
        {byCategory.map(c => <fieldset key={c.id}><legend className="text-lg font-semibold">{tx(c.name)}</legend>{c.services.map(s => <Check key={s.id} checked={d.services.includes(s.id)} onChange={() => set({ services: flip(d.services, s.id) })}>{tx(s.name)}</Check>)}</fieldset>)}
        <p className="text-sm text-quiet">{t('toolsForAll')}</p>
        <fieldset className="card p-5"><legend className="sr-only">{t('permissions')}</legend><p className="text-lg font-semibold" aria-hidden="true">{t('permissions')}</p>{permissions.map(p => <Check key={p} checked={d.permissions.includes(p)} onChange={() => set({ permissions: flip(d.permissions, p) })}>{t(`p_${p}`)}</Check>)}</fieldset>
        {error && error !== 'roleNameTaken' && <p role="alert" className="rounded-3xl bg-alarm p-4 font-semibold">{t(`e_${error}` as Key)}</p>}
        {role && (removing ? <div className="rounded-3xl bg-alarm p-5"><p className="font-semibold">{t('deleteRoleAsk', { name: role.name })}</p><p>{role.members === 0 ? t('deleteRoleNobody') : role.members === 1 ? t('deleteRole_one') : t('deleteRole_many', { n: role.members })}</p><div className="mt-4 flex flex-wrap gap-3"><Button variant="danger" disabled={busy} onClick={() => attempt(async () => { await api.deleteRole(role.id); return t('roleDeleted', { name: role.name }) })}>{t('deleteRole')}</Button><Button variant="outline" onClick={() => setRemoving(false)}>{t('keep')}</Button></div></div>
          : <Button variant="quiet" className="self-start text-danger" onClick={() => setRemoving(true)}>{t('deleteRole')}</Button>)}
        <Bar><Button type="submit" disabled={busy}>{role ? t('save') : t('createRole')}</Button><Button variant="outline" onClick={onClose}>{t('cancel')}</Button></Bar>
      </form>
    </Dialog>
  )
}

/** Turns a service off for everyone, whatever their role. Turning one off asks first, because everyone notices. */
function Switches() {
  const { t, tx } = useI18n(), me = useMe(), { refresh } = useSession(), toast = useToast(), [busy, setBusy] = useState(''), [asking, setAsking] = useState<Service | null>(null)
  const flip = async (s: Service, on: boolean) => {
    setBusy(s.id); setAsking(null)
    try { await api.setServiceOn(s.id, on); await refresh(); toast(t(on ? 'switchedOnToast' : 'switchedOffToast', { service: tx(s.name) })) } catch { toast(t('saveFailed')) }
    setBusy('')
  }
  return (
    <section data-ask="service-switches" className="mt-16"><h2 className="say mid">{t('switches')}</h2><p className="mt-2 mb-7 text-lg text-quiet">{t('switchesLead')}</p>
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{byCategory.map(c => <fieldset key={c.id}><legend className="text-lg font-semibold">{tx(c.name)}</legend>{c.services.map(s => { const on = me.available.includes(s.id); return <Switch key={s.id} on={on} disabled={busy === s.id} note={t(on ? 'on' : 'off')} onChange={() => (on ? setAsking(s) : flip(s, true))}>{tx(s.name)}</Switch> })}</fieldset>)}</div>
      {asking && <Ask title={t('turnOffAsk', { service: tx(asking.name) })} yes={t('turnOff')} onYes={() => flip(asking, false)} onClose={() => setAsking(null)}>{t('turnOffAsk_body')}</Ask>}</section>
  )
}

/** The assistant is one switch for everyone. Without a language model it can't be turned on, but it can always be turned off. */
function AssistantCard() {
  const { t, time } = useI18n(), toast = useToast(), state = useLoad(() => api.assistantSwitch(), []), [busy, setBusy] = useState(false), s = state.data, name = config.productName
  const flip = async () => {
    setBusy(true)
    try { await api.setAssistantOn(!s!.on); toast(t(s!.on ? 'sw_offToast' : 'sw_onToast')); if (s!.on) turnedOff(); else lookAgain() } catch { toast(t('saveFailed')) }
    state.reload(); setBusy(false)
  }
  return (
    <section data-ask="assistant-switch" className="mt-16"><h2 className="say mid">{t('sw_title')}</h2><p className="mt-2 mb-7 max-w-[68ch] text-lg text-quiet">{t('sw_lead', { name })}</p>
      <Loadable state={state}>{s && <div className="card max-w-[46rem] p-7">
        <Switch on={s.on} disabled={busy || (!s.on && s.model === 'none')} note={t(s.on ? 'on' : 'off')} onChange={flip}>{t('as_ask', { name })}</Switch>
        <p className="mt-3 text-lg">{t('sw_body')}</p>
        {s.model !== 'ready' && <p className="mt-3 font-semibold">{t(s.model === 'none' ? 'sw_none' : 'sw_away')}</p>}
        {s.changedAt && s.changedBy && <p className="mt-3 text-quiet">{t(s.on ? 'sw_onBy' : 'sw_offBy', { name: s.changedBy, time: time(s.changedAt) })}</p>}
      </div>}</Loadable></section>
  )
}

export function RolesPage() {
  const { t, tx } = useI18n(), toast = useToast(), { refresh } = useSession(), list = useLoad(() => api.listRoles(), []), [editing, setEditing] = useState<(Role & { members: number }) | null | undefined>()
  return (
    <>
      <PageHead title={t('roles')} lead={t('rolesLead')} action={<Button variant="primary" big data-ask="new-role" onClick={() => setEditing(null)}><Plus size={20} aria-hidden="true" />{t('newRole')}</Button>} />
      <Page><Loadable state={list}><ul data-ask="role-list" className="grid gap-5 lg:grid-cols-2 min-[118.75rem]:grid-cols-3">{list.data?.map(r => (
        <li key={r.id} className={"card flex flex-col p-7"}>
          <div className="flex items-start justify-between gap-4"><div className="min-w-0"><h2 className="say text-2xl leading-tight break-words">{r.name}</h2><p className="mt-1 text-lg">{r.description}</p></div><Button variant="light" aria-label={t('editUser', { name: r.name })} onClick={() => setEditing(r)}>{t('edit')}</Button></div>
          <p className="mt-4 text-lg font-semibold">{r.members === 1 ? t('members_one') : t('members_many', { n: r.members })}, {t('servicesOf', { n: r.services.length, total: engines.length })}</p>
          {r.permissions.length > 0 && <ul className="mt-4 grid gap-2">{r.permissions.map(p => { const Sign = signs[p]; return <li key={p} className="flex gap-3"><Sign size={19} strokeWidth={2.1} className="mt-0.5 shrink-0" aria-hidden="true" />{t(`p_${p}`)}</li> })}</ul>}
          {r.services.length > 0 && r.services.length < engines.length && <ul className="mt-4 flex flex-wrap gap-1.5">{engines.filter(s => r.services.includes(s.id)).map(s => <li key={s.id}><Tag>{tx(s.name)}</Tag></li>)}</ul>}
        </li>
      ))}</ul><Switches /><AssistantCard /></Loadable></Page>
      {editing !== undefined && <RoleForm role={editing} onClose={() => setEditing(undefined)} onSaved={m => { toast(m); setEditing(undefined); list.reload(); refresh() }} />}
    </>
  )
}
