import { useState, type FormEvent } from 'react'
import { ArrowDownAZ, ArrowUpAZ, UserPlus } from 'lucide-react'
import { ApiError, api, type ExtraService, type Role, type User, type UserDraft } from '../../api'
import { categories, connected } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { day, expired } from '../../lib/dates'
import { useSession } from '../../session'
import { Page, PageHead } from '../../Shell'
import { Badge, Bar, Button, Check, DataTable, DateField, Dialog, Empty, Loadable, Pager, SelectField, TextField, useLoad, useToast } from '../../ui'

const engines = connected.filter(s => s.runsIn === 'engine')
export function UserForm({ user, roles, onClose, onSaved }: { user: User | null; roles: Role[]; onClose: () => void; onSaved: (u: User) => void }) {
  const { t, tx } = useI18n()
  const [d, setD] = useState<UserDraft>(user ?? { username: '', displayName: '', status: 'active', roleIds: [], extraServices: [] })
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [changed, setChanged] = useState(false), [error, setError] = useState<string | null>(null)
  const set = (p: Partial<UserDraft>) => { setD(x => ({ ...x, ...p })); setChanged(true); setError(null) }
  const username = d.username.trim(), goodName = username.length > 0 && !/\s/.test(username), byRole = new Set(roles.filter(r => d.roleIds.includes(r.id)).flatMap(r => r.services))
  const extra = (id: string) => d.extraServices.find(x => x.serviceId === id), put = (x: ExtraService) => set({ extraServices: [...d.extraServices.filter(y => y.serviceId !== x.serviceId), x] })
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true)
    if (!goodName || !d.displayName.trim()) return
    setBusy(true)
    try { onSaved(await api.saveUser({ id: user?.id, username, displayName: d.displayName.trim(), status: d.status, roleIds: d.roleIds, extraServices: d.extraServices })) } catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) }
  }
  return (
    <Dialog side changed={changed} title={user ? t('editUser', { name: user.displayName }) : t('enrol')} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        <TextField label={t('username')} value={d.username} maxLength={64} autoCapitalize="none" spellCheck={false} onChange={e => set({ username: e.target.value })} hint={t('usernameHint')} error={error === 'usernameTaken' ? t('e_usernameTaken') : tried && !goodName ? t('usernameRule') : ''} />
        <TextField label={t('displayName')} value={d.displayName} maxLength={120} onChange={e => set({ displayName: e.target.value })} error={tried && !d.displayName.trim() ? t('nameMissing') : ''} />
        <p><b className="block">{t('department')}</b>{user?.department ?? <span className="text-quiet">{t('departmentLater')}</span>}</p>
        <fieldset><legend className="mb-1 font-semibold">{t('roles')}</legend>{roles.map(r => <Check key={r.id} checked={d.roleIds.includes(r.id)} onChange={() => set({ roleIds: d.roleIds.includes(r.id) ? d.roleIds.filter(x => x !== r.id) : [...d.roleIds, r.id] })}><b>{r.name}</b><span className="block text-sm text-quiet">{r.description}</span></Check>)}</fieldset>
        <details className="rounded-3xl bg-tint px-5 py-3" open={d.extraServices.length > 0 || undefined}><summary className="min-h-9 pt-1 font-semibold">{t('extra')}</summary><p className="mt-1 text-sm text-quiet">{t('extraHint')}</p>
          {categories.filter(c => engines.some(s => s.category === c.id)).map(c => <fieldset key={c.id} className="mt-3"><legend className="font-semibold">{tx(c.name)}</legend>{engines.filter(s => s.category === c.id).map(s => {
            const x = extra(s.id), inRole = byRole.has(s.id)
            return <div key={s.id}><Check disabled={inRole} note={inRole ? t('fromRole') : x && expired(x.expiresOn) ? t('ended') : undefined} checked={inRole || !!x} onChange={() => (x ? set({ extraServices: d.extraServices.filter(y => y !== x) }) : put({ serviceId: s.id, expiresOn: null }))}>{tx(s.name)}</Check>
              {x && !inRole && <div className="mb-3 ml-8.5 max-w-64"><DateField label={t('lastDayOf', { service: tx(s.name) })} empty={t('noEnd')} min={day()} value={x.expiresOn ?? ''} onChange={d => put({ serviceId: s.id, expiresOn: d || null })} /></div>}</div>
          })}</fieldset>)}</details>
        <Check checked={d.status === 'active'} onChange={() => set({ status: d.status === 'active' ? 'disabled' : 'active' })}><b>{t('canSignIn')}</b></Check>
        {error && error !== 'usernameTaken' && <p role="alert" className="rounded-3xl bg-alarm p-4 font-semibold">{t(`e_${error}` as Key)}</p>}
        <Bar><Button type="submit" disabled={busy}>{user ? t('save') : t('enrol')}</Button><Button variant="outline" onClick={onClose}>{t('cancel')}</Button></Bar>
      </form>
    </Dialog>
  )
}

