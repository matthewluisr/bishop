import { api, type DocPage } from '../../api'
import type { Lang, Service, Text } from '../../data/services'
import { useI18n } from '../../i18n'
import { Loadable, useLoad } from '../../ui'
import { Written } from './Written'

/** The language to show a page in: the reader's own, or the only one it was written in. */
export const readIn = (title: Text, lang: Lang): Lang => (title[lang] ? lang : lang === 'en' ? 'id' : 'en')
export const inOrder = (pages: DocPage[], lang: Lang) => [...pages].sort((a, b) => a.title[readIn(a.title, lang)].localeCompare(b.title[readIn(b.title, lang)], lang, { numeric: true }))

export function PageText({ page, level }: { page: DocPage; level: 3 | 4 }) {
  const { t, lang } = useI18n(), shown = readIn(page.title, lang)
  return <>{shown !== lang && <p className="mb-4 text-quiet">{t(`docOnly_${shown}`)}</p>}<div lang={shown === lang ? undefined : shown}><Written text={page.body[shown]} level={level} /></div></>
}

/** What people here wrote about a service, for beside a photo or a result. */
export function Added({ service }: { service: Service }) {
  const { t, tx, lang } = useI18n(), docs = useLoad(() => api.listDocs(), []), mine = inOrder((docs.data ?? []).filter(p => p.serviceId === service.id), lang)
  return <Loadable state={docs}>{mine.length > 0 && <section className="mt-9"><h3 className="say text-2xl">{t('moreAbout', { service: tx(service.name) })}</h3>
    <div className="mt-3 grid gap-3">{mine.map(p => { const shown = readIn(p.title, lang); return <details key={p.id} className="card px-5 py-3"><summary lang={shown === lang ? undefined : shown} className="min-h-9 pt-1 text-lg font-semibold wrap-anywhere">{p.title[shown]}</summary><div className="pt-3 pb-3"><PageText page={p} level={4} /></div></details> })}</div></section>}</Loadable>
}
