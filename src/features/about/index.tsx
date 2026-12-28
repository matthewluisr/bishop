import { sampleAbout } from '../../api/mock/demo'
import { config } from '../../config'
import { about } from '../../data/about'
import { useI18n } from '../../i18n'
import { Page, PageHead } from '../../Shell'
import { Still, useWater } from '../../ui/Water'

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()
export function AboutPage() {
  const { t, tx } = useI18n(), { team, contact } = config.demo ? sampleAbout : about
  useWater({ scene: 'bishop', at: 'box' })
  return (
    <>
      <PageHead title={t('about', { name: config.productName })} lead={t('aboutLead')} />
      <Page>
        <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div><p className="max-w-[46ch] text-2xl leading-snug font-semibold">{t('aboutUse')}</p>
            <dl className="mt-10 grid gap-6">{([['aboutFiles', 'aboutFilesBody'], ['aboutLog', 'aboutLogBody'], ['aboutAccess', 'aboutAccessBody'], ...(config.examples ? [['aboutExamples', 'aboutExamplesBody'] as const] : [])] as const).map(([k, body]) => <div key={k} className="grid gap-x-8 border-t border-line pt-4 sm:grid-cols-[180px_1fr]"><dt className="text-lg font-semibold">{t(k)}</dt><dd className="max-w-[60ch] text-lg">{t(body)}</dd></div>)}</dl></div>
          <figure className="lg:self-start"><div className="relative aspect-2/1"><i data-water aria-hidden="true" className="absolute inset-0" /></div><figcaption className="mt-5 text-lg leading-relaxed text-pretty">{t('aboutPattern')}</figcaption></figure>
        </div>
        {team.length > 0 && <section className="mt-20"><h2 className="say mid">{t('aboutTeam')}</h2><ul className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">{team.map(p => (
          <li key={p.name} className="flex items-center gap-4"><span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-tint text-lg font-semibold">{initials(p.name)}</span><div className="min-w-0"><p className="text-lg leading-tight font-semibold break-words">{p.name}</p><p className="text-quiet">{tx(p.role)}</p></div></li>
        ))}</ul></section>}
        <div className="mt-14 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2 border-t border-line pt-5">{contact && <p className="text-lg"><b>{t('aboutHelp')}</b> {contact.includes('@') ? <a href={`mailto:${contact}`} className="textlink">{contact}</a> : contact}</p>}<p className="text-quiet">{t('versionLabel', { n: config.version })}</p></div>
      </Page>
      <Still />
    </>
  )
}
