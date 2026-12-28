import { useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import type { ToolCall } from '../../api'
import { config } from '../../config'
import { serviceById, services, type Lang, type Service, type ServiceId } from '../../data/services'
import { useI18n } from '../../i18n'
import { useLeaving } from '../../leaving'
import { wish } from '../../lib/asked'
import { rank } from '../../lib/match'
import { setMode, useMode } from '../../lib/mode'
import { calm } from '../../lib/motion'
import { setStill, useStill } from '../../lib/still'
import { useMe } from '../../session'
import { useAccess } from '../catalog/find'
import { choose, drawn, linkTo, pageShown, partOf, partsHere, pause, placeFrom, placeNamed, tidy, type, until } from './page'
import { always, areas, called, optionsOf, outcomes, pageAt, pages, places, settings, type Page, type PlaceId } from './places'
import type { Pointer } from './Pointer'
import { dropsAt } from './words'

/** What came of an action. `text` goes back to the language model in English, and `line` is what the person reads. */
export interface Done { ok: boolean; text: string; line?: string; undo?: () => void; /** Where they came from, to go back to. */ from?: string; at?: string; point?: { place: PlaceId; note: string }; /** They didn't want to leave the page, so what came after that makes no sense. */ stayed?: true }
const no = (text: string): Done => ({ ok: false, text })
/** Which administrators can open a page. */
const only = { 'manage-users': 'Only super administrators can open it, because they manage users.', 'review-requests': 'Only administrators who decide on access requests can open it.', 'view-activity': 'Only administrators who can see the activity log can open it.' }
const TOOK = 'The person did something on the page themselves, so this wasn’t done. Leave it to them.'

/**
 * Does what the assistant asks, on the page itself: it moves the pointer to the real button and uses that. Every action is checked here first,
 * against the lists in `places.ts` and against what this person may do, because a language model can ask for anything.
 */
export function useHands(pointer: Pointer, onAsk: (s: Service) => void) {
  const { t, tx, lang, setLang } = useI18n(), me = useMe(), access = useAccess(), go = useNavigate(), { leave } = useLeaving(), mode = useMode(), still = useStill()
  // An action can take longer than one picture of the page, so it always reads the latest.
  const now = useRef({ t, tx, lang, me, access, mode, still, onAsk })
  now.current = { t, tx, lang, me, access, mode, still, onAsk }
  return useMemo(() => {
    const it = () => now.current, open = (s: Service) => it().access(s)
    const list = () => { const here = partsHere().filter(p => !always.includes(p)); return here.length ? `On the page now: ${here.join(', ')}.` : 'There’s nothing in particular to point at on this page.' }
    /** What usually comes next on the page of a service. Said here because a model is likelier to do what it has just read. */
    const onward = () => {
      const id = pageAt(pageShown())?.id, s = id && serviceById(id)
      if (!s) return partsHere().some(p => !always.includes(p)) ? ' Next: if they want to do something here, call point_to for it.' : ''
      const many = optionsOf(s.id).find(o => o.value === 'many' || o.value === 'pairs')
      return !partOf('file') ? '' : many && optionNow('ways') !== many.value ? ` Next: if they have many files, call choose_option ${many.id}. If not, call point_to for file, unless they asked about something else here.` : ' Next: call point_to for file, unless they asked about something else here.'
    }
    /** While Bishop asks someone whether they want to leave their work, what they press there is an answer, not a way of taking over. */
    const busy = { asking: false }

    async function visit(to: string, on: () => boolean): Promise<'there' | 'stayed' | 'took'> {
      if (pageShown() === to) return 'there'
      const link = linkTo(to)
      if (link) await pointer.press(link)
      if (!on()) return 'took'
      busy.asking = true
      const went = await new Promise<boolean>(ok => leave(() => { go(to); ok(true) }, () => ok(false)))
      busy.asking = false
      if (!went) return 'stayed'
      await until(() => pageShown() === to, 3000); await pause(40); await drawn()
      return 'there'
    }
    const stopped = (r: 'stayed' | 'took'): Done => (r === 'took' ? no(TOOK) : { ...no('Bishop asked whether they wanted to leave work on this page that isn’t saved anywhere, and they chose to stay.'), line: it().t('as_stayed'), stayed: true })
    /** The pages someone can open, and why not for the others. */
    function check(v: unknown): Page | string {
      const id = tidy(v), page = pages.find(p => p.id === id) ?? pages.find(p => Object.values(p.name).some(n => tidy(n) === id))
      if (!page) return `There’s no page called “${String(v)}”.`
      if (page.need && !it().me.permissions.includes(page.need)) return `This person can’t open “${tx2(page)}”. ${only[page.need]}`
      if (serviceById(page.id) && !it().me.available.includes(page.id as ServiceId)) return `“${tx2(page)}” is turned off for everyone right now. An administrator did that.`
      return page
    }
    const tx2 = (p: Page) => p.name[it().lang]
    /** Said about a service that opens, but that this person can't use. */
    const locked = (s: Service) => { const a = open(s); return a.open ? '' : a.pending ? ' They can’t use it yet: they’ve already asked for access and are waiting for a decision.' : a.can ? ' They can’t use it yet. They can ask for access with request-access.' : ' They can’t use it, and asking for access is turned off. They have to ask an administrator.' }

    async function openPage(v: unknown, on: () => boolean): Promise<Done> {
      const page = check(v)
      if (typeof page === 'string') return no(page)
      const from = pageShown(), s = serviceById(page.id), more = s ? locked(s) : ''
      if (from === page.to) return { ok: true, text: `“${tx2(page)}” is already open.${more} ${list()}${onward()}` }
      const r = await visit(page.to, on)
      if (r !== 'there') return stopped(r)
      await until(() => page.places.some(p => partOf(p)) || partOf('request-access'), page.places.length ? 1200 : 0)
      return { ok: true, text: `Opened “${tx2(page)}”.${more} ${list()}${onward()}`, line: it().t('as_opened', { page: tx2(page) }), from, at: page.to }
    }

    const does: Record<string, (input: Record<string, unknown>, on: () => boolean) => Promise<Done>> = {
      open_page: ({ page }, on) => openPage(page, on),

      async open_guide({ service }, on) {
        const page = check(service), s = typeof page === 'string' ? undefined : serviceById(page.id)
        if (!s) return no(typeof page === 'string' ? page : 'That’s not a service. Use open_page.')
        const name = it().tx(s.name), button = pageShown() === `/s/${s.id}` && partOf('how-it-works')
        if (button) { await pointer.press(button); if (!on()) return no(TOOK); button.click(); return { ok: true, text: `Opened the guide to “${name}” beside the page.`, line: it().t('as_guide', { service: name }) } }
        const from = pageShown(), r = await visit(`/docs/${s.id}`, on)
        return r === 'there' ? { ok: true, text: `Opened the documentation about “${name}”.`, line: it().t('as_guide', { service: name }), from, at: `/docs/${s.id}` } : stopped(r)
      },

      async point_to({ place, note }, on) {
        const id = placeFrom(place)
        if (!id) return no(`There’s nothing called “${String(place)}” to point at. ${list()}`)
        await until(() => partOf(id) || !on(), 900)
        if (!on()) return no(TOOK)
        if (!partOf(id)) {
          const page = pageAt(pageShown()), elsewhere = pages.filter(p => p.places.includes(id) && !serviceById(p.id)).map(p => p.id)
          return no(`“${id}” isn’t on the page now. ${page?.after.includes(id) ? 'It comes with the answer, after a check. ' : elsewhere.length && !(page && elsewhere.includes(page.id)) ? `It’s on: ${elsewhere.join(', ')}. ` : ''}${list()}`)
        }
        const said = typeof note === 'string' ? note.replace(/\*\*/g, '').trim() : '', text = said && said.length <= 180 ? said : it().tx(places[id][1])
        if (!(await pointer.show({ place: id, note: text }, on))) return no(TOOK)
        return { ok: true, text: `Pointing at ${id}.`, point: { place: id, note: text } }
      },

      async change_setting({ to }, on) {
        const id = settings.find(s => s === tidy(to))
        if (!id) return no(`There’s no setting called “${String(to)}”. There’s: ${settings.join(', ')}.`)
        const press = async (place: PlaceId, part = '') => { const el = partOf(place), target = part ? el?.querySelector<HTMLElement>(part) : el; if (target) await pointer.press(target) }
        if (id === 'light-mode' || id === 'dark-mode') {
          const next = id === 'dark-mode' ? 'dark' : 'light', was = it().mode
          if (was === next) return { ok: true, text: `It’s already in ${next} mode.` }
          await press('light-or-dark'); if (!on()) return no(TOOK)
          setMode(next); await until(() => it().mode === next)
          return { ok: true, text: `Switched to ${next} mode.`, line: it().t(next === 'dark' ? 'as_dark' : 'as_light'), undo: () => setMode(was) }
        }
        if (id === 'english' || id === 'indonesian') {
          const next: Lang = id === 'english' ? 'en' : 'id', was = it().lang
          if (was === next) return { ok: true, text: `The site is already in ${id === 'english' ? 'English' : 'Indonesian'}.` }
          await press('language', `:nth-child(${next === 'id' ? 1 : 2})`); if (!on()) return no(TOOK)
          setLang(next)
          await until(() => it().lang === next)
          return { ok: true, text: `Switched the site to ${id === 'english' ? 'English' : 'Indonesian'}. The names of pages and buttons are in that language now.`, line: it().t(next === 'en' ? 'as_english' : 'as_indonesian'), undo: () => setLang(was) }
        }
        const next = id === 'stop-picture', was = it().still
        if (calm()) return { ok: true, text: 'This person’s computer asks for less movement, so the picture doesn’t move anyway.' }
        if (was === next) return { ok: true, text: `The picture on the start page is already ${next ? 'standing still' : 'moving'}.` }
        await press('picture'); if (!on()) return no(TOOK)
        setStill(next)
        return { ok: true, text: next ? 'The picture on the start page stands still now.' : 'The picture on the start page moves again.', line: it().t(next ? 'as_still' : 'as_moving'), undo: () => setStill(was) }
      },

      async choose_option({ option }, on) {
        const page = pageAt(pageShown()), s = page && serviceById(page.id)
        if (!s) return no('This isn’t the page of a service. Open that first.')
        const options = optionsOf(s.id), id = tidy(option), o = options.find(x => x.id === id) ?? options.find(x => Object.values(x.name).some(n => tidy(n) === id))
        if (!o) return no(options.length ? `This service doesn’t have “${String(option)}”. It has: ${options.map(x => x.id).join(', ')}.` : 'This service has nothing to choose.')
        const name = it().tx(o.name), done = { ok: true, text: `Chose “${name}”.`, line: it().t('as_chose', { name }) }
        await until(() => partOf(o.on), 900)
        const part = partOf(o.on), before = optionNow(o.on)
        if (!part) return no(`That can’t be chosen now.${o.on === 'engine' && s.id !== 'face-matching' ? '' : ' It may come after the file, or be too late because the check has begun.'} ${list()}`)
        if (before === o.value) return { ok: true, text: `“${name}” was already chosen. ${list()}` }
        const target = o.on === 'ways' ? part.querySelector<HTMLElement>(`[data-option="${o.value}"]`)! : part
        await pointer.press(target); if (!on()) return no(TOOK)
        if (o.on === 'engine') { choose(part as HTMLSelectElement, o.value); return done }
        // Another way of working can ask first, just like another page.
        busy.asking = true; target.click()
        const asked = () => document.querySelector('dialog:modal'), chosen = await until(() => optionNow('ways') === o.value || asked(), 1500)
        if (asked()) await until(() => !asked(), 120_000)
        busy.asking = false
        await drawn()
        if (!chosen || optionNow('ways') !== o.value) return stopped('stayed')
        await until(() => partOf('file') || partOf('enroll-person'), 600)
        return { ...done, text: `${done.text} ${list()}${onward()}` }
      },

      async search_services({ words }, on) {
        const text = String(words ?? '').trim().slice(0, 60), from = pageShown()
        if (!text) return no('There’s nothing to search for.')
        const r = await visit('/', on)
        if (r !== 'there') return stopped(r)
        await until(() => partOf('search'))
        const box = partOf('search'), field = box?.querySelector('input')
        if (!field) return no('The search isn’t on the page.')
        scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); await until(() => scrollY < 5, 600)
        await pointer.press(box!); if (!on()) return no(TOOK)
        await type(field, text, on)
        const found = rank(text, services.filter(s => it().me.available.includes(s.id)), it().lang).map(x => called(x.s.id))
        return { ok: true, text: found.length ? `Typed “${text}” into the search. The list shows: ${found.slice(0, 5).join(', ')}.` : `Typed “${text}” into the search, but no service fits. Try other words.`, line: it().t('as_searched', { words: text }), ...(from !== '/' && { from, at: '/' }) }
      },

      async filter_activity(input, on) {
        const page = check('activity-log')
        if (typeof page === 'string') return no(page)
        const one = (v: unknown, all: readonly string[]) => { const x = tidy(v); return !x || x === 'any' || x === 'all' ? '' : all.includes(x) ? x : null }, day = (v: unknown) => { const x = String(v ?? '').trim(); return !x ? '' : /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : null }
        const f = { area: one(input.area, areas), outcome: one(input.outcome, outcomes), from: day(input.from), to: day(input.to), search: String(input.person ?? '').trim().slice(0, 80) }
        const wrong = (Object.keys(f) as (keyof typeof f)[]).filter(k => f[k] === null)
        if (wrong.length) return no(`These weren’t understood: ${wrong.join(', ')}. Dates are YYYY-MM-DD, areas are ${areas.join(', ')}, and outcomes ${outcomes.join(', ')}.`)
        if (f.from && f.to && f.from > f.to) return no('The first day has to come before the last one.')
        const from = pageShown(), r = await visit(page.to, on)
        if (r !== 'there') return stopped(r)
        await until(() => partOf('activity-filters'))
        const part = partOf('activity-filters')
        if (part) await pointer.press(part)
        if (!on()) return no(TOOK)
        wish('filters', f as Record<string, string>)
        const set = Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${k === 'search' ? 'person' : k} ${v}`)
        return { ok: true, text: `The activity log is open${set.length ? ` and shows only: ${set.join(', ')}` : ', without filters'}. You can’t see what’s in it.`, line: it().t('as_filtered'), ...(from !== page.to && { from, at: page.to }) }
      },

      async ask_for_access({ service }, on) {
        const page = check(service), s = typeof page === 'string' ? undefined : serviceById(page.id)
        if (!s) return no(typeof page === 'string' ? page : 'That’s not a service.')
        const a = open(s), name = it().tx(s.name)
        if (a.open) return no(`They can already use “${name}”. Open it with open_page.`)
        if (a.pending) return { ok: true, text: `They’ve already asked for access to “${name}” and are waiting for a decision.` }
        if (!config.features.accessRequests) return no('Asking for access is turned off here. They have to ask an administrator.')
        const button = pageShown() === `/s/${s.id}` && partOf('request-access')
        if (button) await pointer.press(button)
        if (!on()) return no(TOOK)
        it().onAsk(s)
        return { ok: true, text: `Opened the form to ask for access to “${name}”. They fill it in and send it themselves.`, line: it().t('as_asking', { service: name }) }
      },
    }
    /** Does one thing. `on` turns false as soon as the person takes over. */
    const act = async (call: ToolCall, on: () => boolean): Promise<Done> => {
      const how = does[tidy(call.name).replace(/-/g, '_')]
      if (!how) return no(`There’s no tool called “${call.name}”.`)
      try { return await how(call.input ?? {}, on) } catch { return no('That didn’t work.') }
    }
    /**
     * Shows what comes next when the model has pointed at nothing, so that this never depends on the model: where the file goes, if it has just
     * opened a service, and otherwise the first thing on the page that its answer names in bold.
     */
    const next = async (moved: boolean, said: string, on: () => boolean): Promise<Done[]> => {
      const s = serviceById(pageAt(pageShown())?.id ?? ''), done: Done[] = []
      const named = [...said.matchAll(/\*\*([^*]+)\*\*/g)].map(m => placeNamed(m[1].replace(/[.,:;!?]+$/, ''))).find(p => p && partOf(p.place))
      for (const { place, note } of moved && s && partOf('file') && !partOf('answer') ? dropsAt(s.id, optionNow('ways')) : named ? [named] : []) {
        const d = await act({ id: '', name: 'point_to', input: { place, note: note && it().tx(note) } }, on)
        if (!d.ok) break
        done.push(d)
      }
      return done
    }
    return { act, next, asking: () => busy.asking, open: (id: string) => openPage(id, () => true) }
  }, [pointer, leave, go, setLang])
}
/** Which way of working, or which engine, is chosen now. */
const optionNow = (on: 'ways' | 'engine') => { const el = partOf(on); return on === 'engine' ? (el as HTMLSelectElement | undefined)?.value : el?.querySelector<HTMLElement>('[aria-pressed="true"]')?.dataset.option }
