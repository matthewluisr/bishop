import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, type Grant, type User } from '../../api'
import { serviceById } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { dayOf } from '../../lib/dates'
import { useSession } from '../../session'
import { Page, PageHead } from '../../Shell'
import { Button, DataTable, Dialog, Empty, Loadable, Pager, saveCsv, SelectField, TextField, useLoad, useToast } from '../../ui'
import { UserForm } from './Users'

const DAY = 86_400_000, SIZE = 25, spans = ['30', '90', '180', 'never', 'all'] as const
const keyOf = (g: Grant) => `${g.userId} ${g.roleId ?? g.serviceId}`
/** Managing Bishop itself leaves no mark on a service, so a role that allows it can't be judged by use. */
const removable = (g: Grant) => g.permissions.length === 0
const blank = { search: '', department: '', span: '90' as (typeof spans)[number], page: 1 }

export function ReviewPage() {
  const { t, tx, num, date } = useI18n(), toast = useToast(), { refresh } = useSession(), [q, setQ] = useState(blank), [picked, setPicked] = useState<string[]>([]), [asking, setAsking] = useState<Grant[]>([]), [busy, setBusy] = useState(false), [editing, setEditing] = useState<User | null>(null)
  const list = useLoad(() => api.reviewAccess(), []), roles = useLoad(() => api.listRoles(), []), all = list.data?.items ?? [], began = list.data?.recordsSince ?? null
  const filter = (p: Partial<typeof q>) => { setQ(x => ({ ...x, page: 1, ...p })); setPicked([]) }
  /** Days without use that Bishop can vouch for: not before the person had it, and not before the log began. */
  const idle = (g: Grant) => (Date.now() - Math.max(...[g.lastUsed, g.since, began ?? new Date().toISOString()].map(x => (x ? Date.parse(x) : 0)))) / DAY
  const s = q.search.trim().toLowerCase(), fits = (g: Grant) => `${g.displayName} ${g.username}`.toLowerCase().includes(s) && (!q.department || g.department === q.department), unused = (g: Grant) => (q.span === 'all' ? true : q.span === 'never' ? !g.lastUsed : idle(g) >= +q.span)
  const shown = all.filter(g => fits(g) && unused(g)), pages = Math.max(1, Math.ceil(shown.length / SIZE)), page = Math.min(q.page, pages), free = shown.filter(removable), chosen = shown.filter(g => picked.includes(keyOf(g)))
  const what = (g: Grant) => g.roleName ?? tx(serviceById(g.serviceId!)!.name), ago = (iso: string) => { const n = Math.floor((Date.now() - Date.parse(iso)) / DAY); return n < 1 ? t('withinDay') : t('daysAgo', { n: num(n) }) }
  const toggle = (g: Grant) => setPicked(p => (p.includes(keyOf(g)) ? p.filter(k => k !== keyOf(g)) : [...p, keyOf(g)]))
  // A log that is younger than the time asked about can't say that something went unused for that long.
  const tooSoon = !!began && +q.span > 0 && Date.now() - Date.parse(began) < +q.span * DAY
  const remove = async () => {
    setBusy(true)
    try { const n = await api.removeAccess(asking); toast(t('rv_removed', { n: num(n) })); setAsking([]); setPicked([]); refresh() } catch { toast(t('rv_failed')) }
    setBusy(false); list.reload()
  }
  const edit = async (g: Grant) => { const u = await api.listUsers({ search: g.username }).then(p => p.items.find(x => x.id === g.userId), () => undefined); if (u) setEditing(u); else toast(t('loadFailed')) }
  const csv = () => saveCsv('bishop-access.csv', [[t('person'), t('username'), t('department'), t('access'), t('rv_kind'), t('service'), t('rv_since'), t('lastDay'), t('rv_lastUsed')], ...shown.flatMap(g => g.services.map(x => [g.displayName, g.username, g.department ?? '', what(g), t(g.roleId ? 'role' : 'rv_extra'), tx(serviceById(x.serviceId)!.name), dayOf(g.since), g.expiresOn ?? '', x.lastUsed ? dayOf(x.lastUsed) : t('rv_never')]))])
  return (
    <>
      <PageHead title={t('review')} lead={t('reviewLead')} tabs={[['/users', 'users'], ['/users/review', 'review']]} action={<Button big data-ask="export" disabled={!shown.length} onClick={csv}><Download size={20} aria-hidden="true" />{t('exportCsv')}</Button>} />
      <Page>
        <div className="mb-5 grid items-end gap-3 lg:grid-cols-[2fr_1fr_1fr]">
          <TextField type="search" label={t('findUser')} value={q.search} onChange={e => filter({ search: e.target.value })} />
          <SelectField label={t('department')} value={q.department} onChange={e => filter({ department: e.target.value })} options={[['', t('all')], ...[...new Set(all.flatMap(g => g.department ?? []))].sort().map(d => [d, d] as [string, string])]} />
          <SelectField data-ask="show-access" label={t('rv_show')} value={q.span} onChange={e => filter({ span: e.target.value as typeof q.span })} options={spans.map(x => [x, t(`rv_${x}` as Key)] as [string, string])} />
        </div>
        {tooSoon && <p className="mb-5 rounded-2xl bg-tint px-5 py-3.5">{t('rv_short', { date: date(dayOf(began)), n: q.span })}</p>}
        <Loadable state={list}>{!shown.length ? <Empty title={t('rv_none')} action={(s || q.department || q.span !== 'all') && <Button onClick={() => filter({ ...blank, span: 'all' })}>{t('rv_seeAll')}</Button>}>{!tooSoon && !s && !q.department && t('rv_none_body')}</Empty> : <>
          {free.length > 1 && <Button variant="quiet" className="mb-1" onClick={() => setPicked(chosen.length === free.length ? [] : free.map(keyOf))}>{chosen.length === free.length ? t('rv_clear') : t('rv_selectAll', { n: num(free.length) })}</Button>}
          <DataTable ask="access-list" label={t('review')} busy={list.busy} rows={shown.slice((page - 1) * SIZE, page * SIZE)} rowKey={keyOf} columns={[
            { head: t('person'), className: 'lg:max-w-xs', cell: g => <span className="flex items-center gap-4">{removable(g) ? <input type="checkbox" className="tick" checked={picked.includes(keyOf(g))} onChange={() => toggle(g)} aria-label={t('rv_select', { what: what(g), name: g.displayName })} /> : <span className="w-5.5 shrink-0 max-lg:hidden" />}<span className="min-w-0"><span className="block leading-snug font-semibold">{g.displayName}</span><span className="block text-sm text-quiet">{g.department ?? t('noDepartment')}</span></span></span> },
            { head: t('access'), className: 'lg:max-w-sm', cell: g => <><span className="font-semibold">{what(g)}</span>{g.roleId ? g.services.length > 1 ? <details><summary className="w-fit min-h-9 content-center text-sm textlink">{t('rv_used', { used: num(g.services.filter(x => x.lastUsed).length), n: num(g.services.length) })}</summary><ul className="mt-1 mb-2 grid gap-1 text-sm">{g.services.map(x => <li key={x.serviceId} className="flex justify-between gap-6"><span>{tx(serviceById(x.serviceId)!.name)}</span><span className="text-right text-quiet">{x.lastUsed ? ago(x.lastUsed) : t('rv_never')}</span></li>)}</ul></details> : <span className="block text-sm text-quiet">{tx(serviceById(g.services[0].serviceId)!.name)}</span> : <span className="block text-sm text-quiet">{t('rv_extra')}{g.expiresOn && `, ${t('until', { date: date(g.expiresOn) }).replace(/^./, c => c.toLowerCase())}`}</span>}</> },
            { head: t('rv_since'), className: 'tabular-nums', cell: g => date(dayOf(g.since)) },
            { head: t('rv_lastUsed'), className: 'tabular-nums', cell: g => (g.lastUsed ? <>{date(dayOf(g.lastUsed))}<span className="block text-sm text-quiet">{ago(g.lastUsed)}</span></> : <span className="text-quiet">{t('rv_never')}</span>) },
            { head: '', className: 'lg:text-right', cell: g => <span className="inline-flex flex-wrap items-center gap-2 lg:justify-end">{removable(g) ? <Button variant="outline" aria-label={t('rv_removeNamed', { what: what(g), name: g.displayName })} onClick={() => setAsking([g])}>{t('remove')}</Button> : <span className="max-w-52 text-sm text-quiet">{t('rv_manages')}</span>}<Button variant="quiet" disabled={!roles.data} aria-label={t('editUser', { name: g.displayName })} onClick={() => edit(g)}>{t('edit')}</Button></span> },
          ]} />
          <Pager page={page} pageSize={SIZE} total={shown.length} onPage={n => setQ(x => ({ ...x, page: n }))} /></>}</Loadable>
        {chosen.length > 0 && <div className="rise on-ebony sticky bottom-5 z-10 mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl bg-ebony px-6 py-4 shadow-xl"><p role="status" className="text-lg font-semibold">{t('rv_selected', { n: num(chosen.length) })}</p><Button onClick={() => setAsking(chosen)}>{t('rv_remove')}</Button><Button variant="quiet" onClick={() => setPicked([])}>{t('rv_clear')}</Button></div>}
      </Page>
      {asking.length > 0 && <Dialog title={t(asking.length > 1 ? 'rv_askMany' : 'rv_ask', { n: num(asking.length) })} onClose={() => setAsking([])}>
        <ul className="max-h-[40vh] overflow-y-auto rounded-2xl bg-tint px-5 py-2" tabIndex={0} aria-label={t('rv_remove')}>{asking.map((g, i) => <li key={keyOf(g)} className={`py-2.5 leading-snug ${i ? 'border-t border-line' : ''}`}><b className="block font-semibold">{g.displayName}</b><span className="text-quiet">{what(g)}{g.roleId ? ` (${t('rv_roleWith', { n: num(g.services.length) })})` : ` (${t('rv_extra').toLowerCase()})`}</span></li>)}</ul>
        <p className="mt-5 text-lg">{t('rv_ask_body')}</p>
        <div className="mt-7 flex flex-wrap gap-3"><Button variant="danger" disabled={busy} onClick={remove}>{t('rv_remove')}</Button><Button variant="outline" onClick={() => setAsking([])}>{t('cancel')}</Button></div>
      </Dialog>}
      {editing && roles.data && <UserForm user={editing} roles={roles.data} onClose={() => setEditing(null)} onSaved={u => { toast(t('userSaved', { name: u.displayName })); setEditing(null); list.reload(); refresh() }} />}
    </>
  )
}
