import { config } from '../../config'
import { asks, files, firstTour, readFirst, reads, says, ways } from '../../data/tour'
import { full, pathOf, serviceById, services, type Place, type Service, type ServiceId, type Text } from '../../data/services'
import { dict, type Key } from '../../i18n/dict'
import { pageShown, partOf, until, type PlaceId } from '../../lib/places'
import { waysFor } from '../../lib/quality'
import { useMe } from '../../session'
import { useLinks } from '../../Shell'
import { specs } from '../service/specs'
import { starts, ways as waysOf } from '../../data/ways'
import type { Act, Stop } from './guide'

/** The first tour, or the one of a page. */
export type TourId = 'welcome' | Place['id']

const word = (k: Key): Text => ({ en: dict[k][0], id: dict[k][1] })
const fill = (v: Text, n: number): Text => ({ en: v.en.replace('{n}', String(n)), id: v.id.replace('{n}', String(n)) })
const startOf = (id: Place['id']): Text => word(id === 'full-check' ? 'full_go' : starts[id] ?? 'runCheck')

const ready = () => { const b = partOf('start') as HTMLButtonElement | undefined; return !!b && !b.disabled }
const press = (place: PlaceId, label: Text, done: () => boolean, busy?: () => boolean): Act => ({ label, run: hand => hand.press(place), done, busy })
/** The page has what it needs for a check, or it's further than that. */
const given = () => ready() || !!partOf('stop') || !!partOf('answer')
const example = (): Act => press('example', word('useSample'), given)
const start = (id: Place['id']): Act => press('start', startOf(id), () => !!partOf('answer'), () => !!partOf('stop'))

/** The stops on the page of a service, from its file to its answer. `sends` is whether anything goes to an engine there. */
function check(s: Service, sends: boolean): Stop[] {
  const page = pathOf(s), pair = s.id === 'face-matching', stop = (at: PlaceId[], [title, body]: [Text, Text], more: Partial<Stop> = {}): Stop => ({ page, at, title, body, ...more })
  return [
    stop(['file', 'start', 'example'], files[pair ? 'two' : s.accepts[0]]!, { act: example() }),
    ...(s.id === 'face-search-external' ? [stop(['options'], says.category, { act: { label: { en: `Type “${category.en}”`, id: `Ketik “${category.id}”` }, run: hand => hand.type('options', category.en), done: () => !!partOf('options')?.querySelector('input')?.value.trim() } })] : []),
    ...(s.id === 'decision-model' ? [stop(['questions'], says.questions, { maybe: true })] : []),
    ...(s.id === 'image-cropper' ? [stop(['frame'], says.frame, { maybe: true })] : []),
    ...(config.engines[s.id] ? [stop(['options'], says.engine, { maybe: true })] : []),
    ...(s.id === 'voice-liveness' ? [stop(['options'], says.rate, { maybe: true })] : []),
    stop(['start'], startOf(s.id).en === dict.runCheck[0] || pair ? (sends ? says.start : says.startHere) : specs[s.id] ? says.startOther : says.startPlain, { act: start(s.id), ready: given }),
  ]
}
const category: Text = { en: config.searchCategories[0] ?? 'example', id: config.searchCategories[0] ?? 'contoh' }
/** Reading the answer. `first` is what the first tour says about any of them. */
const answer = (s: Service, first = false): Stop => { const { about, says: own } = reads[s.id] ?? { about: 'below', says: readFirst }, [title, body] = first ? readFirst : own; return { page: pathOf(s), at: about === 'below' ? ['answer', 'result'] : about === 'next' ? ['shown', 'answer', 'next'] : ['shown', 'answer'], title, body } }

