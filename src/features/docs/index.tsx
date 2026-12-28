import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { Link, NavLink, useNavigate, useParams } from 'react-router'
import { api, type DocPage } from '../../api'
import { categories, services, type Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { useMe } from '../../session'
import { Page, PageHead, useTitle } from '../../Shell'
import { Ask, Button, buttonClass, Loadable, Notice, SelectField, useLoad, useToast } from '../../ui'
import { Editor } from './Editor'
import { Guide } from './Guide'
import { inOrder, PageText, readIn } from './pages'

/** The guides that come with Bishop, and the pages super administrators add: general ones at the top, the others under their service. */
export function DocsPage() {
  const { t, tx, time, lang } = useI18n(), me = useMe(), go = useNavigate(), toast = useToast(), { id } = useParams(), writes = me.permissions.includes('manage-users')
  const docs = useLoad(() => api.listDocs(), []), [since, setSince] = useState<Record<string, DocPage | null>>({}) // What this person has changed since the list was loaded.
  const pages = useMemo(() => inOrder([...(docs.data ?? []).filter(p => !(p.id in since)), ...Object.values(since).filter(p => p !== null)], lang), [docs.data, since, lang])
  const [editing, setEditing] = useState<DocPage | null | undefined>(), [asking, setAsking] = useState<DocPage | null>(null), [busy, setBusy] = useState(false)
  const list = services.filter(x => me.available.includes(x.id)), general = pages.filter(p => !p.serviceId), under = (s: Service) => pages.filter(p => p.serviceId === s.id), name = (p: DocPage) => p.title[readIn(p.title, lang)]
  // Without a choice, the first one in the list. That's only known once the added pages are there.
  const s = list.find(x => x.id === id) ?? (!id && (docs.error || (docs.data && !general.length)) ? list[0] : undefined), page = s ? undefined : id ? pages.find(p => p.id === id) : general[0]
  const topic = page?.serviceId ? list.find(x => x.id === page.serviceId) : undefined
  useTitle(s || page ? `${s ? tx(s.name) : name(page!)}, ${t('docs')}` : t('docs'))
  const remove = async (p: DocPage) => {
    setBusy(true)
    try { await api.deleteDoc(p.id); setSince(x => ({ ...x, [p.id]: null })); go(p.serviceId ? `/docs/${p.serviceId}` : '/docs'); toast(t('docDeleted', { title: name(p) })) } catch { toast(t('saveFailed')) }
    setBusy(false); setAsking(null)
  }
  const at = s?.id ?? page?.id, langOf = (p: DocPage) => (p.title[lang] ? undefined : readIn(p.title, lang))
  const item = (to: string, text: string, inset = false, l?: string) => <NavLink key={to} to={`/docs/${to}`} lang={l} className={`-mx-4 flex min-h-11 items-center rounded-2xl py-1.5 pr-4 wrap-anywhere ${inset ? 'pl-9' : 'pl-4 font-semibold'} ${to === at ? 'bg-strong text-ground' : 'hover:bg-tint'}`}>{text}</NavLink>
  return (
    <>
      <PageHead title={t('docs')} lead={t('docsLead')} action={writes && <Button variant="primary" big onClick={() => setEditing(null)}><Plus size={20} aria-hidden="true" />{t('addDoc')}</Button>} />
      <Page><div className="grid gap-8 lg:grid-cols-[minmax(17rem,1fr)_minmax(0,3fr)] lg:gap-[clamp(3rem,6vw,8rem)]">
        <div className="lg:hidden"><SelectField label={t('docsPick')} value={at ?? ''} onChange={e => go(`/docs/${e.target.value}`)} options={[...general.map(p => [p.id, name(p)] as [string, string]), ...list.flatMap(x => [[x.id, tx(x.name)], ...under(x).map(p => [p.id, `${tx(x.name)}: ${name(p)}`])] as [string, string][])]} /></div>
        <nav aria-label={t('docsPick')} className="hidden min-w-0 lg:block">
          {general.length > 0 && <div className="mb-5"><h2 className="mb-1 font-semibold text-quiet">{t('general')}</h2>{general.map(p => item(p.id, name(p), false, langOf(p)))}</div>}
          {categories.filter(c => list.some(x => x.category === c.id)).map(c => <div key={c.id} className="mb-5"><h2 className="mb-1 font-semibold text-quiet">{tx(c.name)}</h2>{list.filter(x => x.category === c.id).flatMap(x => [item(x.id, tx(x.name)), ...under(x).map(p => item(p.id, name(p), true, langOf(p)))])}</div>)}</nav>
        <div className="max-w-[52rem] min-w-0">
          {docs.error && s ? <div className="mb-10"><Loadable state={docs}>{null}</Loadable></div> : null}
          {s && <article><h2 className="say mid">{tx(s.name)}</h2><p className="mt-3 text-xl">{tx(s.description)}.</p>
            <Guide service={s} />
            {under(s).length > 0 && <section className="mt-9"><h3 className="say text-2xl">{t('moreAbout', { service: tx(s.name) })}</h3><ul className="mt-3 grid gap-1 text-lg">{under(s).map(p => <li key={p.id}><Link to={`/docs/${p.id}`} lang={langOf(p)} className="textlink inline-block py-1 wrap-anywhere">{name(p)}</Link></li>)}</ul></section>}
            {me.services.includes(s.id) && <Link to={`/s/${s.id}`} className={`mt-8 ${buttonClass('primary', true)}`}>{t('openService', { service: tx(s.name) })}</Link>}
          </article>}
          {page && <article>
            {topic && <Link to={`/docs/${topic.id}`} className="textlink mb-2 inline-block py-1">{t('docAbout', { service: tx(topic.name) })}</Link>}
            <h2 lang={langOf(page)} className="say mid wrap-anywhere">{name(page)}</h2>
            <div className="mt-3 mb-7 flex min-h-11 flex-wrap items-center justify-between gap-x-8 gap-y-3"><p className="text-quiet">{t(page.updatedBy ? 'docStampBy' : 'docStamp', { time: time(page.updatedAt), name: page.updatedBy ?? '' })}</p>
              {writes && <div className="flex flex-wrap items-center gap-4"><Button variant="outline" onClick={() => setEditing(page)}><Pencil size={17} aria-hidden="true" />{t('editDoc')}</Button><Button variant="quiet" className="text-danger" onClick={() => setAsking(page)}>{t('deleteDoc')}</Button></div>}</div>
            <PageText page={page} level={3} />
          </article>}
          {!s && !page && <Loadable state={docs}><Notice title={t('docGone')}>{t('docGone_body')}</Notice></Loadable>}
        </div>
      </div></Page>
      {editing !== undefined && <Editor page={editing} about={id && s ? s.id : null} onClose={() => setEditing(undefined)} onSaved={p => { setSince(x => ({ ...x, [p.id]: p })); setEditing(undefined); go(`/docs/${p.id}`); toast(t(editing ? 'docSaved' : 'docPublished', { title: name(p) })) }} />}
      {asking && <Ask title={t('deleteDocAsk', { title: name(asking) })} yes={t('deleteDoc')} busy={busy} onYes={() => remove(asking)} onClose={() => setAsking(null)}>{t('deleteDocAsk_body')}</Ask>}
    </>
  )
}
