import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { config } from '../../config'
import { serviceById, type Service, type ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useMe } from '../../session'
import { useTitle } from '../../Shell'
import { buttonClass, Notice, Segmented } from '../../ui'
import { LockedService } from '../catalog/RequestAccess'
import { AskPage } from './Ask'
import { BatchPanel } from './Batch'
import { ConvertPage } from './Convert'
import { CropPage } from './Crop'
import { LivenessPage } from './Liveness'
import { ModelsPage } from './Models'
import { PairsPanel } from './Pairs'
import { PeoplePanel } from './People'
import { Workbench } from './Workbench'

export function NotFound() {
  const { t } = useI18n(); useTitle(t('notFound'))
  return <div className="mx-auto w-full max-w-[56rem] px-(--gutter) py-[clamp(3rem,9vh,7rem)]"><Notice tone="bg-tint" title={t('notFound')} action={<Link to="/" className={buttonClass()}>{t('backHome')}</Link>}>{t('notFoundBody')}</Notice></div>
}
export function Forbidden() {
  const { t } = useI18n(); useTitle(t('e_forbidden'))
  return <div className="mx-auto w-full max-w-[56rem] px-(--gutter) py-[clamp(3rem,9vh,7rem)]"><Notice tone="bg-tint" title={t('e_forbidden')} action={<Link to="/" className={buttonClass()}>{t('backHome')}</Link>}>{t('e_forbidden_body')}</Notice></div>
}

type Mode = 'one' | 'many' | 'pairs' | 'people'
/** Services with more than one way of working, and what each way is called. */
const modes: Partial<Record<ServiceId, [Mode, Key][]>> = {
  'face-matching': [['one', 'twoPhotos'], ['pairs', 'everyPair']], 'face-search-inhouse': [['one', 'runSearch'], ['people', 'people']],
  'face-detection': [['one', 'onePhoto'], ['many', 'manyPhotos']], 'spoof-detection': [['one', 'onePhoto'], ['many', 'manyPhotos']], 'deepfake-detection': [['one', 'onePhoto'], ['many', 'manyPhotos']],
  'signature-biometrics': [['one', 'single'], ['many', 'batch']],
}
function ModePage({ service, list }: { service: Service; list: [Mode, Key][] }) {
  const { t } = useI18n(), [mode, setMode] = useState<Mode>('one')
  const top = <Segmented moving label={t('mode')} value={mode} onChange={setMode} options={list.map(([m, k]) => [m, t(k)])} />
  if (mode === 'many') return <BatchPanel service={service} top={top} />
  if (mode === 'pairs') return <PairsPanel service={service} top={top} />
  if (mode === 'people') return <PeoplePanel service={service} top={top} />
  return <Workbench service={service} top={top} />
}

export function ServicePage() {
  const { t, tx } = useI18n(), { id = '' } = useParams(), me = useMe(), service = serviceById(id)
  if (!service?.connected) return <NotFound />
  if (!me.available.includes(service.id)) return <div className="mx-auto w-full max-w-[56rem] px-(--gutter) py-[clamp(3rem,9vh,7rem)]"><Notice tone="bg-tint" title={t('switchedOff', { service: tx(service.name) })} action={<Link to="/" className={buttonClass()}>{t('backHome')}</Link>}>{t('e_serviceOff_body')}</Notice></div>
  if (!me.services.includes(service.id)) return config.features.accessRequests ? <LockedService service={service} /> : <Forbidden />
  // The key gives each service a clean start when moving between them.
  if (id === 'image-cropper') return <CropPage key={id} service={service} />
  if (id === 'encoding-converter') return <ConvertPage key={id} service={service} />
  if (id === 'face-liveness') return <LivenessPage key={id} service={service} />
  if (id === 'decision-model') return <AskPage key={id} service={service} />
  if (id === 'model-registry') return <ModelsPage key={id} service={service} />
  const list = modes[service.id]
  return list ? <ModePage key={id} service={service} list={list} /> : <Workbench key={id} service={service} />
}
