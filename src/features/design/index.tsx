import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Outline, tones, write } from '../../art/field'
import { blue, gray, orange, Slate, type Grid } from '../../art/numbers'
import { letter, portraits } from '../../art/samples'
import { categories, connected } from '../../data/services'
import { useMode } from '../../lib/mode'
import { levels, Wave } from '../catalog'
import { Progress } from '../service/Board'
import { Badge, Button, Check, DateField, Empty, Follow, Half, Logo, Mark, Notice, ScoreBar, Segmented, SelectField, Tag, TextField, Working, type Says } from '../../ui'
import { Numbers } from '../../ui/Numbers'
import { AtWork, Reading } from '../../ui/Reading'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { Settle, Spell } from '../../ui/Settle'
import { Page, PageHead } from '../../Shell'

/** Reference for the team, in English only. Reached from the Demo panel. */
const colors: [string, string, string, string][] = [
  ['Paper', '--paper', 'bg-paper ring-1 ring-line ring-inset', 'Pages, fields and dialogs'], ['Tint', '--tint', 'bg-tint', 'Cards and quiet areas'], ['Strong', '--strong', 'bg-strong text-ground', 'Main buttons, strongest lines'], ['Black', '--rind', 'on-rind bg-rind', 'The camera, and a bar over a page'],
  ['Marker', '--marker', 'bg-marker', 'Only for “a person needs to look at this”'], ['Yes', '--yes', 'bg-yes text-ground', 'Match, real, original'], ['No', '--no', 'bg-no text-ground', 'No match, copy, edited'], ['Alarm', '--alarm', 'bg-alarm', 'Errors and deleting'],
]
/** What a token holds right now. */
const value = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()
const Part = ({ title, children, note }: { title: string; children: ReactNode; note: string }) => <section className="mb-20"><h2 className="say mid">{title}</h2><p className="mt-3 mb-7 max-w-[68ch] text-lg text-quiet">{note}</p>{children}</section>
/** The signs of the field from light to heavy, in the colors it has from left to right. */
function Signs() {
  const ref = useRef<HTMLCanvasElement>(null), night = useMode() === 'dark'
  useEffect(() => { const g: Grid = { cols: 40, rows: 4, cw: 24, ch: 24, scale: 2 }; write(new Slate(ref.current!.getContext('2d')!, g.cols, g.rows, g.cw, g.ch), g, 0, Float32Array.from({ length: g.cols * g.rows }, (_, q) => ((q % g.cols) + 0.5) / g.cols), tones(g, night), new Outline(g)) }, [night])
  return <canvas ref={ref} aria-hidden="true" className="block w-[30rem] max-w-full" />
}
/** The ten digits as the pictures use them, in one of their colors. */
const Ten = ({ name, use, color }: { name: string; use: string; color: typeof blue }) => { const at = color[useMode()]; return <li><p className="font-num text-[clamp(1.6rem,2.3vw,2.6rem)] leading-tight tracking-[.12em]" aria-hidden="true">{Array.from({ length: 10 }, (_, d) => <span key={d} style={{ color: `rgb(${at(d / 9).map(Math.round)})`, fontWeight: 200 + (d / 9) * 660, opacity: 0.3 + 0.7 * Math.min(1, (d / 9) * 1.25) }}>{d}</span>)}</p><p className="mt-1 text-quiet"><b className="text-ink">{name}.</b> {use}</p></li> }

