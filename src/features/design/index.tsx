import { useState, type ReactNode } from 'react'
import { PairArt } from '../../art/pairs'
import { letter, portraits } from '../../art/samples'
import { categories } from '../../data/services'
import { useMode } from '../../lib/mode'
import { levels, Wave } from '../catalog'
import { Progress } from '../service/Board'
import { Badge, Button, Check, Half, Logo, Mark, Notice, ScoreBar, Segmented, SelectField, TextField, Working } from '../../ui'
import { AtWork, Dots } from '../../ui/Dots'
import { Page, PageHead } from '../../Shell'

/** Reference for the team, in English only. Reached from the Demo panel. */
const colors: [string, string, string, string][] = [
  ['Paper', '--paper', 'bg-paper ring-1 ring-line ring-inset', 'Pages, fields and dialogs'], ['Tint', '--tint', 'bg-tint', 'Cards and quiet areas'], ['Strong', '--strong', 'bg-strong text-ground', 'Main buttons, strongest lines'], ['Dark wood', '--rind', 'on-rind bg-rind', 'Top bar, all services, charts'],
  ['Marker', '--marker', 'bg-marker', 'Only for “a person needs to look at this”'], ['Yes', '--yes', 'bg-yes text-ground', 'Match, real, original'], ['No', '--no', 'bg-no text-ground', 'No match, copy, edited'], ['Alarm', '--alarm', 'bg-alarm', 'Errors and deleting'],
]
/** What a token holds right now. */
const value = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()
const Part = ({ title, children, note }: { title: string; children: ReactNode; note: string }) => <section className="mb-20"><h2 className="say mid">{title}</h2><p className="mt-2 mb-7 max-w-[68ch] text-lg text-quiet">{note}</p>{children}</section>

export function DesignPage() {
  const [seg, setSeg] = useState<'a' | 'b'>('a'), [on, setOn] = useState(true), [near, setNear] = useState(0.7), [work, setWork] = useState(true)
  useMode() // Reads the colors again after a change.
  return (
    <>
      <PageHead title="Design system" lead="The parts every Bishop page is made from." />
      <Page>
        <Part title="Two faces" note="Two faces looking at each other. The space between them is a chess bishop. Where two things are compared, the distance between the faces shows how unlike they are.">
          <div className="grid gap-5 sm:grid-cols-3"><div className="flex h-60 items-center justify-center on-rind rounded-3xl bg-rind"><Logo /></div><div className="flex h-60 items-center justify-center rounded-3xl bg-tint"><Mark className="h-36" /></div><div aria-hidden="true" className="relative h-60 overflow-hidden rounded-3xl bg-tint [--u:2px]"><Half side="l" /><Half side="r" /></div></div>
          <div className="pair apart mt-5 overflow-hidden rounded-3xl bg-tint" style={{ '--near': near, '--u': '2.4px', '--most': '640px' } as React.CSSProperties}><Half side="l" /><Half side="r" /><div className="between"><output className="say">{near.toFixed(2)}</output></div></div>
          <input type="range" min={0} max={1} step={0.01} value={near} onChange={e => setNear(+e.target.value)} aria-label="How alike" className="mt-4 w-full accent-strong" />
        </Part>
        <Part title="Pictures" note="Each group on the start page is a pair. Add your own pictures to src/art/pictures and they replace the drawings."><div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">{categories.map(c => <PairArt key={c.id} kind={c.id} />)}</div></Part>
        <Part title="Color" note="The site has a light and a dark mode, and these are the values of the one you're in. In the light the faces are oak, in the dark walnut. Color never carries meaning alone: the words or the sign next to it always say it too."><ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{colors.map(([n, token, cls, use]) => <li key={n} className={`flex h-40 flex-col justify-end rounded-3xl p-5 ${cls}`}><b className="text-xl">{n}</b><span>{value(token)}</span><span className="text-sm">{use}</span></li>)}</ul></Part>
        <Part title="Type" note="Ysabeau Office for headings, answers and scores. Hanken Grotesk for text and for the name Bishop. Everything grows a little on wide screens."><div className="grid gap-4"><p className="say big">What do you need to check?</p><p className="say title">Likely the same person</p><p className="say mid">Signatures</p><p className="say name">Face matching</p><p className="text-lg">Lead text. Kemungkinan orang yang sama.</p><p>Body text. 0123456789, Il1 and O0.</p></div></Part>
        <Part title="Buttons" note="One main button per screen. Everything else is lighter."><div className="flex flex-wrap items-center gap-3"><Button big>Main action</Button><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="light">Light</Button><Button variant="danger">Decline</Button><Button variant="quiet">Quiet</Button><Button disabled>Disabled</Button><span className="on-rind flex gap-3 rounded-3xl bg-rind p-4"><Button variant="light">Light</Button><Button variant="outline">Outline</Button></span></div></Part>
        <Part title="Fields" note="Labels stay visible. Errors say how to fix the problem."><div className="grid gap-6 lg:grid-cols-3"><TextField label="Display name" defaultValue="Sari Wulandari" /><TextField label="Username" defaultValue="S!" error="Someone with that username is already enrolled" /><SelectField label="Status" options={[['a', 'Active'], ['b', 'Turned off']]} /><Check checked={on} onChange={() => setOn(!on)}>Can sign in</Check><Segmented label="Example" value={seg} onChange={setSeg} options={[['a', 'One signature'], ['b', 'Many at once']]} /></div></Part>
        <Part title="Results" note="A sign and words, everywhere."><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Badge tone="good">Match</Badge><Badge tone="alert">No match</Badge><Badge tone="warn">Unclear</Badge><Badge tone="bad">Service problem</Badge><Badge tone="info">Checking</Badge><Badge>Turned off</Badge></div><div className="mt-7 grid gap-8 lg:grid-cols-2"><Working className="self-center" /><ScoreBar score={0.93} marks={[0.4, 0.7]} /></div></Part>
        <Part title="An engine at work" note="Moving dots mean one thing: an engine is working right now. They're printed in the two answer colors, which drift apart while the answer isn't known and turn white where they line up. They never hold up a result, and they stand still for people who prefer less motion.">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="relative h-96 overflow-hidden rounded-2xl"><img src={portraits.sariId} alt="" className="size-full object-cover" /><Dots on={work} /></div>
            <div className="relative h-96 overflow-hidden rounded-2xl bg-white ring-1 ring-line ring-inset"><img src={letter} alt="" className="size-full object-contain" /><Dots on={work} kind="page" /></div>
            <div className="relative h-96 on-rind rounded-2xl bg-rind-soft"><div className="absolute inset-8"><Wave className={`size-full ${work ? 'opacity-0' : ''}`} /><Dots on={work} kind="voice" levels={levels} /></div></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6"><Button variant="outline" onClick={() => setWork(!work)}>{work ? 'Stop' : 'Start'}</Button>{work && <span className="flex items-center gap-3 text-lg font-semibold"><AtWork className="size-11" />Checking</span>}<div className="min-w-60 flex-1"><Progress at={near} on={work} /></div></div>
        </Part>
        <Part title="Photos" note="Nearly square corners, so nothing is cut off."><div className="flex gap-4"><img src={portraits.sariId} alt="" className="photo h-64 w-1/2 max-w-52 object-cover" /><img src={portraits.veil} alt="" className="photo h-64 w-1/2 max-w-52 object-cover" /></div></Part>
        <Notice title="Notice">For empty states, locked services and anything that needs a sentence and one button.</Notice>
      </Page>
    </>
  )
}
