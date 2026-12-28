import { useState, type ReactNode } from 'react'
import { ArrowLeft, Bishop } from '../../ui/icons'
import { Link } from 'react-router'
import { config } from '../../config'
import type { Place, Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useTitle } from '../../lib/title'
import { Band } from '../../Shell'
import { Button, Dialog } from '../../ui'
import { Guide } from '../docs/Guide'
import { Added } from '../docs/pages'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { StatusNote } from '../status'
import { tourOf, useTour } from '../tour'

const BackLink = () => { const { t } = useI18n(); return <Link to="/" className="flex h-11 items-center gap-2 font-semibold hover:underline hover:underline-offset-4"><ArrowLeft />{t('startPage')}</Link> }
/** Opens the guide beside the page, so a photo or a result stays where it is. */
function GuideLink({ service, label = 'howToRead' }: { service: Place; label?: Key }) {
  const { t, tx } = useI18n(), [open, setOpen] = useState(false), tour = useTour()
  return <><button type="button" data-ask="how-it-works" data-place="guide" aria-haspopup="dialog" onClick={() => setOpen(true)} className="textlink h-11">{t(label)}</button>{open && <Dialog side title={tx(service.name)} onClose={() => setOpen(false)}>{config.features.tour && <Button variant="outline" className="mb-6 w-fit" onClick={() => { setOpen(false); tour(service.id) }}><Bishop />{t(tourOf(service.id))}</Button>}<div className={label === 'howToRead' ? '' : '-mt-9'}><Guide service={service} reading={label === 'howToRead'} />{service.id !== 'full-check' && <Added service={service as Service} />}</div></Dialog>}</>
}

/** The top of every service page: its name, what it does, and the ways of working it offers. The name stays smaller than the answer below it. */
export function Head({ service, top, label, action }: { service: Place; top?: ReactNode; label?: Key; action?: ReactNode }) {
  const { tx } = useI18n()
  useTitle(tx(service.name))
  return (
    <Band className="pt-2 pb-[clamp(.9rem,2.2vh,1.5rem)]">
      <div className="flex flex-wrap items-center justify-between gap-x-6"><BackLink /><GuideLink service={service} label={label} /></div>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-10 gap-y-3"><div className="min-w-0"><div className="flex items-center gap-4"><ServiceIcon id={service.id} large /><h1 className="say name w-fit">{tx(service.name)}</h1></div><p className="mt-1.5 text-lg text-quiet">{tx(service.description)}.</p></div>{(top || action) && <div className="flex flex-wrap items-center gap-4">{top}{action}</div>}</div>
      {service.id !== 'full-check' && <StatusNote id={service.id} />}
    </Band>
  )
}
