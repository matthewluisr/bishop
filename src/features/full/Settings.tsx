import { useState, type FormEvent, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { config } from '../../config'
import { serviceById } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { waysFor } from '../../lib/quality'
import { useMe } from '../../session'
import { Bar, Button, Cancel, Dialog, SelectField, Switch, TextField } from '../../ui'
import type { Plan } from './chain'

const { full, engines } = config
/** How the full check works unless someone changes it. `ask` is for people who can use the decision model. */
export const standard = (lang: 'en' | 'id', ask: boolean): Plan => ({ quality: ask ? 'ask' : 'measure', questions: full.questions.map(q => q[lang]), gets: { ...full.gets }, engines: Object.fromEntries((['spoof-detection', 'face-matching'] as const).map(id => [id, engines[id]?.[0][0]])), stops: full.stops })

/** Changes take effect together, because what was found with other settings says nothing about these. */
export function Settings({ plan, onSave, onClose }: { plan: Plan; onSave: (p: Plan) => void; onClose: () => void }) {
  const { t, tx, lang } = useI18n(), me = useMe(), [draft, setDraft] = useState(plan), [tried, setTried] = useState(false), set = (p: Partial<Plan>) => setDraft(d => ({ ...d, ...p }))
  const same = (a: Plan, b: Plan) => JSON.stringify(a) === JSON.stringify(b), asks = me.services.includes('decision-model'), usual = standard(lang, waysFor(me.services).ask), ask = draft.quality === 'ask', empty = draft.questions.map(q => !q.trim())
  const save = (e: FormEvent) => { e.preventDefault(); setTried(true); if (!ask || !empty.includes(true)) onSave({ ...draft, questions: draft.questions.map(q => q.trim()) }) }
  const part = (title: Key, inside: ReactNode) => <fieldset className="grid gap-3"><legend className="mb-3 text-lg font-semibold">{t(title)}</legend>{inside}</fieldset>
  const way = (id: Plan['quality'], open = true) => <label className={`flex items-start gap-4 rounded-2xl px-4 py-3 ring-inset ${draft.quality === id ? 'bg-tint ring-2 ring-strong' : 'ring-1 ring-line'} ${open ? 'cursor-pointer hover:ring-quiet' : 'text-quiet'}`}><input type="radio" name="quality" disabled={!open} checked={draft.quality === id} onChange={() => set({ quality: id })} className="tick mt-0.5" /><span><b className="block">{t(`full_${id}`)}</b>{t(open ? `full_${id}_body` : 'full_ask_none')}</span></label>
  const gets = (step: keyof Plan['gets'], name: string, hint?: Key) => <SelectField key={step} label={name} hint={hint && t(hint)} value={draft.gets[step]} onChange={e => set({ gets: { ...draft.gets, [step]: e.target.value as 'face' | 'photo' } })} options={[['face', t('full_face')], ['photo', t('full_photo')]]} />
  const engine = (id: 'spoof-detection' | 'face-matching') => engines[id] && <SelectField key={id} label={tx(serviceById(id)!.name)} value={draft.engines[id]} onChange={e => set({ engines: { ...draft.engines, [id]: e.target.value } })} options={engines[id].map(([v, name]) => [v, tx(name)] as [string, string])} />
  return (
    <Dialog side title={t('full_settings')} changed={!same(draft, plan)} onClose={onClose}>
      <form onSubmit={save} noValidate className="flex flex-1 flex-col gap-9">
        {part('full_quality', <>
          {way('ask', asks)}
          {ask && <div className="fade grid gap-4 rounded-2xl bg-tint p-5"><p className="text-quiet">{t('full_yesGood')}</p>
            {draft.questions.map((q, i) => <div key={i} className="flex items-end gap-2"><div className="min-w-0 flex-1"><TextField label={t('questionN', { n: i + 1 })} maxLength={500} value={q} onChange={e => set({ questions: draft.questions.map((x, n) => (n === i ? e.target.value : x)) })} error={tried && empty[i] ? t('questionMissing') : ''} /></div>{draft.questions.length > 1 && <button type="button" aria-label={t('removeQuestion', { n: i + 1 })} title={t('removeQuestion', { n: i + 1 })} onClick={() => set({ questions: draft.questions.filter((_, n) => n !== i) })} className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-paper"><Trash2 size={18} aria-hidden="true" /></button>}</div>)}
            {draft.questions.length < full.mostQuestions && <Button variant="light" className="justify-self-start" onClick={() => { setTried(false); set({ questions: [...draft.questions, ''] }) }}><Plus size={18} aria-hidden="true" />{t('addQuestion')}</Button>}</div>}
          {way('measure')}
        </>)}
        {part('full_gets', <>{gets('quality', t('full_quality'))}{gets('live', t('full_live'), 'full_gets_live')}{gets('match', t('full_match'))}</>)}
        {part('full_engines', <>{engine('spoof-detection')}{engine('face-matching')}</>)}
        <Switch on={draft.stops} note={t(draft.stops ? 'on' : 'off')} onChange={() => set({ stops: !draft.stops })}>{t('full_stops')}</Switch>
        {!same(draft, usual) && <Button variant="quiet" className="self-start" onClick={() => setDraft(usual)}>{t('full_standard')}</Button>}
        <Bar><Button type="submit">{t('full_use')}</Button><Cancel /></Bar>
      </form>
    </Dialog>
  )
}
