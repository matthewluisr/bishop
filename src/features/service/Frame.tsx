import { useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { config } from '../../config'
import type { Place, Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useTitle } from '../../lib/title'
import { Button, ChessBishop, Dialog } from '../../ui'
import { Guide } from '../docs/Guide'
import { Added } from '../docs/pages'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { StatusNote } from '../status'
import { tourOf, useTour } from '../tour'

const BackLink = () => { const { t } = useI18n(); return <Link to="/" className="flex h-11 items-center gap-2 font-semibold hover:underline hover:underline-offset-4"><ArrowLeft size={18} strokeWidth={1.9} aria-hidden="true" />{t('startPage')}</Link> }
/** Opens the guide beside the page, so a photo or a result stays where it is. */
function GuideLink({ service, label = 'howToRead' }: { service: Place; label?: Key }) {
  const { t, tx } = useI18n(), [open, setOpen] = useState(false), tour = useTour()
  return <><button type="button" data-ask="how-it-works" data-place="guide" aria-haspopup="dialog" onClick={() => setOpen(true)} className="textlink h-11">{t(label)}</button>{open && <Dialog side title={tx(service.name)} onClose={() => setOpen(false)}>{config.features.tour && <Button variant="outline" className="mb-6 w-fit" onClick={() => { setOpen(false); tour(service.id) }}><ChessBishop className="h-5" />{t(tourOf(service.id))}</Button>}<div className={label === 'howToRead' ? '' : '-mt-9'}><Guide service={service} reading={label === 'howToRead'} />{service.id !== 'full-check' && <Added service={service as Service} />}</div></Dialog>}</>
}

/** The top of every service page: its name, what it does, and the ways of working it offers. The name stays smaller than the answer below it. */
export function Head({ service, top, busy, label, action }: { service: Place; top?: ReactNode; /** Nothing can be changed now. The room for it stays, so the photos don't move. */ busy?: boolean; label?: Key; action?: ReactNode }) {
  const { tx } = useI18n()
  useTitle(tx(service.name))
  return (
    <div className="head">
      <div className="flex flex-wrap items-center justify-between gap-x-6"><BackLink /><GuideLink service={service} label={label} /></div>
      <div className="mid-row mt-1 flex items-center gap-3.5"><span data-icon-heading className="shrink-0"><ServiceIcon id={service.id} className="size-[clamp(1.9rem,2.1vw,2.6rem)]" /></span><h1 data-heading className="say name w-fit">{tx(service.name)}</h1></div>
      <p className="mt-1.5 text-lg text-pretty text-quiet">{tx(service.description)}.</p>
      {(top || action) && <div className={`mid-row flex flex-wrap items-center gap-4 ${action ? 'mt-6' : 'mt-2'} ${busy ? 'invisible' : ''}`}>{top}{action}</div>}
      {service.id !== 'full-check' && <StatusNote id={service.id} />}
    </div>
  )
}
