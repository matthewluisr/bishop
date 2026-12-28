import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { config } from '../../config'
import { serviceById, type Service } from '../../data/services'
import { ways, type Way } from '../../data/ways'
import { useI18n, type Key } from '../../i18n'
import { useAnswers } from '../../lib/answers'
import { swap } from '../../lib/motion'
import { useTitle } from '../../lib/title'
import { useLeaving } from '../../leaving'
import { useMe } from '../../session'
import { buttonClass, QuietPage, Segmented, useToast } from '../../ui'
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

const Home = () => { const { t } = useI18n(); return <Link to="/" className={buttonClass('primary', true)}>{t('backHome')}</Link> }
export function NotFound() { const { t } = useI18n(); useTitle(t('notFound')); return <QuietPage view="nowhere" title={t('notFound')} action={<Home />}>{t('notFoundBody')}</QuietPage> }
export function Forbidden() { const { t } = useI18n(); useTitle(t('e_forbidden')); return <QuietPage view="stopped" title={t('e_forbidden')} action={<Home />}>{t('e_forbidden_body')}</QuietPage> }
function SwitchedOff({ service: s }: { service: Service }) { const { t, tx } = useI18n(), title = t('switchedOff', { service: tx(s.name) }); useTitle(title); return <QuietPage view="lying" title={title} action={<Home />}>{t('e_serviceOff_body')}</QuietPage> }

function ModePage({ service, list }: { service: Service; list: [Way, Key][] }) {
  const { t } = useI18n(), [mode, setMode] = useState<Way>('one'), { leave } = useLeaving()
  const top = <div data-place="ways"><Segmented ask="ways" moving={leave} label={t('mode')} value={mode} onChange={setMode} options={list.map(([m, k]) => [m, t(k)])} /></div>
  if (mode === 'many') return <BatchPanel service={service} top={top} />
  if (mode === 'pairs') return <PairsPanel service={service} top={top} />
  if (mode === 'people') return <PeoplePanel service={service} top={top} />
  return <Workbench service={service} top={top} />
}

export function ServicePage() {
  const { id = '' } = useParams(), service = serviceById(id)
  // The key gives each service a clean start when moving between them.
  return service?.connected ? <OneService key={id} service={service} /> : <NotFound />
}
function OneService({ service }: { service: Service }) {
  const { t, tx } = useI18n(), me = useMe(), toast = useToast(), { id } = service, mine = me.services.includes(id), [open, setOpen] = useState(mine), { approved, putAway } = useAnswers(), answer = approved.find(q => q.serviceId === id)
  // Someone who opens a service knows they may use it, so the start page needn't say so any more.
  useEffect(() => { if (answer) putAway(answer) }, [answer, putAway])
  // Approved while they were looking at the locked page: it opens by itself.
  useEffect(() => { if (mine === open) return; if (mine) { swap(() => setOpen(true)); toast(t('nowOpen', { service: tx(service.name) })) } else setOpen(false) }, [mine]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!me.available.includes(id)) return <SwitchedOff service={service} />
  if (!mine || !open) return config.features.accessRequests ? <LockedService service={service} /> : <Forbidden />
  if (id === 'image-cropper') return <CropPage service={service} />
  if (id === 'encoding-converter') return <ConvertPage service={service} />
  if (id === 'face-liveness') return <LivenessPage service={service} />
  if (id === 'decision-model') return <AskPage service={service} />
  if (id === 'model-registry') return <ModelsPage service={service} />
  const list = ways[id]
  return list ? <ModePage service={service} list={list} /> : <Workbench service={service} />
}
