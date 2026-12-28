import { useState } from 'react'
import { FlaskConical, X } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { api } from '../api'
import { demo, scenarios, useScenario } from '../api/mock/demo'
import { resetDemo } from '../api/mock/mockApi'
import { serviceById, type ServiceId } from '../data/services'
import { statusChanged } from './status'
import { useSession } from '../session'
import { Button, SelectField } from '../ui'

const names: Record<string, string> = { match: 'Match', noMatch: 'No match', inconclusive: 'Unclear', noFace: 'No face found', noFaceB: 'No face in image B', unavailable: 'Service unavailable', slow: 'Slow answer', found: 'Normal result', partial: 'One question can’t be answered', zero: 'Nothing found', real: 'Live person', spoof: 'Spoof', noArea: 'No sensitive area found', noSignature: 'No signature found', notExplicit: 'Not explicit', explicit: 'Explicit', authentic: 'Not edited', manipulated: 'Edited', recognized: 'Recognized', notRecognized: 'Not recognized' }
function Outcome({ id, label = 'Next result on this page' }: { id: ServiceId | 'face'; label?: string }) {
  return <SelectField label={label} value={useScenario(id)} onChange={e => { demo.set(id, e.target.value); statusChanged() }} options={scenarios[id]!.map(s => [s, names[s]])} />
}
/** Review tool, English only. Removed when `config.demo` is false. */
export function DemoPanel() {
  const [open, setOpen] = useState(false), { pathname } = useLocation(), { me, setMe } = useSession(), service = pathname.startsWith('/s/') ? serviceById(pathname.slice(3)) : undefined
  const become = async (u: string) => { await api.signOut(); await api.signIn(u, 'bishop'); const next = await api.acceptTerms(); location.hash = '/'; setMe(next) }
  return (
    <aside aria-label="Demo controls" className="fixed bottom-3 left-3 z-30 flex max-w-[calc(100vw-2rem)] flex-wrap items-end gap-2">
      {open && <div className="basis-full"><div className="grid w-80 max-w-full gap-4 rounded-3xl border-[1.5px] border-strong bg-paper p-5 shadow-2xl">
        <p>Sample data only. Nothing leaves this browser.</p>
        {!me && <Outcome id="face" label="Next sign-in by face" />}
        {service && scenarios[service.id] && <Outcome id={service.id} />}
        <div><p className="mb-2 font-semibold">Sign in as</p><div className="flex flex-wrap gap-2">{[['sari.w', 'Analyst'], ['budi.s', 'Administrator'], ['rina.k', 'Super administrator'], ['tri.h', 'No access']].map(([u, n]) => <Button key={u} variant={me?.username === u ? 'primary' : 'outline'} onClick={() => become(u)}>{n}</Button>)}</div></div>
        <div className="flex flex-wrap gap-x-5">{me && <Link to="/design" onClick={() => setOpen(false)} className="flex h-11 items-center textlink">Design system</Link>}<Button variant="quiet" onClick={() => { resetDemo(); location.hash = '/'; setMe(null); setOpen(false) }}>Reset sample data</Button></div>
      </div></div>}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} aria-label="Demo" className="group flex h-11 items-center rounded-full border-2 border-paper bg-ink px-3 font-semibold text-ground shadow-lg">{open ? <X size={18} /> : <FlaskConical size={18} />}<span className={`overflow-hidden transition-[width,padding] ${open ? 'pl-2' : 'w-0 group-hover:w-14 group-hover:pl-2 group-focus-visible:w-14 group-focus-visible:pl-2'}`}>Demo</span></button>
    </aside>
  )
}
