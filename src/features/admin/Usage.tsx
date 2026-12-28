import { useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { Link } from 'react-router'
import { api, type Tally, type Usage } from '../../api'
import { serviceById, type ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { dayOf } from '../../lib/dates'
import { Page, PageHead } from '../../Shell'
import { Badge, Button, DataTable, Empty, Loadable, saveCsv, SelectField, Sign, useLoad } from '../../ui'
import { StatusMark, useStatus, useStatusText } from '../status'

/** Whole weeks, so every bar in the longer ones covers seven days. */
const periods: [number, Key][] = [[7, 'days7'], [28, 'weeks4'], [91, 'weeks13'], [364, 'weeks52']]
const EVERYONE = '*'
interface Bar { from: string; to: string; n: number }
const bars = (days: Usage['days']): Bar[] => (days.length <= 28 ? days.map(d => ({ from: d.day, to: d.day, n: d.n })) : Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7)).map(w => ({ from: w[0].day, to: w.at(-1)!.day, n: w.reduce((a, d) => a + d.n, 0) })))
/** The next round number, for the top of the scale. */
const roundUp = (n: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, n))); return [1, 2, 4, 6, 10].map(k => k * p).find(x => x >= n && x % 2 === 0) ?? 2 }

/** How many checks there were in each day or week. */
function Columns({ data, title }: { data: Bar[]; title: string }) {
  const { t, num, short } = useI18n(), [over, setOver] = useState<number | null>(null), top = roundUp(Math.max(...data.map(b => b.n))), step = Math.ceil(data.length / 7), when = (b: Bar) => (b.from === b.to ? short(b.from) : t('dayRange', { from: short(b.from), to: short(b.to) })), at = over === null ? null : data[over]
  return (
    <section aria-label={title} className="card p-[clamp(1.25rem,1.7vw,2.2rem)]">
      <h2 className="say text-2xl leading-tight">{title}</h2>
      <div className="mt-8 pr-2 pl-12" onPointerLeave={() => setOver(null)}>
        <div aria-hidden="true" className="relative h-[clamp(9rem,22vh,16rem)]" onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); setOver(Math.max(0, Math.min(data.length - 1, Math.floor(((e.clientX - r.left) / r.width) * data.length)))) }}>
          {[1, 0.5, 0].map(y => <div key={y} className={`absolute inset-x-0 border-t ${y ? 'border-line' : 'border-quiet'}`} style={{ bottom: `${y * 100}%` }}><span className="absolute right-full -translate-y-1/2 pr-3 text-sm text-quiet tabular-nums">{num(y * top)}</span></div>)}
          <div className="absolute inset-0 flex">{data.map((b, i) => <div key={b.from} className={`flex min-w-0 flex-1 flex-col items-center justify-end px-px ${over === i ? 'bg-strong/8' : ''}`}><i className="up block w-full max-w-9 rounded-t bg-strong" style={{ height: `${(b.n / top) * 100}%`, animationDelay: `${i * 12}ms` }} /></div>)}</div>
          {at && <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-2xl bg-paper px-4 py-2.5 text-sm whitespace-nowrap shadow-[0_.6rem_2rem_-.6rem_#0008,0_0_0_1px_var(--line)]" style={{ left: `${((over! + 0.5) / data.length) * 100}%`, transform: `translateX(-${Math.round(((over! + 0.5) / data.length) * 100)}%)` }}><b className="block text-lg tabular-nums">{t('checksCount', { n: num(at.n) })}</b>{when(at)}</div>}
        </div>
        <div aria-hidden="true" className="flex h-7 text-sm text-quiet">{data.map((b, i) => <span key={b.from} className="relative min-w-0 flex-1">{(data.length - 1 - i) % step === 0 && <span className="absolute top-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap">{short(b.from)}</span>}</span>)}</div>
      </div>
      <details className="mt-3"><summary className="min-h-11 content-center textlink">{t('seeNumbers')}</summary><div className="max-h-80 overflow-y-auto" tabIndex={0} role="region" aria-label={t('seeNumbers')}><table className="w-full max-w-md text-left tabular-nums"><thead><tr><th scope="col" className="py-2 text-sm">{t(data[0].from === data[0].to ? 'day' : 'week')}</th><th scope="col" className="py-2 text-right text-sm">{t('us_n')}</th></tr></thead><tbody>{data.map(b => <tr key={b.from} className="border-t border-line"><td className="py-1.5">{when(b)}</td><td className="text-right">{num(b.n)}</td></tr>)}</tbody></table></div></details>
    </section>
  )
}

