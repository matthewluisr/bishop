import { useState, type ReactNode } from 'react'
import type { Scene } from '../../art/plates'
import { letter, portraits } from '../../art/samples'
import { categories, connected } from '../../data/services'
import { useMode } from '../../lib/mode'
import { Progress } from '../service/Board'
import { Badge, Button, Check, DateField, Empty, Follow, Logo, Mark, Notice, ScoreBar, Segmented, SelectField, Sign, Tag, TextField, Working } from '../../ui'
import { Engraved } from '../../ui/Engraved'
import { FLAT, PARTED, Picture, Print, RISEN } from '../../ui/Picture'
import { AtWork, Reading, Wave } from '../../ui/Reading'
import { ServiceIcon } from '../../ui/ServiceIcon'
import { Page, PageHead } from '../../Shell'

/** Reference for the team, in English only. Reached from the Demo panel. */
const colors: [string, string, string, string][] = [
  ['Paper', '--paper', 'bg-paper ring-1 ring-line ring-inset', 'Pages, fields and dialogs'], ['Tint', '--tint', 'bg-tint', 'Cards and quiet areas'], ['Strong', '--strong', 'bg-strong text-ground', 'Main buttons, strongest lines'], ['Black', '--rind', 'on-rind bg-rind', 'The camera, and a bar over a page'],
  ['Marker', '--marker', 'bg-marker', 'Only for “a person needs to look at this”'], ['Yes', '--yes', 'bg-yes text-ground', 'Match, real, original'], ['No', '--no', 'bg-no text-ground', 'No match, copy, edited'], ['Alarm', '--alarm', 'bg-alarm', 'Errors and deleting'],
]
/** What a token holds right now. */
const value = (token: string) => getComputedStyle(document.documentElement).getPropertyValue(token).trim()
const Part = ({ title, children, note }: { title: string; children: ReactNode; note: string }) => <section className="mb-20"><h2 className="say mid">{title}</h2><p className="mt-3 mb-7 max-w-[68ch] text-lg text-quiet">{note}</p>{children}</section>
type Answer = 'yes' | 'nothing' | 'look' | 'no'
const inks: [string, string][] = [['--ink-left', 'Violet'], ['--ink-middle', 'Wine'], ['--ink-turn', 'Brick'], ['--ink-right', 'Ochre'], ['--ink-deep', 'The bishop'], ['--ink-dull', 'Nothing decided yet']]
/** A made-up recording. */
const levels = Array.from({ length: 56 }, (_, i) => Math.max(0.06, Math.abs(Math.sin(i * 0.47) * Math.sin(i * 0.13 + 0.5)) * (0.65 + 0.35 * Math.sin(i * 2.1))))

