import { useState, type ReactNode } from 'react'
import { BLACK, BLUE, NAVY, PALE, SKY } from '../../art/board'
import { letter, portraits } from '../../art/samples'
import { categories, connected } from '../../data/services'
import { useMode } from '../../lib/mode'
import { glide } from '../../lib/motion'
import { Page, PageHead } from '../../Shell'
import { Badge, Button, Check, DateField, Empty, Faces, Follow, Logo, Mark, Notice, ScoreBar, Segmented, SelectField, Tag, TextField, Working, type Says } from '../../ui'
import * as icons from '../../ui/icons'
import { AtWork, Reading } from '../../ui/Reading'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { Settle } from '../../ui/Settle'
import { Veil } from '../../ui/Veil'
import { Wall } from '../../ui/Wall'
import { levels, Wave } from '../../ui/Wave'
import { Squares } from '../../ui/Squares'

/** Reference for the team, in English only. Reached from the Demo panel. */
const colors: [string, string, string, string][] = [
  ['Paper', '--paper', 'bg-paper ring-1 ring-line ring-inset', 'Pages, fields and windows'], ['Tint', '--tint', 'bg-tint', 'Cards and quiet areas'], ['Strong', '--strong', 'bg-strong text-ground', 'Main buttons, strongest lines'], ['Black', '--rind', 'on-rind bg-rind', 'The camera, and a bar over a page'],
  ['Marker', '--marker', 'bg-marker', 'Only for “a person needs to look at this”'], ['Yes', '--yes', 'bg-yes text-ground', 'Match, real, original'], ['No', '--no', 'bg-no text-ground', 'No match, copy, edited'], ['Alarm', '--alarm', 'bg-alarm', 'Errors and deleting'],
]
/** The wall's own colors, which are the same in both modes. */
const wall: [string, string, string][] = [['Blue', BLUE, 'The wall, and the bar at the top'], ['Black', BLACK, 'The other side of a square'], ['Sky', SKY, 'Loose squares, and a button under the pointer'], ['Navy', NAVY, 'A strip of links'], ['Pale', PALE, 'A box on the wall']]
/** What a token holds right now. */
const value = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()
const Part = ({ title, children, note }: { title: string; children: ReactNode; note: string }) => <section className="mb-20"><h2 className="say mid">{title}</h2><p className="mt-3 mb-7 max-w-[68ch] text-lg text-quiet">{note}</p>{children}</section>
const signs = Object.entries(icons).filter((x): x is [string, icons.Icon] => typeof x[1] === 'function')