/** Which services have a problem at this moment, whatever the period. */
function RightNow() {
  const { t, tx } = useI18n(), found = Object.entries(useStatus()) as [ServiceId, NonNullable<ReturnType<typeof useStatus>[ServiceId]>][], text = useStatusText()
  if (!found.length) return <p role="status" className="mb-7 flex items-center gap-2.5 text-lg"><Sign tone="good" />{t('us_fine')}</p>
  return <ul role="status" className={`mb-7 grid gap-3 rounded-3xl p-6 ${found.some(([, s]) => s.state === 'down') ? 'bg-alarm' : 'bg-tint'}`}>{found.map(([id, s]) => <li key={id} className="flex items-center gap-4"><Sign tone={s.state === 'down' ? 'bad' : 'info'} className="size-8" /><p><Link to={`/s/${id}`} className="font-semibold underline underline-offset-4">{tx(serviceById(id)!.name)}</Link>: {t(s.state === 'down' ? 'isDown' : 'isSlow').toLowerCase()}. {text(s)}</p></li>)}</ul>
}

const blank = { days: 28, service: '', department: EVERYONE }
export function UsagePage() {
  const { t, tx, num, date } = useI18n(), [q, setQ] = useState(blank), set = (p: Partial<typeof q>) => setQ(x => ({ ...x, ...p }))
  const list = useLoad(() => api.usage({ days: q.days, service: (q.service || undefined) as ServiceId | undefined, department: q.department === EVERYONE ? undefined : q.department }), [q]), u = list.data
  const percent = (a: number, b: number) => { const p = b ? (a / b) * 100 : 0; return `${num(p, p > 0 && p < 10 ? 1 : 0)}%` }, where = (d: string) => d || t('noDepartment'), name = (id: ServiceId) => tx(serviceById(id)!.name)
  // Both filters go for everything on the page, so what was picked keeps its place in the choices even when it has nothing to show.
  const services = u?.services.filter(s => !q.service || s.serviceId === q.service) ?? [], departments = u?.departments.filter(d => q.department === EVERYONE || d.department === q.department) ?? []
  const choices = <T extends string>(all: T[], picked: string, none: string) => (picked === none || all.includes(picked as T) ? all : [...all, picked as T])
  // Before the log began there is nothing to compare with.
  const comparable = u?.recordsSince && dayOf(u.recordsSince) <= new Date(Date.parse(u.first) - q.days * 86_400_000).toISOString().slice(0, 10) && u.before > 0, change = comparable ? u.n / u.before - 1 : 0
  const versus = !u || !comparable ? '' : Math.round(change * 100) === 0 ? t('us_same') : t(change > 0 ? 'us_more' : 'us_less', { p: `${num(Math.abs(change) * 100)}%` })
  const stat = (label: Key, n: number, note: string) => <div className="border-t-[1.5px] border-strong pt-4"><dt className="font-semibold">{t(label)}</dt><dd><span className="num mid block tabular-nums">{num(n)}</span><span className="block text-quiet">{note}</span></dd></div>
  const amount = (n: number, most: number) => <span className="flex items-center gap-3"><span aria-hidden="true" className="w-[clamp(6rem,12vw,18rem)] shrink-0 max-lg:hidden"><i className="wipe block h-2.5 min-w-0.5 rounded-r bg-strong" style={{ width: `${(n / most) * 100}%` }} /></span><b className="tabular-nums">{num(n)}</b></span>
  const failures = (x: Tally): ReactNode => { const text = x.failed ? `${num(x.failed)} (${percent(x.failed, x.n)})` : '0'; return x.failed >= 3 && x.failed / x.n >= 0.05 ? <Badge tone="bad">{text}</Badge> : text }
  const took = (s: number | null) => (s === null ? '–' : s < 1 ? t('underSecond') : t('secondsShort', { n: num(s) })), few = 'tabular-nums'
  const csv = () => { const cells = (x: Tally) => [x.n, x.people, x.failed, x.rejected]; saveCsv('bishop-usage.csv', [[t('service'), t('department'), t('us_n'), t('us_people'), t('us_failed'), t('us_rejected'), t('us_seconds')], ...services.map(s => [name(s.serviceId), q.department === EVERYONE ? t('all') : where(q.department), ...cells(s), s.seconds ?? '']), ...departments.map(d => [q.service ? name(q.service as ServiceId) : t('all'), where(d.department), ...cells(d), ''])]) }
  return (
    <>
      <PageHead title={t('usage')} lead={t('usageLead')} tabs={[['/activity', 'activity'], ['/activity/usage', 'usage']]} action={<Button big data-ask="export" disabled={!u?.n} onClick={csv}><Download size={20} aria-hidden="true" />{t('exportCsv')}</Button>} />
      <Page>
        <RightNow />
        <div data-ask="usage-filters" className="mb-9 grid gap-3 sm:grid-cols-3">
          <SelectField label={t('period')} value={q.days} onChange={e => set({ days: +e.target.value })} options={periods.map(([n, k]) => [String(n), t(k)] as [string, string])} />
          <SelectField label={t('service')} value={q.service} onChange={e => set({ service: e.target.value })} options={[['', t('all')], ...choices(u?.services.map(s => s.serviceId) ?? [], q.service, '').map(id => [id, name(id)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]))]} />
          <SelectField label={t('department')} value={q.department} onChange={e => set({ department: e.target.value })} options={[[EVERYONE, t('all')], ...choices(u?.departments.map(d => d.department) ?? [], q.department, EVERYONE).map(d => [d, where(d)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]))]} />
        </div>
        <Loadable state={list}>{u && (!u.n ? <Empty title={t('us_none')} action={(q.service || q.department !== EVERYONE) && <Button onClick={() => set({ service: '', department: EVERYONE })}>{t('clearFilters')}</Button>}>{u.recordsSince && t('logSince', { date: date(dayOf(u.recordsSince)) })}</Empty> : <div aria-busy={list.busy} className={`transition-opacity ${list.busy ? 'opacity-50' : ''}`}>
          <dl data-ask="usage-figures" className="mb-10 grid grid-cols-2 gap-x-[clamp(1.5rem,3vw,4rem)] gap-y-7 lg:grid-cols-4">{stat('us_n', u.n, versus || (u.recordsSince && dayOf(u.recordsSince) > u.first ? t('us_since', { date: date(dayOf(u.recordsSince)) }) : t('dayRange', { from: date(u.first), to: date(u.last) })))}{stat('us_people', u.people, t('us_people_body'))}{stat('us_failed', u.failed, u.failed ? t('us_share', { p: percent(u.failed, u.n) }) : t('us_failed_body'))}{stat('us_rejected', u.rejected, t('us_rejected_body'))}</dl>
          <Columns data={bars(u.days)} title={t(u.days.length <= 28 ? 'us_perDay' : 'us_perWeek')} />
          <h2 className="mt-14 mb-3 say text-2xl">{t('us_byService')}</h2>
          <DataTable label={t('us_byService')} rows={services} rowKey={s => s.serviceId} columns={[
            { head: t('service'), cell: s => <><b className="font-semibold">{name(s.serviceId)}</b><StatusMark id={s.serviceId} className="mt-0.5!" /></> }, { head: t('us_n'), cell: s => amount(s.n, services[0].n) }, { head: t('us_people'), className: few, cell: s => num(s.people) },
            { head: t('us_failed'), className: few, cell: failures }, { head: t('us_rejected'), className: few, cell: s => num(s.rejected) }, { head: t('us_seconds'), className: few, cell: s => took(s.seconds) }]} />
          <h2 className="mt-14 mb-3 say text-2xl">{t('us_byDepartment')}</h2>
          <DataTable label={t('us_byDepartment')} rows={departments} rowKey={d => d.department} columns={[
            { head: t('department'), className: 'lg:max-w-sm', cell: d => <b className={d.department ? 'font-semibold' : 'font-normal text-quiet'}>{where(d.department)}</b> }, { head: t('us_n'), cell: d => amount(d.n, departments[0].n) }, { head: t('us_people'), className: few, cell: d => num(d.people) },
            { head: t('us_failed'), className: few, cell: failures }, { head: t('us_rejected'), className: few, cell: d => num(d.rejected) }]} />
          <p className="mt-6 max-w-[75ch] text-quiet">{t('us_note')}</p>
        </div>)}</Loadable>
      </Page>
    </>
  )
}