/** Everything the tour can show this person. What they can't use isn't in it. */
export function useStops() {
  const me = useMe(), links = useLinks().filter(l => l.to !== '/docs'), mine = (id: ServiceId) => me.services.includes(id), sends = (s: Service) => s.runsIn === 'engine' || (s.id === 'image-quality-check' && Object.values(waysFor(me.services)).includes(true))
  /** Two minutes: finding a service, one check, and what else there is. */
  const welcome = (): Stop[] => {
    const s = serviceById(firstTour.find(mine) ?? firstTour.at(-1)!)!, page = pathOf(s), words = asks[s.id]!, stop = (at: PlaceId[], [title, body]: [Text, Text], more: Partial<Stop> = {}): Stop => ({ page, at, title, body, ...more }), locked = services.some(x => me.available.includes(x.id) && !mine(x.id))
    return [
      { ...stop(['search'], says.search), page: '/', act: { label: { en: `Type “${words.en}”`, id: `Ketik “${words.id}”` }, run: hand => hand.type('search', document.documentElement.lang === 'id' ? words.id : words.en), done: () => !!partOf('found') } },
      { ...stop(['found'], locked && config.features.accessRequests ? says.found : says.foundOpen), page: '/', act: { label: { en: `Open ${s.name.en}`, id: `Buka ${s.name.id}` }, run: async hand => { await until(() => partOf('found'), 600); await hand.press('found') }, done: () => pageShown() === page } },
      ...check(s, sends(s)).filter(x => !x.maybe),
      answer(s, true),
      stop(['guide'], says.guide),
      stop(['sheet'], says.sheet, { maybe: true }),
      stop(['all'], locked && config.features.accessRequests ? says.allLocked : says.all),
      ...(links.length ? [stop(['manage'], me.permissions.includes('review-requests') ? says.manageRequests : says.manage, { maybe: true })] : []),
      stop(['account'], says.account),
    ]
  }
  /** About a minute: what one service is for, one check with an example, and how to read it. */
  const service = (s: Service): Stop[] => {
    const page = pathOf(s), stop = (at: PlaceId[], [title, body]: [Text, Text], more: Partial<Stop> = {}): Stop => ({ page, at, title, body, ...more }), all = waysOf[s.id], other = all?.[1][0] as keyof typeof ways | undefined
    // An example is for the first way of working, so that's where it goes on.
    const one = (): Act => { const name = word(all![0][1]); return { label: { en: `Choose “${name.en}”`, id: `Pilih “${name.id}”` }, run: hand => hand.press('ways', 'button'), done: () => partOf('ways')?.querySelector('button')?.getAttribute('aria-pressed') === 'true' } }
    const first = [stop(['purpose'], [s.name, says.purpose[1]], { maybe: true }), ...(other ? [stop(['ways'], [ways[other][0], fill(ways[other][1], config.limits.batchFiles)], { act: one(), keep: true })] : [])]
    // Bulk checks and models have no example, so these two only say what's where.
    if (s.id === 'face-liveness') return [...first, stop(['file'], says.photos), stop(['guide'], says.guideFirst)]
    if (s.id === 'model-registry') return [stop(['add'], says.add), stop(['models'], says.models, { maybe: true }), stop(['guide'], says.guideFirst)]
    return [...first, ...check(s, sends(s)), answer(s), stop(['guide'], says.guide), stop(['again'], says.again)]
  }
  const whole = (): Stop[] => {
    const page = pathOf(full), stop = (at: PlaceId[], [title, body]: [Text, Text], more: Partial<Stop> = {}): Stop => ({ page, at, title, body, ...more })
    return [stop(['file', 'start', 'example'], says.whole, { act: example() }), stop(['start'], config.full.stops ? says.wholeStart : says.wholeStartAll, { act: start('full-check'), ready: given }), stop(['answer', 'board'], says.board), stop(['settings'], says.settings), stop(['sheet'], says.sheet, { maybe: true }), stop(['again'], says.again)]
  }
  return (id: TourId): Stop[] => (id === 'welcome' ? welcome() : id === 'full-check' ? whole() : service(serviceById(id)!))
}