export function DesignPage() {
  const [seg, setSeg] = useState<'a' | 'b'>('a'), [on, setOn] = useState(true), [says, setSays] = useState<Answer>('yes'), [work, setWork] = useState(true), [turn, setTurn] = useState(0), [last, setLast] = useState('')
  useMode() // Reads the colors again after a change.
  return (
    <>
      <PageHead title="Design system" lead="The parts every Bishop page is made from." />
      <Page>
        <Part title="Pictures made of lines" note="The site is printed the way banknotes are. One field of fine lines runs over the whole page, and nothing in it is drawn as a shape: the bishop shows only because the lines go over it and swell in its shade, and around it they part, as water does around a stone. The ink changes from left to right. Point at a picture on the start page, and the pointer is a loupe: some of the lines are words. In the dark it’s under a lamp, and lines light up around the bishop that nobody saw before.">
          <div className="grid gap-5 lg:grid-cols-[3fr_2fr]"><div className="relative min-h-[34rem]"><Print /></div><ul className="grid content-center gap-5">{inks.map(([token, name]) => <li key={token} className="grid grid-cols-[6rem_1fr_auto] items-center gap-4 border-t border-line pt-4"><i className="h-1.5" style={{ background: `var(${token})` }} /><b className="font-semibold">{name}</b><span className="num text-quiet">{value(token)}</span></li>)}</ul></div>
          <ul className="mt-8 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{[...categories.map(c => [c.id, c.name.en] as [Scene, string]), ['manage', 'Manage'] as [Scene, string]].map(([id, name]) => <li key={id}><div className="relative aspect-square"><Print scene={id} room={0.92} /></div><p className="label mt-3">{name}</p></li>)}</ul></Part>
        <Part title="The bishop" note="The logo is two faces looking at each other, and the space between them is a chess bishop. The faces are only ever that outline: no picture shows a face or a part of one, and photos of people appear only where someone checks them. Where two photos are compared, the lines are calm and gray until there’s an answer. For the same person they part, the bishop rises between the photos and the ink turns violet. For two people it turns red, and the bishop’s place stays empty. When the answer isn’t clear, the lines stay gray and the bishop’s place turns yellow.">
          <div data-clear="left right up" className="grid gap-5 sm:grid-cols-3"><div className="card flex h-60 items-center justify-center"><Logo /></div><div className="card flex h-60 items-center justify-center"><Mark className="h-36" /></div><div className="on-rind flex h-60 items-center justify-center rounded-3xl bg-rind"><Mark className="h-36" /></div></div>
          <div className="relative -mx-(--gutter) mt-5 h-[30rem]"><Picture up={says === 'yes' ? RISEN : says === 'nothing' ? FLAT : PARTED} gray={says === 'nothing' || says === 'look'} answer={says === 'nothing' ? undefined : says} className="top-0 left-1/2 h-[36rem]" /></div>
          <div className="mt-24"><Segmented label="Answer" value={says} onChange={setSays} options={[['nothing', 'Nothing yet'], ['yes', 'Yes'], ['look', 'Unclear'], ['no', 'No']]} /></div>
        </Part>
        <Part title="An engine at work" note="Lines that run mean one thing: an engine is working right now. A fine double line passes over the photo and leaves it as it is, and a recording runs past the engine as waves. The lines never hold up a result, and they stand still for people who prefer less motion. The small sign is five lines that swell one after another.">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="relative h-96 overflow-hidden rounded-lg"><img src={portraits.sariId} alt="" className="size-full object-cover" /><Reading on={work} /></div>
            <div className="relative h-96 overflow-hidden rounded-lg bg-white ring-1 ring-line ring-inset"><img src={letter} alt="" className="size-full object-cover" /><Reading on={work} /></div>
            <div className="card relative h-96"><div className="absolute inset-8 text-strong"><Wave levels={levels} className={`size-full ${work ? 'opacity-0' : ''}`} /><Reading on={work} kind="voice" levels={levels} /></div></div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-6"><Button variant="outline" onClick={() => setWork(!work)}>{work ? 'Stop' : 'Start'}</Button>{work && <span className="flex items-center gap-3 text-lg font-semibold"><AtWork className="size-11" />Checking</span>}<div className="min-w-60 flex-1"><Progress at={0.7} on={work} /></div></div>
        </Part>
        <Part title="Icons" note="One icon for each service, in two fine lines that run side by side, printed in all the inks. They’re only seen next to the service’s name."><ul className="flex flex-wrap gap-x-8 gap-y-4">{connected.map(s => <li key={s.id} className="flex items-center gap-3"><ServiceIcon id={s.id} className="size-9" />{s.name.en}</li>)}</ul></Part>
        <Part title="Color" note="The site has a light and a dark mode, and these are the values of the one you’re in. Color never carries meaning alone: the words or the sign next to it always say it too."><ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">{colors.map(([n, token, cls, use]) => <li key={n} className={`flex h-40 flex-col justify-end rounded-3xl p-5 ${cls}`}><b className="text-xl">{n}</b><span className="num">{value(token)}</span><span className="text-sm">{use}</span></li>)}</ul></Part>
        <Part title="Type" note="Marcellus SC for headings, in small capitals like those a burin leaves in copper, and with the digits of the next one. Hanken Grotesk for everything people read, and in small capitals for the label over a value. Azeret Mono for the numbers that come out of an engine. Usernames are in it too, because a capital I and a small l look different there. Everything grows a little on wide screens."><div className="grid gap-4"><p className="label">Most used</p><p className="say big">What do you need to check?</p><p className="say title">Likely the same person</p><p className="say mid">Content screening</p><p className="say name">Face matching</p><p className="num text-2xl">0.93</p><p className="text-lg">Lead text. Kemungkinan orang yang sama.</p><p>Body text. 0123456789. <span className="typed">Il1 and O0</span></p></div></Part>
        <Part title="Movement" note="A list has one frame of double rules, and it glides to whatever someone points at. A greeting and the headline after signing in are engraved: fine lines swell until the letters are full. What passes under the top bar goes out of focus. The slow drift of the lines is only decoration, and a button in the corner stops it. From page to page the lines close in a ring that goes out from where someone clicked, and a service’s name rides on it to its new place.">
          <Follow as="ul" hover rest className="flex w-fit">{['One', 'Another', 'The third'].map((n, i) => <li key={n}><button type="button" data-stop aria-current={i === 0 || undefined} className="min-h-10 rounded-xl px-5">{n}</button></li>)}</Follow>
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3"><p key={turn} className="say title"><Engraved>Welcome, Sari</Engraved></p><Button variant="outline" onClick={() => setTurn(turn + 1)}>Again</Button></div></Part>
        <Part title="Buttons" note="One main button per screen. Everything else is lighter. A second line shows inside the edge of whatever someone points at."><div className="flex flex-wrap items-center gap-3"><Button big>Main action</Button><Button>Primary</Button><Button variant="outline">Outline</Button><Button variant="light">Light</Button><Button variant="danger">Decline</Button><Button variant="quiet">Quiet</Button><Button disabled>Disabled</Button><span className="on-rind flex gap-3 rounded-3xl bg-rind p-4"><Button variant="light">Light</Button><Button variant="outline">Outline</Button></span></div></Part>
        <Part title="Fields" note="Labels stay visible. Errors say how to fix the problem."><div className="grid gap-6 lg:grid-cols-3"><TextField label="Display name" defaultValue="Sari Wulandari" /><TextField label="Username" defaultValue="S!" error="Someone with that username is already enrolled" /><SelectField label="Status" options={[['a', 'Active'], ['b', 'Turned off']]} /><DateField label="Last day" value={last} onChange={setLast} empty="No end date" /><Check checked={on} onChange={() => setOn(!on)}>Can sign in</Check><Segmented label="Example" value={seg} onChange={setSeg} options={[['a', 'One signature'], ['b', 'Many at once']]} /></div></Part>
        <Part title="Results and labels" note="A result is a sign and words, everywhere. The sign of an answer stands on a small rosette. A label has no edge, so nobody tries to press it."><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><Sign tone="good" drawn className="mx-2 size-11" /><Badge tone="good">Match</Badge><Badge tone="alert">No match</Badge><Badge tone="warn">Unclear</Badge><Badge tone="bad">Service problem</Badge><Badge tone="info">Checking</Badge><Badge>Turned off</Badge><Tag>Signature extraction</Tag></div><div className="mt-7 grid gap-8 lg:grid-cols-2"><Working className="self-center" /><ScoreBar score={0.93} marks={[0.4, 0.7]} /></div></Part>
        <Part title="Messages" note="A list with nothing in it, a page that isn’t there and a service someone can’t use have the same picture in gray, and it stands still. Color comes with the services themselves."><div className="grid gap-5"><Empty title="No one matches that search" action={<Button>Clear search</Button>} /><Notice title="A smaller message">For anything else that needs a sentence and one button.</Notice></div></Part>
      </Page>
    </>
  )
}
