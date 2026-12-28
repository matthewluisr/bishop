import { useState, type ReactNode } from 'react'
import { letter, portraits } from '../../art/samples'
import { connected } from '../../data/services'
import { useMode } from '../../lib/mode'
import { Wave } from '../catalog'
import { Progress } from '../service/Board'
import { Badge, Button, Check, DateField, Empty, Follow, Logo, Mark, Notice, Piece, ScoreBar, Segmented, SelectField, Tag, TextField, Working } from '../../ui'
import { AtWork, Reading } from '../../ui/AtWork'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { Page, PageHead } from '../../Shell'

/** Reference for the team, in English only. Reached from the Demo panel. */
const colors: [string, string, string, string][] = [
  ['Paper', '--paper', 'bg-paper ring-1 ring-line ring-inset', 'A page’s own sheet, fields and windows'], ['Tint', '--tint', 'bg-tint', 'Cards and quiet areas'], ['Strong', '--strong', 'bg-strong text-ground', 'Main buttons, strongest lines'], ['Ebony', '--ebony', 'on-ebony bg-ebony', 'The camera, and a bar over a page'],
  ['Marker', '--marker', 'bg-marker', 'Only for “a person needs to look at this”'], ['Yes', '--yes', 'bg-yes text-ground', 'Match, real, original'], ['No', '--no', 'bg-no text-ground', 'No match, copy, edited'], ['Alarm', '--alarm', 'bg-alarm', 'Errors and deleting'],
]
/** What a token holds right now, on paper. */
const value = (token: string) => getComputedStyle(document.querySelector('.leaf') ?? document.documentElement).getPropertyValue(token).trim()
const Part = ({ title, children, note }: { title: string; children: ReactNode; note: string }) => <section className="mb-20"><h2 className="say mid">{title}</h2><p className="mt-3 mb-7 max-w-[68ch] text-lg text-quiet">{note}</p>{children}</section>

