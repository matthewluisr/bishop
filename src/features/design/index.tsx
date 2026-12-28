import { useState, type ReactNode } from 'react'
import type { Says } from '../../art/inks'
import { emptyRoom, letter } from '../../art/samples'
import { categories, connected } from '../../data/services'
import { useMode } from '../../lib/mode'
import { levels, Wave } from '../catalog'
import { Progress } from '../service/Board'
import { Badge, Button, Check, DateField, Empty, Follow, Logo, Mark, Notice, Pool, ScoreBar, Segmented, SelectField, Switch, Tag, TextField, Working } from '../../ui'
import { AtWork, Reading } from '../../ui/Reading'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { Page, PageHead } from '../../Shell'

/** Reference for the team, in English only. Reached from the Demo panel. */
const colors: [string, string, string, string][] = [
  ['Paper', '--paper', 'bg-paper ring-1 ring-line ring-inset', 'Clear water: pages and dialogs'], ['Tint', '--tint', 'bg-tint', 'Quiet areas, and the drop behind what you point at'], ['Aubergine', '--strong', 'bg-strong text-ground', 'Both inks together: main buttons'], ['Deep', '--deep', 'on-deep bg-deep', 'The camera, and a bar over a page'],
  ['Jade', '--yes', 'bg-yes text-ground', 'Yes: match, real, original'], ['Orchid', '--no', 'bg-no text-ground', 'No: no match, copy, edited'], ['Yellow', '--look', 'bg-look', 'Only for “a person needs to look at this”'], ['Alarm', '--alarm', 'bg-alarm', 'Errors and deleting'],
]
/** What a token holds right now. */
const value = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()
const Part = ({ title, children, note }: { title: string; children: ReactNode; note: string }) => <section className="mb-20"><h2 className="say mid">{title}</h2><p className="mt-3 mb-7 max-w-[68ch] text-lg text-quiet">{note}</p>{children}</section>
export function DesignPage() {
  const [seg, setSeg] = useState<'a' | 'b'>('a'), [on, setOn] = useState(true), [says, setSays] = useState<Says>('yes'), [work, setWork] = useState(true), [far, setFar] = useState(0.7), [last, setLast] = useState('')
  useMode() // Reads the colors again after a change.
  return (
    <>
      <PageHead title="Design system" lead="The parts every Bishop page is made from." />
      <Page>
        <Part title="Two inks in clear water" note="Everything Bishop does is putting two things side by side. So the picture is always a pair: jade from the left, orchid from the right, and something clear in the middle. The threads come from pictures of ink in water, and a real flow, worked out on the graphics card, carries them. The pointer stirs it, and it always finds its form again. It ends before any words begin, and it never touches a photo. Without a graphics card there’s a still picture of the same ink.">
          <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{(['bishop', ...categories.map(c => c.id)] as const).map((c, i) => <li key={`${c}${i}`}><div className="relative aspect-3/2 overflow-hidden rounded-3xl bg-paper ring-1 ring-line ring-inset"><Pool scene={c} /></div><p className="mt-2 text-quiet">{i ? categories[i - 1].name.en : 'Start page'}</p></li>)}</ul></Part>
        <Part title="The bishop" note="The logo is a chess bishop, and the space on each side of it has the outline of a face, because Bishop compares things. In the large picture it stands in clear water between the two inks. When two photos match, the inks run together around it. When they don’t, they stand apart. When the answer isn’t clear, both are gray and a yellow drop hangs between them.">
          <div className="grid gap-5 sm:grid-cols-3"><div className="flex h-60 items-center justify-center rounded-3xl ring-1 ring-line ring-inset"><Logo /></div><div className="flex h-60 items-center justify-center rounded-3xl ring-1 ring-line ring-inset"><Mark className="h-36" /></div><div className="on-deep flex h-60 items-center justify-center rounded-3xl bg-deep"><Mark className="h-36" /></div></div>
          <div className="relative mt-5 h-[26rem] overflow-hidden rounded-3xl ring-1 ring-line ring-inset"><Pool apart={says !== 'yes'} says={says === 'plain' ? 'plain' : 'both'} /></div>
          <div className="mt-5"><Segmented label="Answer" value={says} onChange={setSays} options={[['yes', 'Match'], ['no', 'No match'], ['plain', 'Unclear']]} /></div>
        </Part>
        <Part title="An engine at work" note="A thin line that passes over a photo means one thing: an engine is looking at it right now. The photo stays straight, sharp and still, and only the ink around it turns. It never holds up a result, and it stands still for people who prefer less motion. The small sign is two drops that go around each other, and a progress bar is a channel that fills.">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="relative h-96 overflow-hidden rounded-2xl"><img src={emptyRoom} alt="" className="size-full object-cover" /><Reading on={work} /></div>
            <div className="relative h-96 overflow-hidden rounded-2xl bg-white ring-1 ring-line ring-inset"><img src={letter} alt="" className="size-full object-cover" /><Reading on={work} /></div>
            <div className="relative h-96 rounded-2xl bg-tint"><div className="absolute inset-8"><Wave className={`size-full ${work ? 'opacity-0' : ''}`} /><Reading on={work} kind="voice" levels={levels} /></div></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6"><Button variant="outline" onClick={() => setWork(!work)}>{work ? 'Stop' : 'Start'}</Button>{work && <span className="flex items-center gap-3 text-lg font-semibold"><AtWork className="size-11" />Checking</span>}<div className="min-w-60 flex-1"><Progress at={far} on={work} /></div><input type="range" min={0} max={1} step={0.01} value={far} onChange={e => setFar(+e.target.value)} aria-label="How far" className="min-w-40 accent-strong" /></div>
        </Part>
        <Part title="Icons" note="One icon for each service, in the two inks. Jade is what someone brings, orchid is what the engine finds or changes, and where the lines cross they mix. They’re only seen next to the service’s name."><ul className="flex flex-wrap gap-x-8 gap-y-4">{connected.map(s => <li key={s.id} className="flex items-center gap-3"><ServiceIcon id={s.id} className="size-7" />{s.name.en}</li>)}</ul></Part>
        <Part title="Color" note="The site has a light and a dark mode, and these are the values of the one you’re in. Color never carries meaning alone: the words or the sign next to it always say it too."><ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{colors.map(([n, token, cls, use]) => <li key={n} className={`flex h-40 flex-col justify-end rounded-3xl p-5 ${cls}`}><b className="text-xl">{n}</b><span className="num">{value(token)}</span><span className="text-sm">{use}</span></li>)}</ul></Part>
        <Part title="Type" note="Ysabeau for headings: a sans serif with the bones of Garamond, so its strokes swell and thin out like a line of ink. Hanken Grotesk for everything else, with figures of equal width for scores. In usernames the small l has a tail, so it never looks like a capital I. Everything grows a little on wide screens."><div className="grid gap-4"><p className="say big">What do you need to check?</p><p className="say title">Likely the same person</p><p className="say mid">Content screening</p><p className="say name">Face matching</p><p className="num text-2xl">0.93</p><p className="text-lg">Lead text. Kemungkinan orang yang sama.</p><p>Body text. 0123456789. <span className="typed">Il1 and O0</span></p></div></Part>
        <Part title="Movement" note="Everything flows: it starts at once, slows down in the water and settles without swinging. A row or a list has one drop that stretches on its way to whatever someone points at. Between pages, a front of ink runs out from where someone pressed. Night falls the same way.">
          <Follow as="ul" hover rest plate="rounded-full bg-tint" className="flex w-fit">{['One', 'Another', 'The third'].map((n, i) => <li key={n}><button type="button" data-stop aria-current={i === 0 || undefined} className="min-h-10 rounded-full px-5">{n}</button></li>)}</Follow></Part>
        <Part title="Buttons" note="One main button per screen. Everything else is lighter. Only what can be pressed has round ends."><div className="flex flex-wrap items-center gap-3"><Button big>Main action</Button><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="light">Light</Button><Button variant="danger">Decline</Button><Button variant="quiet">Quiet</Button><Button disabled>Disabled</Button><span className="on-deep flex gap-3 rounded-3xl bg-deep p-4"><Button variant="light">Light</Button><Button variant="outline">Outline</Button></span></div></Part>
        <Part title="Fields" note="Labels stay visible. Errors say how to fix the problem."><div className="grid gap-6 lg:grid-cols-3"><TextField label="Display name" defaultValue="Sari Wulandari" /><TextField label="Username" defaultValue="S!" error="Someone with that username is already enrolled" /><SelectField label="Status" options={[['a', 'Active'], ['b', 'Turned off']]} /><DateField label="Last day" value={last} onChange={setLast} empty="No end date" /><div><Check checked={on} onChange={() => setOn(!on)}>Can sign in</Check><Switch on={on} note={on ? 'On' : 'Off'} onChange={() => setOn(!on)}>Everyone can use it</Switch></div><Segmented label="Example" value={seg} onChange={setSeg} options={[['a', 'One signature'], ['b', 'Many at once']]} /></div></Part>
        <Part title="Results and labels" note="A result is a sign and words, everywhere. A label has small corners, so nobody tries to press it."><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Badge tone="good">Match</Badge><Badge tone="alert">No match</Badge><Badge tone="warn">Unclear</Badge><Badge tone="bad">Service problem</Badge><Badge tone="info">Checking</Badge><Badge>Turned off</Badge><Tag>Signature extraction</Tag></div><div className="mt-7 grid gap-8 lg:grid-cols-2"><Working className="self-center" /><ScoreBar score={0.93} marks={[0.4, 0.7]} /></div></Part>
        <Part title="Messages" note="A list with nothing in it is only words in clear water. A page that isn’t there and a service someone can’t use have the bishop between two gray inks. Color comes with the services themselves."><div className="grid gap-5"><Empty title="No one matches that search" action={<Button>Clear search</Button>} /><Notice title="A smaller message">For anything else that needs a sentence and one button.</Notice></div></Part>
      </Page>
    </>
  )
}