export function DesignPage() {
  const [seg, setSeg] = useState<'a' | 'b'>('a'), [on, setOn] = useState(true), [near, setNear] = useState(0.7), [says, setSays] = useState<Says>('yes'), [work, setWork] = useState(true), [turn, setTurn] = useState(0), [last, setLast] = useState(''), [hidden, setHidden] = useState(true)
  useMode() // Reads the colors again after a change.
  return (
    <>
      <PageHead title="Design system" lead="The parts every Bishop page is made from." />
      <Page>
        <Part title="The board" note="The screen is a board of squares. Nothing slides and nothing goes out of focus: squares turn over, and some show blue or light blue on the way. A square is 44 pixels wide on a laptop and up to 60 on a wide screen, and outlines are cut in quarter squares. Photos and text are always sharp, only their edges are made of squares.">
          <div className="on-wall boxed h-[34rem]"><Wall boxed="middle" /></div>
          <ul className="mt-5 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{categories.map(c => <li key={c.id}><div className="on-wall boxed aspect-square"><Wall boxed="middle" scene={c.id} /></div><p className="mt-2 text-quiet">{c.name.en}</p></li>)}</ul></Part>
        <Part title="Two faces" note="The logo is two faces looking at each other, and the space between them is a chess bishop. So the bishop is never drawn: it’s an opening. It shows what’s behind the wall, it’s where light turns into dark, and between two photos its width shows how unlike they are. The faces turn blue for yes and red for no. When the answer isn’t clear they stay as they are, and the bishop turns yellow.">
          <div className="grid gap-5 sm:grid-cols-3"><div className="card flex h-60 items-center justify-center"><Logo /></div><div className="card flex h-60 items-center justify-center"><Mark size={160} /></div><div className="on-wall flex h-60 items-center justify-center bg-wall"><Mark size={160} /></div></div>
          <div className={`pair mt-5! ${says === 'nothing' ? 'look' : ''}`} style={{ '--u': '3px', '--most': '640px', '--top': '0px' } as React.CSSProperties}><Faces pair says={says} near={near} look={says === 'nothing'} /><div className={`between ${says === 'nothing' ? 'on-light' : ''}`}><output className="num">{near.toFixed(2)}</output></div></div>
          <div className="mt-5 flex flex-wrap items-center gap-6"><Segmented label="Answer" value={says} onChange={setSays} options={[['yes', 'Yes'], ['nothing', 'Unclear'], ['no', 'No']]} /><input type="range" min={0} max={1} step={0.01} value={near} onChange={e => setNear(+e.target.value)} aria-label="How alike" className="min-w-60 flex-1 accent-strong" /></div>
        </Part>
        <Part title="An engine at work" note="A photo that falls into squares means one thing: an engine is working right now. A band passes over it, coarse at the front and finer behind, until the photo is whole again. It never holds up a result, and it stands still for people who prefer less motion. A photo that’s hidden stays hidden: its squares are made up. The small sign is a board of nine squares, and a light crosses it the way a bishop moves. When there are many files, each one is a square that turns to the color of its answer.">
          <div className="grid gap-5 lg:grid-cols-4">
            <div className="relative h-96 overflow-hidden"><img src={portraits.sariId} alt="" className="size-full object-cover" /><Reading on={work} src={portraits.sariId} /></div>
            <div className="relative h-96 overflow-hidden bg-white ring-1 ring-line ring-inset"><img src={letter} alt="" className="size-full object-cover" /><Reading on={work} kind="page" src={letter} /></div>
            <div className="relative h-96 bg-tint"><div className="absolute inset-8"><Wave className={`size-full ${work ? 'invisible' : ''}`} /><Reading on={work} kind="voice" levels={levels} /></div></div>
            <div className="relative h-96 overflow-hidden"><img src={portraits.sariCasual} alt="" className={`size-full object-cover ${hidden ? 'invisible' : ''}`} /><Veil on={hidden} /><Button variant="light" className="absolute! bottom-0 left-0" onClick={() => setHidden(!hidden)}>{hidden ? 'Show' : 'Hide'}</Button></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6"><Button variant="outline" onClick={() => setWork(!work)}>{work ? 'Stop' : 'Start'}</Button>{work && <span className="flex items-center gap-3 text-lg font-semibold"><AtWork large />Checking</span>}<div className="min-w-60 flex-1"><Squares of={['good', 'good', 'alert', 'good', 'warn', 'bad', work ? 'working' : 'good', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting']} /></div></div>
        </Part>
        <Part title="Movement" note="From one page to the next, the squares start where someone pressed. From light to dark, the bishop turns first, and then everything around it. A row in a list and a button turn over in squares when someone points at them. A greeting starts as coarse squares and gets finer until it can be read. Nobody has to wait for any of it: a press ends it.">
          <Follow as="ul" plate="bg-tint" className="flex w-fit">{['One', 'Another', 'The third'].map(n => <li key={n}><button type="button" data-stop className="min-h-11 px-5">{n}</button></li>)}</Follow>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3"><p key={turn} className="say title"><Settle>Welcome, Sari</Settle></p><Button variant="outline" onClick={() => setTurn(turn + 1)}>Again</Button><Button variant="outline" onClick={() => glide(() => setTurn(turn + 1))}>Turn the page</Button></div></Part>
        <Part title="Color" note="Blue and black are the two sides of a square, and light blue is for the loose ones. The rest depends on what it stands on, in light and in dark, and these are the values of the mode you’re in. Color never carries meaning alone: the words or the sign next to it always say it too.">
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-5">{wall.map(([n, c, use]) => <li key={n} className={`flex h-40 flex-col justify-end p-5 ${n === 'Sky' ? 'on-light' : 'on-rind'}`} style={{ background: c }}><b className="text-xl">{n}</b><span className="num">{c}</span><span className="text-sm">{use}</span></li>)}</ul>
          <ul className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">{colors.map(([n, token, cls, use]) => <li key={n} className={`flex h-40 flex-col justify-end p-5 ${cls}`}><b className="text-xl">{n}</b><span className="num">{value(token)}</span><span className="text-sm">{use}</span></li>)}</ul></Part>
        <Part title="Icons" note="One drawing for each service, 16 by 16 squares in two colors: one for what someone brings, and light blue for what the engine finds or changes. They’re only seen next to the service’s name. The plain signs are for what a button does."><ul className="flex flex-wrap gap-x-8 gap-y-4">{connected.map(s => <li key={s.id} className="flex items-center gap-3"><ServiceIcon id={s.id} />{s.name.en}</li>)}</ul><ul className="mt-9 flex flex-wrap gap-5">{signs.map(([n, Sign]) => <li key={n} title={n}><Sign /></li>)}</ul></Part>
        <Part title="Type" note="Hanken Grotesk for everything people read. Azeret Mono for what comes out of an engine. Usernames are in it too, because a capital I and a small l look different there. Everything grows a little on wide screens."><div className="grid gap-4"><p className="say big">What do you need to check?</p><p className="say title">Likely the same person</p><p className="say mid">Content screening</p><p className="say name">Face matching</p><p className="num text-2xl">0.93</p><p className="text-lg">Lead text. Kemungkinan orang yang sama.</p><p>Body text. 0123456789. <span className="typed">Il1 and O0</span></p></div></Part>
        <Part title="Buttons" note="One main button per screen. Everything else is lighter. The square box at the end says what comes next."><div className="flex flex-wrap items-center gap-3"><Button big cap={icons.ArrowRight}>Main action</Button><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="light">Light</Button><Button variant="danger">Decline</Button><Button variant="quiet">Quiet</Button><Button disabled>Disabled</Button><span className="on-wall flex gap-3 bg-wall p-4"><Button cap={icons.Grid}>Primary</Button><Button variant="outline">Outline</Button></span></div></Part>
        <Part title="Fields" note="Labels stay visible. Errors say how to fix the problem."><div className="grid gap-6 lg:grid-cols-3"><TextField label="Display name" defaultValue="Sari Wulandari" /><TextField label="Username" defaultValue="S!" error="Someone with that username is already enrolled" /><SelectField label="Status" options={[['a', 'Active'], ['b', 'Turned off']]} /><DateField label="Last day" value={last} onChange={setLast} empty="No end date" /><Check checked={on} onChange={() => setOn(!on)}>Can sign in</Check><Segmented label="Example" value={seg} onChange={setSeg} options={[['a', 'One signature'], ['b', 'Many at once']]} /></div></Part>
        <Part title="Results and labels" note="A result is a sign and words, everywhere. A label has no outline, so nobody tries to press it."><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Badge tone="good">Match</Badge><Badge tone="alert">No match</Badge><Badge tone="warn">Unclear</Badge><Badge tone="bad">Service problem</Badge><Badge tone="info">Checking</Badge><Badge>Turned off</Badge><Tag>Signature extraction</Tag></div><div className="mt-7 grid gap-8 lg:grid-cols-2"><Working className="self-center" /><ScoreBar score={0.93} marks={[0.4, 0.7]} /></div></Part>
        <Part title="Messages" note="A list with nothing in it is a piece of the wall, and it stands still."><div className="grid gap-5"><Empty title="No one matches that search" action={<Button>Clear search</Button>} /><Notice title="A smaller message">For anything else that needs a sentence and one button.</Notice></div></Part>
      </Page>
    </>
  )
}