const blank = { search: '', department: '', roleId: '', status: '', page: 1, descending: false }
export function UsersPage() {
  const { t, time } = useI18n(), toast = useToast(), { refresh } = useSession()
  const [q, setQ] = useState(blank), [editing, setEditing] = useState<User | null | undefined>()
  const list = useLoad(() => api.listUsers(q), [q]), roles = useLoad(() => api.listRoles(), []), departments = useLoad(() => api.listDepartments(), [])
  const filter = (p: Partial<typeof q>) => setQ(x => ({ ...x, page: 1, ...p })), Sort = q.descending ? ArrowUpAZ : ArrowDownAZ, role = (id: string) => roles.data?.find(r => r.id === id)?.name ?? ''
  return (
    <>
      <PageHead title={t('users')} lead={t('usersLead')} tabs={[['/users', 'users'], ['/users/review', 'review']]} action={<Button variant="primary" big data-ask="add-user" disabled={!roles.data} onClick={() => setEditing(null)}><UserPlus size={20} aria-hidden="true" />{t('enrol')}</Button>} />
      <Page>
        <div className="mb-5 grid items-end grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div className="max-lg:col-span-2"><TextField type="search" data-ask="find-user" label={t('findUser')} value={q.search} onChange={e => filter({ search: e.target.value })} /></div>
          <SelectField label={t('department')} value={q.department} onChange={e => filter({ department: e.target.value })} options={[['', t('all')], ...(departments.data ?? []).map(d => [d, d] as [string, string])]} />
          <SelectField label={t('role')} value={q.roleId} onChange={e => filter({ roleId: e.target.value })} options={[['', t('all')], ...(roles.data ?? []).map(r => [r.id, r.name] as [string, string])]} />
          <SelectField label={t('status')} value={q.status} onChange={e => filter({ status: e.target.value })} options={[['', t('all')], ['active', t('active')], ['disabled', t('disabled')]]} />
          <button type="button" aria-label={t('sortName')} title={t('sortName')} onClick={() => filter({ descending: !q.descending })} className="flex size-12 items-center justify-center rounded-2xl border border-edge text-strong hover:border-strong hover:bg-tint"><Sort /></button>
        </div>
        <Loadable state={list}>{list.data?.total === 0 ? <Empty title={t('noUsers')} action={<Button onClick={() => setQ(blank)}>{t('clearFilters')}</Button>} /> : <>
          <DataTable label={t('users')} busy={list.busy} rows={list.data?.items ?? []} rowKey={u => u.id} columns={[
            { head: t('name'), className: 'lg:max-w-xs', cell: u => <><span className="block leading-snug font-semibold">{u.displayName}</span><span className="typed text-quiet">{u.username}</span></> },
            { head: t('department'), className: 'lg:max-w-56', cell: u => u.department ?? <span className="text-quiet">{t('noDepartment')}</span> },
            { head: t('access'), className: 'lg:max-w-xs', cell: u => { const n = u.extraServices.filter(x => !expired(x.expiresOn)).length; return <>{u.roleIds.map(role).filter(Boolean).join(', ') || <span className="text-quiet">{t('noRole')}</span>}{n > 0 && <span className="block text-sm text-quiet">{n === 1 ? t('extraCount_one') : t('extraCount_many', { n })}</span>}</> } },
            { head: t('lastSignIn'), className: 'tabular-nums', cell: u => (u.lastSignInAt ? time(u.lastSignInAt) : <span className="text-quiet">{t('never')}</span>) },
            { head: t('status'), cell: u => (u.status === 'active' ? t('active') : <Badge>{t(u.status)}</Badge>) },
            { head: '', className: 'lg:text-right', cell: u => <Button variant="outline" aria-label={t('editUser', { name: u.displayName })} disabled={!roles.data} onClick={() => setEditing(u)}>{t('edit')}</Button> },
          ]} />
          <Pager page={list.data?.page ?? 1} pageSize={list.data?.pageSize ?? 10} total={list.data?.total ?? 0} onPage={page => setQ(x => ({ ...x, page }))} /></>}</Loadable>
      </Page>
      {editing !== undefined && roles.data && <UserForm user={editing} roles={roles.data} onClose={() => setEditing(undefined)} onSaved={u => { toast(t(editing ? 'userSaved' : 'userAdded', { name: u.displayName })); setEditing(undefined); list.reload(); refresh() }} />}
    </>
  )
}