export function DesignPage() {
  const [seg, setSeg] = useState<'a' | 'b'>('a'), [on, setOn] = useState(true), [near, setNear] = useState(0.7), [work, setWork] = useState(true), [last, setLast] = useState('')
  useMode() // Reads the colors again after a change.
  return (
    <>
      <PageHead title="Design system" lead="The parts every Bishop page is made from." />
      <Page>
        <Part title="The board" note="A chessboard stands behind every page, and the bishop on it is the logo. Each page has its own square, always a light one, because a bishop never leaves its color. Opening another page moves the bishop there along the diagonals, and the last move stays marked in brass. The wall behind the board is calm, so words stand on it and never on the squares. In dark mode it’s the same board, seen from the other side.">
          <div className="grid gap-5 sm:grid-cols-3"><div className="card flex h-60 items-center justify-center"><Logo /></div><div className="card flex h-60 items-center justify-center"><Mark className="h-36" /></div><div className="card flex h-60 items-center justify-center [&>img]:h-48"><Piece /></div></div></Part>
        <Part title="An answer" note="Where two photos are compared, they stand on the board as prints beside the bishop, straight and sharp. A yes brings them closer together and lights the bishop green, a no moves them apart and lights it red, and an unclear answer is yellow. The score stands on a row of squares: a pawn shows the value, and brass notches show the limits. The number is always written next to it.">
          <div className="grid max-w-3xl gap-6"><div className="scale"><output className="num">{near.toFixed(2)}</output><div className="min-w-0 flex-1"><ScoreBar score={near} marks={[0.4, 0.7]} pawn /></div></div><input type="range" min={0} max={1} step={0.01} value={near} onChange={e => setNear(+e.target.value)} aria-label="How alike" className="w-full accent-strong" /></div></Part>
        <Part title="An engine at work" note="A bar of light that passes over a photo means one thing: an engine is working right now. It covers nothing, and the photo stays as it is. The small sign is a chess clock with a running hand. Neither ever holds up a result, and only the clock stays for people who prefer less motion.">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="photo relative h-96 overflow-hidden"><img src={portraits.sariId} alt="" className="size-full object-cover" /><Reading on={work} /></div>
            <div className="photo relative h-96 overflow-hidden bg-white ring-1 ring-line ring-inset"><img src={letter} alt="" className="size-full object-cover" /><Reading on={work} /></div>
            <div className="card relative h-96"><div className="absolute inset-8 text-strong"><Wave className="size-full" /></div><Reading on={work} /></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6"><Button variant="outline" onClick={() => setWork(!work)}>{work ? 'Stop' : 'Start'}</Button>{work && <span className="flex items-center gap-3 text-lg font-semibold"><AtWork className="size-11" />Checking</span>}<div className="min-w-60 flex-1"><Progress at={near} /></div></div>
        </Part>
        <Part title="Icons" note="One icon for each service, in two colors. Green is what someone brings, and brass is what the engine finds or changes. They’re only seen next to the service’s name."><ul className="flex flex-wrap gap-x-8 gap-y-4">{connected.map(s => <li key={s.id} className="flex items-center gap-3"><ServiceIcon id={s.id} className="size-7" />{s.name.en}</li>)}</ul></Part>
        <Part title="Color" note="The site has a light and a dark mode, and these are the values of the one you’re in, on paper. Words on the wall have their own. Color never carries meaning alone: the words or the sign next to it always say it too."><ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{colors.map(([n, token, cls, use]) => <li key={n} className={`flex h-40 flex-col justify-end rounded-3xl p-5 ${cls}`}><b className="text-xl">{n}</b><span className="num">{value(token)}</span><span className="text-sm">{use}</span></li>)}</ul></Part>
        <Part title="Type" note="Besley for headings, and for what comes out of an engine. Usernames are in it too, because a capital I and a small l look different there. Hanken Grotesk for everything else people read. Everything grows a little on wide screens."><div className="grid gap-4"><p className="say big">What do you need to check?</p><p className="say title">Likely the same person</p><p className="say mid">Content screening</p><p className="say name">Face matching</p><p className="num text-2xl">0.93</p><p className="text-lg">Lead text. Kemungkinan orang yang sama.</p><p>Body text. 0123456789. <span className="typed">Il1 and O0</span></p></div></Part>
        <Part title="Movement" note="A hand moves a piece: quick to set off, soft to land. Going to another page moves the bishop, and the new words are there while it settles. A row or a list has one tile, and it glides to whatever someone points at. A window comes up from the table. Nothing waits for a movement to finish, and everything stands still for people who prefer less motion.">
          <Follow as="ul" hover rest plate="rounded-xl tile" className="flex w-fit">{['One', 'Another', 'The third'].map((n, i) => <li key={n}><button type="button" data-stop aria-current={i === 0 || undefined} className="min-h-10 rounded-xl px-5">{n}</button></li>)}</Follow></Part>
        <Part title="Buttons" note="One main button per screen. Everything else is lighter. Only what can be pressed stands out from the page, and it goes down a little when someone presses it."><div className="flex flex-wrap items-center gap-3"><Button big>Main action</Button><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="light">Light</Button><Button variant="danger">Decline</Button><Button variant="quiet">Quiet</Button><Button disabled>Disabled</Button><span className="on-ebony flex gap-3 rounded-3xl bg-ebony p-4"><Button variant="light">Light</Button><Button variant="outline">Outline</Button></span></div></Part>
        <Part title="Fields" note="Labels stay visible. Errors say how to fix the problem."><div className="grid gap-6 lg:grid-cols-3"><TextField label="Display name" defaultValue="Sari Wulandari" /><TextField label="Username" defaultValue="S!" error="Someone with that username is already enrolled" /><SelectField label="Status" options={[['a', 'Active'], ['b', 'Turned off']]} /><DateField label="Last day" value={last} onChange={setLast} empty="No end date" /><Check checked={on} onChange={() => setOn(!on)}>Can sign in</Check><Segmented label="Example" value={seg} onChange={setSeg} options={[['a', 'One signature'], ['b', 'Many at once']]} /></div></Part>
        <Part title="Results and labels" note="A result is a sign and words, everywhere. A label lies flat, so nobody tries to press it."><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Badge tone="good">Match</Badge><Badge tone="alert">No match</Badge><Badge tone="warn">Unclear</Badge><Badge tone="bad">Service problem</Badge><Badge tone="info">Checking</Badge><Badge>Turned off</Badge><Tag>Signature extraction</Tag></div><div className="mt-7 grid gap-8 lg:grid-cols-2"><Working className="self-center" /><ScoreBar score={0.93} marks={[0.4, 0.7]} /></div></Part>
        <Part title="Messages" note="A list with nothing in it, a page that isn’t there and a service someone can’t use say so in one sentence, with one thing to do next."><div className="grid gap-5"><Empty title="No one matches that search" action={<Button>Clear search</Button>} /><Notice title="A smaller message">For anything else that needs a sentence and one button.</Notice></div></Part>
      </Page>
    </>
  )
}