export function DesignPage() {
  const [seg, setSeg] = useState<'a' | 'b'>('a'), [on, setOn] = useState(true), [near, setNear] = useState(0.7), [says, setSays] = useState<Says>('yes'), [work, setWork] = useState(true), [turn, setTurn] = useState(0), [last, setLast] = useState('')
  useMode() // Reads the colors again after a change.
  return (
    <>
      <PageHead title="Design system" lead="The parts every Bishop page is made from." />
      <Page>
        <Part title="Pictures made of signs and digits" note="An engine doesn’t see a face. It gets a table of numbers. So what’s being checked is written in digits, in the colors of the photo: 0 is thin and pale, 9 is heavy. Everything around it is a field of signs, which gathers around its outline and thins out in slow waves. Point at a photo to see it behind its digits. On the start page the field covers the whole page and goes on behind the words. A button in the corner stops it.">
          <div className="grid gap-5 lg:grid-cols-2"><div className="card relative min-h-[34rem]"><Numbers /></div>
            <ul className="card grid content-center gap-7 p-8 lg:p-10"><li><Signs /><p className="mt-3 text-quiet"><b className="text-ink">Signs.</b> The field, from light to heavy. The two colors run into each other where the faces meet.</p></li><Ten name="Blue" use="The left-hand face, and a yes." color={blue} /><Ten name="Orange" use="The right-hand face, and a no." color={orange} /><Ten name="Gray" use="Everything that hasn’t been decided." color={gray} /></ul></div>
          <ul className="mt-5 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{categories.map(c => <li key={c.id}><div className="card relative aspect-square"><Numbers scene={c.id} /></div><p className="mt-2 text-quiet">{c.name.en}</p></li>)}</ul></Part>
        <Part title="Two faces" note="The logo is two faces looking at each other, and the space between them is a chess bishop. Where two photos are compared, the distance between the faces shows how unlike they are. The faces turn blue for yes and orange for no. When the answer isn’t clear they stay gray, and the space turns yellow.">
          <div className="grid gap-5 sm:grid-cols-3"><div className="card flex h-60 items-center justify-center"><Logo /></div><div className="card flex h-60 items-center justify-center"><Mark className="h-36" /></div><div className="on-rind flex h-60 items-center justify-center rounded-3xl bg-rind"><Mark className="h-36" /></div></div>
          <div className={`pair mt-5 ${says === 'nothing' ? 'look' : ''}`} style={{ '--near': near, '--u': '3px', '--most': '640px' } as CSSProperties}><Half side="l" says={says} /><Half side="r" says={says} /><div className={`between ${says === 'nothing' ? 'on-light' : ''}`}><output className="num">{near.toFixed(2)}</output></div></div>
          <div className="mt-5 flex flex-wrap items-center gap-6"><Segmented label="Answer" value={says} onChange={setSays} options={[['yes', 'Yes'], ['nothing', 'Unclear'], ['no', 'No']]} /><input type="range" min={0} max={1} step={0.01} value={near} onChange={e => setNear(+e.target.value)} aria-label="How alike" className="min-w-60 flex-1 accent-strong" /></div>
        </Part>
        <Part title="An engine at work" note="Running digits mean one thing: an engine is working right now. A band passes over the photo and shows the numbers the engine sees, and then the answer takes its place. The digits never hold up a result, and they stand still for people who prefer less motion. The small sign is nine cells of a table: blue, black and orange.">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="relative h-96 overflow-hidden rounded-2xl"><img src={portraits.sariId} alt="" className="size-full object-cover" /><Reading on={work} src={portraits.sariId} /></div>
            <div className="relative h-96 overflow-hidden rounded-2xl bg-white ring-1 ring-line ring-inset"><img src={letter} alt="" className="size-full object-cover" /><Reading on={work} kind="page" src={letter} /></div>
            <div className="relative h-96 rounded-2xl bg-tint"><div className="absolute inset-8"><Wave className={`size-full ${work ? 'opacity-0' : ''}`} /><Reading on={work} kind="voice" levels={levels} /></div></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6"><Button variant="outline" onClick={() => setWork(!work)}>{work ? 'Stop' : 'Start'}</Button>{work && <span className="flex items-center gap-3 text-lg font-semibold"><AtWork className="size-11" />Checking</span>}<div className="min-w-60 flex-1"><Progress at={near} on={work} /></div></div>
        </Part>
        <Part title="Icons" note="One icon for each service, in the two colors of the faces. Blue is what someone brings, orange is what the engine finds or changes. They’re only seen next to the service’s name."><ul className="flex flex-wrap gap-x-8 gap-y-4">{connected.map(s => <li key={s.id} className="flex items-center gap-3"><ServiceIcon id={s.id} className="size-7" />{s.name.en}</li>)}</ul></Part>
        <Part title="Color" note="The site has a light and a dark mode, and these are the values of the one you’re in. Color never carries meaning alone: the words or the sign next to it always say it too."><ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{colors.map(([n, token, cls, use]) => <li key={n} className={`flex h-40 flex-col justify-end rounded-3xl p-5 ${cls}`}><b className="text-xl">{n}</b><span className="num">{value(token)}</span><span className="text-sm">{use}</span></li>)}</ul></Part>
        <Part title="Type" note="Hanken Grotesk for everything people read. Azeret Mono for what comes out of an engine: scores, and the digits in the pictures. Usernames are in it too, because a capital I and a small l look different there. Everything grows a little on wide screens."><div className="grid gap-4"><p className="say big">What do you need to check?</p><p className="say title">Likely the same person</p><p className="say mid">Content screening</p><p className="say name">Face matching</p><p className="num text-2xl">0.93</p><p className="text-lg">Lead text. Kemungkinan orang yang sama.</p><p>Body text. 0123456789. <span className="typed">Il1 and O0</span></p></div></Part>
        <Part title="Movement" note="A row or a list has one plate, and it glides to whatever someone points at. A greeting starts as digits and settles into letters, and the headline after signing in comes in letter by letter. What passes under the top bar goes out of focus. The slow change on the start page is only decoration. Pages blend into each other, and a service’s name moves to its new place.">
          <Follow as="ul" hover rest plate="rounded-full bg-tint" className="flex w-fit">{['One', 'Another', 'The third'].map((n, i) => <li key={n}><button type="button" data-stop aria-current={i === 0 || undefined} className="min-h-10 rounded-full px-5">{n}</button></li>)}</Follow>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3"><p key={turn} className="say title"><Settle>Welcome, Sari</Settle></p><p key={`${turn} b`} className="say title"><Spell>What do you need to check?</Spell></p><Button variant="outline" onClick={() => setTurn(turn + 1)}>Again</Button></div></Part>
        <Part title="Buttons" note="One main button per screen. Everything else is lighter. Only what can be pressed has round ends."><div className="flex flex-wrap items-center gap-3"><Button big>Main action</Button><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="light">Light</Button><Button variant="danger">Decline</Button><Button variant="quiet">Quiet</Button><Button disabled>Disabled</Button><span className="on-rind flex gap-3 rounded-3xl bg-rind p-4"><Button variant="light">Light</Button><Button variant="outline">Outline</Button></span></div></Part>
        <Part title="Fields" note="Labels stay visible. Errors say how to fix the problem."><div className="grid gap-6 lg:grid-cols-3"><TextField label="Display name" defaultValue="Sari Wulandari" /><TextField label="Username" defaultValue="S!" error="Someone with that username is already enrolled" /><SelectField label="Status" options={[['a', 'Active'], ['b', 'Turned off']]} /><DateField label="Last day" value={last} onChange={setLast} empty="No end date" /><Check checked={on} onChange={() => setOn(!on)}>Can sign in</Check><Segmented label="Example" value={seg} onChange={setSeg} options={[['a', 'One signature'], ['b', 'Many at once']]} /></div></Part>
        <Part title="Results and labels" note="A result is a sign and words, everywhere. A label has small corners, so nobody tries to press it."><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Badge tone="good">Match</Badge><Badge tone="alert">No match</Badge><Badge tone="warn">Unclear</Badge><Badge tone="bad">Service problem</Badge><Badge tone="info">Checking</Badge><Badge>Turned off</Badge><Tag>Signature extraction</Tag></div><div className="mt-7 grid gap-8 lg:grid-cols-2"><Working className="self-center" /><ScoreBar score={0.93} marks={[0.4, 0.7]} /></div></Part>
        <Part title="Messages" note="A list with nothing in it, a page that isn’t there and a service someone can’t use have the same picture in gray, and it stands still. Color comes with the services themselves."><div className="grid gap-5"><Empty title="No one matches that search" action={<Button>Clear search</Button>} /><Notice title="A smaller message">For anything else that needs a sentence and one button.</Notice></div></Part>
      </Page>
    </>
  )
}
