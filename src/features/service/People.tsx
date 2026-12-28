import { useState, type FormEvent, type ReactNode } from 'react'
import { ImagePlus, Trash2, UserPlus } from 'lucide-react'
import { ApiError, api, type ErrorCode, type Person, type PhotoEvent } from '../../api'
import { batchSamples } from '../../api/mock/demo'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useWork } from '../../lib/work'
import { Badge, Bar, Button, buttonClass, Dialog, Empty, Loadable, Pager, TextField, useLoad, useToast } from '../../ui'
import { FileLabel, Thumbs, useImages } from './inputs'
import { Head } from './Frame'

const { personPhotos, personTags, tagLength } = config.limits
const splitTags = (s: string) => [...new Set(s.split(',').map(x => x.trim()).filter(Boolean))]
const codeOf = (e: unknown): ErrorCode => (e instanceof ApiError ? e.code : 'unavailable')

function PersonForm({ person, onClose, onChanged }: { person: Person | null; onClose: () => void; onChanged: (message: string, close?: boolean) => void }) {
  const { t } = useI18n(), [ref, setRef] = useState(''), [description, setDescription] = useState(person?.description ?? ''), [tags, setTags] = useState(person?.tags.join(', ') ?? '')
  const [kept, setKept] = useState(person?.photos ?? []), images = useImages(personPhotos - kept.length), [progress, setProgress] = useState<Record<number, PhotoEvent>>({}), [busy, setBusy] = useState(false), [tried, setTried] = useState(false), [error, setError] = useState<ErrorCode | null>(null), [removing, setRemoving] = useState(false)
  const changed = !!ref || description !== (person?.description ?? '') || tags !== (person?.tags.join(', ') ?? '') || images.items.length > 0
  useWork(busy && 'changes')
  const list = splitTags(tags), tagError = list.length > personTags ? t('tooManyTags', { n: personTags }) : list.some(x => x.length > tagLength) ? t('tagTooLong', { n: tagLength }) : '', name = person ? person.description || person.ref : ''
  const attempt = async (work: () => Promise<void>) => { setBusy(true); setError(null); try { await work() } catch (e) { setError(codeOf(e)) } setBusy(false) }
  const submit = (e: FormEvent) => {
    e.preventDefault(); setTried(true)
    if (tagError || (!person && !images.items.length)) return
    attempt(async () => {
      const samples = images.items.map(x => x.sample), text = { description: description.trim(), tags: list }
      if (person) await api.updatePerson(person.ref, text)
      let ok = 0; setProgress({})
      if (samples.length) for await (const p of person ? api.addPhotos(person.ref, samples) : api.enrolPerson({ ref: ref.trim(), ...text }, samples)) { if (p.status === 'done') ok++; setProgress(m => ({ ...m, [p.index]: p })) }
      if (samples.length && !ok) { setError('noFace'); return }
      onChanged(samples.length > ok ? t('photosPartly', { ok, total: samples.length }) : t(person ? 'personSaved' : 'personAdded'), true)
    })
  }
  return (
    <Dialog side title={person ? t('editUser', { name }) : t('enrolPerson')} changed={changed && !busy} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        {person ? <p className="text-quiet">{person.ref}</p> : <TextField label={t('personRef')} hint={t('personRefHint')} maxLength={64} value={ref} onChange={e => { setRef(e.target.value); setError(null) }} error={error === 'personExists' ? t('e_personExists') : ''} />}
        <TextField label={t('description')} hint={t('personDescriptionHint')} maxLength={160} value={description} onChange={e => setDescription(e.target.value)} />
        <TextField label={t('tags')} hint={t('tagsHint', { n: personTags })} value={tags} onChange={e => setTags(e.target.value)} error={tagError} />
        <div><h3 className="mb-2 font-semibold">{t('photos', { n: kept.length + images.items.length, max: personPhotos })}</h3>
          {kept.length > 0 && <ul className="mb-3 grid grid-cols-3 gap-3">{kept.map((p, i) => <li key={p.id} className="relative"><img src={p.url} alt={t('photoOf', { name, n: i + 1 })} className="aspect-[4/5] w-full rounded-2xl object-cover" />{kept.length > 1 && <button type="button" disabled={busy} aria-label={`${t('remove')} ${t('photoOf', { name, n: i + 1 })}`} onClick={() => attempt(async () => { await api.removePhoto(person!.ref, p.id); setKept(k => k.filter(x => x.id !== p.id)); onChanged(t('photoRemoved')) })} className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-xl bg-paper shadow hover:bg-tint"><Trash2 size={18} /></button>}</li>)}</ul>}
          <Thumbs items={images.items} onRemove={images.remove} locked={busy} reading={i => busy && progress[i]?.status === 'working'} />
          {Object.values(progress).some(p => p.status === 'failed') && <ul className="mt-2 text-sm font-semibold text-danger">{Object.values(progress).flatMap(p => (p.status === 'failed' ? [<li key={p.index}>{images.items[p.index]?.sample.name}: {t(`e_${p.code}` as Key)}</li>] : []))}</ul>}
          {!busy && kept.length + images.items.length < personPhotos && <div className="mt-3 flex flex-wrap gap-3"><FileLabel kind="photo" multiple onFiles={images.take} label={t('addPhotos')} className={buttonClass('outline')}><ImagePlus size={18} aria-hidden="true" />{t('addPhotos')}</FileLabel>{!person && !images.items.length && config.demo && <Button variant="outline" onClick={() => images.add(batchSamples('face-detection').slice(5, 7))}>{t('useSample')}</Button>}</div>}
          <p className="mt-2 text-sm text-quiet">{t('photosHint')}</p>{images.note && <p role="alert" className="mt-1 font-semibold text-danger">{images.note}</p>}{tried && !person && !images.items.length && <p className="mt-1 font-semibold text-danger">{t('photoMissing')}</p>}
        </div>
        {error && error !== 'personExists' && <p role="alert" className="rounded-3xl bg-alarm p-4 font-semibold">{t(`e_${error}` as Key)}. {t(`e_${error}_body` as Key)}</p>}
        {person && (removing ? <div className="rounded-3xl bg-alarm p-5"><p className="font-semibold">{t('deletePersonAsk', { name })}</p><p>{t('deletePersonBody')}</p><div className="mt-4 flex flex-wrap gap-3"><Button variant="danger" disabled={busy} onClick={() => attempt(async () => { await api.deletePerson(person.ref); onChanged(t('personDeleted', { name }), true) })}>{t('deletePerson')}</Button><Button variant="outline" onClick={() => setRemoving(false)}>{t('keep')}</Button></div></div>
          : <Button variant="quiet" disabled={busy} className="self-start text-danger" onClick={() => setRemoving(true)}>{t('deletePerson')}</Button>)}
        <Bar><Button type="submit" disabled={busy}>{busy ? t('saving') : person ? t('save') : t('enrolPerson')}</Button><Button variant="outline" disabled={busy} onClick={onClose}>{t('cancel')}</Button></Bar>
      </form>
    </Dialog>
  )
}

/** Everyone the in-house face search can find. */
export function PeoplePanel({ service, top }: { service: Service; top: ReactNode }) {
  const { t, time } = useI18n(), toast = useToast(), [q, setQ] = useState({ search: '', page: 1 }), list = useLoad(() => api.listPeople(q), [q]), [editing, setEditing] = useState<Person | null | undefined>()
  return (
    <div className="flex flex-1 flex-col"><Head service={service} top={top} label="howItWorks" /><div className="leaf"><div className="wrap">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5"><h2 className="say mid">{t('people')}</h2><Button big data-ask="enroll-person" onClick={() => setEditing(null)}><UserPlus size={20} aria-hidden="true" />{t('enrolPerson')}</Button></div>
      <div className="mb-5 max-w-lg"><TextField type="search" data-ask="find-person" label={t('findPerson')} value={q.search} onChange={e => setQ({ search: e.target.value, page: 1 })} /></div>
      <Loadable state={list}>{list.data?.total === 0 ? <Empty title={t(q.search ? 'noPeople' : 'noPeopleYet')} action={q.search ? <Button onClick={() => setQ({ search: '', page: 1 })}>{t('clearSearch')}</Button> : undefined} /> : <>
        <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 min-[118.75rem]:grid-cols-4 ${list.busy ? 'opacity-50' : ''}`}>{list.data?.items.map(p => (
          <li key={p.ref} className="flex gap-4 card p-5">{p.photos[0] ? <img src={p.photos[0].url} alt="" className={`h-32 w-26 shrink-0 object-cover photo`} /> : <span className="photo h-32 w-26 shrink-0 bg-paper" />}
            <div className="flex min-w-0 flex-1 flex-col"><h3 className="text-lg leading-tight font-semibold break-words">{p.description || p.ref}</h3><p className="text-sm text-quiet">{p.description && <>{p.ref}, </>}{p.photos.length === 1 ? t('photoCount_one') : t('photoCount_many', { n: p.photos.length })}</p>{p.createdAt && <p className="text-sm text-quiet">{time(p.createdAt)}</p>}
              {p.tags.length > 0 && <p className="mt-2 mb-3 flex flex-wrap gap-1">{p.tags.slice(0, 3).map(x => <Badge key={x}>{x}</Badge>)}{p.tags.length > 3 && <Badge>+{p.tags.length - 3}</Badge>}</p>}<Button variant="outline" className="mt-auto translate-y-1 self-start" aria-label={t('editUser', { name: p.description || p.ref })} onClick={() => setEditing(p)}>{t('edit')}</Button></div></li>
        ))}</ul><Pager page={list.data?.page ?? 1} pageSize={list.data?.pageSize ?? 12} total={list.data?.total ?? 0} onPage={page => setQ(x => ({ ...x, page }))} /></>}</Loadable>
      {editing !== undefined && <PersonForm person={editing} onClose={() => setEditing(undefined)} onChanged={(m, close) => { toast(m); list.reload(); if (close) setEditing(undefined) }} />}
    </div></div></div>
  )
}
