import { useState } from 'react'
import { Download } from 'lucide-react'
import { api, type ActivityRecord, type Outcome, type Stage } from '../../api'
import { categories, serviceById } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { Page, PageHead } from '../../Shell'
import { Badge, Button, DataTable, Loadable, Notice, Pager, saveCsv, SelectField, TextField, useLoad, useToast, type Tone } from '../../ui'

/** Only something that didn't work gets a sign. Blue is for the answer "yes", not for "done". */
const tone: Partial<Record<Outcome, Tone>> = { partial: 'info', rejected: 'info', failed: 'bad' }
const blank = { search: '', area: '', outcome: '', from: '', to: '', page: 1 }
export function ActivityPage() {
  const { t, tx, time } = useI18n(), toast = useToast(), [q, setQ] = useState(blank), bad = !!q.from && !!q.to && q.from > q.to
  const list = useLoad(() => api.listActivity(bad ? { ...q, from: '', to: '' } : q), [q]), filter = (p: Partial<typeof q>) => setQ(x => ({ ...x, page: 1, ...p }))
  const action = (l: ActivityRecord) => {
    const service = l.serviceId ? tx(serviceById(l.serviceId)!.name) : ''
    if (l.action === 'run') return service
    if (l.action === 'batch' || l.action === 'pairs') return `${service} (${t(`act_${l.action}`, { n: l.subject ?? '' })})`
    if (l.action === 'signIn' && l.outcome !== 'success') return t('act_signInFailed')
    if (l.action === 'faceSignIn' && l.outcome !== 'success') return t('act_faceSignInFailed')
    if (l.area === 'models') return `${t(`act_${l.action}`)}: ${(l.subject ?? '').replace(/: (new|testing|live|retired|requested)$/, (_, stage: Stage | 'requested') => `: ${t(`stage_${stage}`)}`)}`
    return [t(`act_${l.action}`), service, l.subject].filter(Boolean).join(': ')
  }
  const why = (l: ActivityRecord) => (l.code === 'ok' || l.code === 'partial' ? '' : t(`e_${l.code}` as Key))
  const save = async () => {
    const items: ActivityRecord[] = []
    try { for (let page = 1; ; page++) { const p = await api.listActivity({ ...q, page, pageSize: 500 }); items.push(...p.items); if (items.length >= p.total || !p.items.length) break } } catch { toast(t('csvFailed')); return }
    saveCsv('bishop-activity.csv', [[t('when'), t('person'), t('username'), t('roles'), t('action'), t('outcome'), t('why')], ...items.map(l => [time(l.at).replace(/\u00a0/g, ' '), l.displayName ?? '', l.username, l.roles.join('; '), action(l), t(`o_${l.outcome}`), why(l)])])
  }
  return (
    <>
      <PageHead title={t('activity')} lead={t('activityLead')} tabs={[['/activity', 'activity'], ['/activity/usage', 'usage']]} action={<Button variant="primary" big disabled={!list.data?.total || bad} onClick={save}><Download size={20} aria-hidden="true" />{t('exportCsv')}</Button>} />
      <Page>
        <div className="mb-5 grid items-start grid-cols-2 gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <div className="max-lg:col-span-2"><TextField type="search" label={t('findUser')} value={q.search} onChange={e => filter({ search: e.target.value })} /></div>
          <SelectField label={t('area')} value={q.area} onChange={e => filter({ area: e.target.value })} options={[['', t('all')], ...categories.map(c => [c.id, tx(c.name)] as [string, string]), ['account', t('area_account')], ['admin', t('area_admin')]]} />
          <SelectField label={t('outcome')} value={q.outcome} onChange={e => filter({ outcome: e.target.value })} options={[['', t('all')], ...(['success', 'partial', 'rejected', 'failed'] as const).map(o => [o, t(`o_${o}`)] as [string, string])]} />
          <TextField type="date" label={t('from')} value={q.from} onChange={e => filter({ from: e.target.value })} error={bad ? t('badRange') : ''} /><TextField type="date" label={t('to')} value={q.to} onChange={e => filter({ to: e.target.value })} />
        </div>
        <Loadable state={list}>{list.data?.total === 0 ? <Notice title={t('noActivity')} action={<Button onClick={() => setQ(blank)}>{t('clearFilters')}</Button>} /> : <>
          <DataTable label={t('activity')} busy={list.busy} rows={list.data?.items ?? []} rowKey={l => l.id} columns={[
            { head: t('action'), cell: l => <b className="[overflow-wrap:anywhere]">{action(l)}</b> }, { head: t('person'), cell: l => <>{l.displayName ?? t('unknownPerson')}<span className="block text-sm text-quiet"><span className="typed">{l.username}</span>{l.roles.length > 0 && `, ${l.roles.join(', ')}`}</span></> },
            { head: t('when'), className: 'tabular-nums', cell: l => time(l.at) }, { head: t('outcome'), className: 'lg:max-w-xs', cell: l => <>{tone[l.outcome] ? <Badge tone={tone[l.outcome]}>{t(`o_${l.outcome}`)}</Badge> : t(`o_${l.outcome}`)}{why(l) && <span className="mt-1 block text-sm">{why(l)}</span>}</> },
          ]} />
          <Pager page={list.data?.page ?? 1} pageSize={list.data?.pageSize ?? 12} total={list.data?.total ?? 0} onPage={page => setQ(x => ({ ...x, page }))} /></>}</Loadable>
      </Page>
    </>
  )
}
