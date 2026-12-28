import { Link } from 'react-router'
import { purposes } from '../../data/purposes'
import { serviceById, type ServiceId } from '../../data/services'
import { useI18n } from '../../i18n'
import { useMe } from '../../session'

/** What a service is for, when to choose it and where it stops. `wide` puts the three parts side by side. */
export function Purpose({ id, wide, docs, className = '' }: { id: ServiceId; wide?: boolean; docs?: boolean; className?: string }) {
  const { t, tx } = useI18n(), me = useMe(), { why, when, limit, see } = purposes[id], H = docs ? 'h3' : 'h2'
  const head = docs ? 'say mt-9 text-2xl' : 'text-lg font-semibold', text = `max-w-[68ch] ${docs ? 'mt-2 text-lg leading-relaxed' : 'mt-1 text-lg'}`
  return (
    <div className={`${docs ? '' : `grid gap-x-10 gap-y-5 border-t-[1.5px] border-line pt-7 ${wide ? 'lg:grid-cols-3' : ''}`} ${className}`}>
      <div><H className={head}>{t('whatFor')}</H><p className={text}>{tx(why)}</p></div>
      <div><H className={head}>{t('useWhen')}</H><ul className={`${text} grid gap-2`}>{when.map(w => <li key={w.en} className="flex gap-3"><span aria-hidden="true" className="flex h-[1lh] shrink-0 items-center"><i className="h-[2px] w-3 bg-strong" /></span>{tx(w)}</li>)}</ul></div>
      <div><H className={head}>{t('wontTell')}</H><p className={text}>{tx(limit)}{see && me.available.includes(see) && <> {t('forThat')} <Link to={`/${docs ? 'docs' : 's'}/${see}`} className="textlink">{tx(serviceById(see)!.name)}</Link>.</>}</p></div>
    </div>
  )
}
