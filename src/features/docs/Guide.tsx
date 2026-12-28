import { config } from '../../config'
import { guides } from '../../data/guides'
import type { Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { Purpose } from '../service/Purpose'

/** Everything written about one service. Next to a result, `reading` puts how to read it first. */
export function Guide({ service: s, reading }: { service: Service; reading?: boolean }) {
  const { t, tx } = useI18n(), { image, audio, media, model } = config.limits, head = 'say mt-9 text-2xl first:mt-0'
  const how = <><h3 className={head}>{t('reading')}</h3><p className="mt-2 max-w-[68ch] text-lg leading-relaxed">{tx(guides[s.id])}</p></>
  return <>
    {reading && how}
    <Purpose id={s.id} docs />
    {!reading && how}
    <h3 className={head}>{t('accepts')}</h3><ul className={`mt-3 grid gap-3 ${reading ? '' : 'sm:grid-cols-2'}`}>{s.accepts.map(k => { const l = k === 'audio' ? audio : k === 'media' ? media : image; return <li key={k} className="card p-5"><b className="text-lg">{t(`k_${k}`)}</b><p>{k === 'text' ? 'Base64' : k === 'model' ? t('modelTypes', { gb: model.maxGb }) : t('fileHint', { types: l.label, mb: l.maxMb })}</p></li> })}</ul>
    <div className="card mt-9 p-7"><h3 className="say text-2xl">{t('beforeActing')}</h3><p className="mt-2 text-lg leading-relaxed">{t('beforeActingBody')}</p></div>
  </>
}
