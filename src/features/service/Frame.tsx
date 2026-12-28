import { useState, type ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { config } from '../../config'
import { pathOf, type Place, type Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useMode } from '../../lib/mode'
import { useTitle } from '../../lib/title'
import { called } from '../../table/board'
import { squareOf } from '../../table/squares'
import { Stand } from '../../table/Table'
import { Button, ChessBishop, Dialog } from '../../ui'
import { Guide } from '../docs/Guide'
import { Added } from '../docs/pages'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { StatusNote } from '../status'
import { tourOf, useTour } from '../tour'

const BackLink = () => { const { t } = useI18n(); return <Link to="/" className="flex h-11 items-center gap-2 font-semibold hover:underline hover:underline-offset-4"><ArrowLeft size={18} aria-hidden="true" />{t('startPage')}</Link> }
/** Opens the guide beside the page, so a photo or a result stays where it is. */
function GuideLink({ service, label = 'howToRead' }: { service: Place; label?: Key }) {
  const { t, tx } = useI18n(), [open, setOpen] = useState(false), tour = useTour()
  return <><button type="button" data-ask="how-it-works" data-place="guide" aria-haspopup="dialog" onClick={() => setOpen(true)} className="textlink h-11">{t(label)}</button>{open && <Dialog side title={tx(service.name)} onClose={() => setOpen(false)}>{config.features.tour && <Button variant="outline" className="mb-6 w-fit" onClick={() => { setOpen(false); tour(service.id) }}><ChessBishop className="h-5" />{t(tourOf(service.id))}</Button>}<div className={label === 'howToRead' ? '' : '-mt-9'}><Guide service={service} reading={label === 'howToRead'} />{service.id !== 'full-check' && <Added service={service as Service} />}</div></Dialog>}</>
}

/** The bishop on a low strip of the board, beside the name of a page that needs its room for something else. */
export const Perch = () => <Stand className="perch" view="strip" />
/** The square a page stands on, as players write it. */
export const SquareName = ({ of }: { of: string }) => <span aria-hidden="true" className="square-name">{called(squareOf(of), useMode() === 'dark')}</span>

/** The top of every service page, on the wall: its name, what it does, and the ways of working it offers. The name stays smaller than the answer below it. With `stage`, the board below has its own bishop. */
export function Head({ service, top, label, action, stage }: { service: Place; top?: ReactNode; label?: Key; action?: ReactNode; stage?: boolean }) {
  const { tx } = useI18n()
  useTitle(tx(service.name))
  return (
    <div className={`wrap relative pt-1.5 ${stage ? 'pb-1' : 'pb-[clamp(1rem,2.8vh,2rem)]'}`}>
      {!stage && <Perch />}
      <div className="flex flex-wrap items-center justify-between gap-x-6"><BackLink /><GuideLink service={service} label={label} /></div>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-10 gap-y-3"><div className="min-w-0"><div className="flex items-center gap-3.5"><span data-icon-heading className="shrink-0"><ServiceIcon id={service.id} className="size-[clamp(1.9rem,2.1vw,2.6rem)]" /></span><h1 data-heading className="say name w-fit">{tx(service.name)}</h1><SquareName of={pathOf(service)} /></div><p className="mt-1.5 text-lg text-quiet">{tx(service.description)}.</p></div>{(top || action) && <div className="flex flex-wrap items-center gap-4">{top}{action}</div>}</div>
      {service.id !== 'full-check' && <StatusNote id={service.id} />}
    </div>
  )
}
