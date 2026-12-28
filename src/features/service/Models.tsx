import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ChevronDown, Download, FilePlus2, Plus, X } from 'lucide-react'
import { ApiError, api, type ErrorCode, type Model, type ModelVersion, type Stage, type UploadEvent } from '../../api'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { useTab } from '../../lib/title'
import { useWork } from '../../lib/work'
import { Badge, Bar, Button, buttonClass, Cancel, Dialog, Empty, Loadable, Pager, saveFile, ScoreBar, TextArea, TextField, type Tone, useLoad, useToast, Working } from '../../ui'
import { FileLabel } from './inputs'
import { Head } from './Frame'

const { extensions, maxGb, files: maxFiles } = config.limits.model
const stages: Stage[] = ['new', 'testing', 'live', 'retired']
const tone: Record<Stage, Tone> = { new: 'info', testing: 'info', live: 'good', retired: 'plain' }
const codeOf = (e: unknown): ErrorCode => (e instanceof ApiError ? e.code : 'unavailable')
const Problem = ({ code }: { code: ErrorCode }) => { const { t } = useI18n(); return <p role="alert" className="rounded-3xl bg-alarm p-4 font-semibold">{t(`e_${code}` as Key)}. {code !== 'unavailable' && t(`e_${code}_body` as Key)}</p> }

function AddVersion({ names, onClose, onAdded }: { names: string[]; onClose: () => void; onAdded: (model: string, version: string) => void }) {
  const { t, size } = useI18n(), toast = useToast(), listId = useId(), stop = useRef<AbortController | null>(null), sending = useRef(false)
  const [model, setModel] = useState(''), [note, setNote] = useState(''), [files, setFiles] = useState<File[]>([]), [refused, setRefused] = useState(''), [tried, setTried] = useState(false), [event, setEvent] = useState<UploadEvent | null>(null), [error, setError] = useState<ErrorCode | null>(null)
  const name = model.trim(), total = files.reduce((n, f) => n + f.size, 0), busy = event !== null
  const problem = !files.length ? (tried ? t('filesMissing') : '') : files.length > maxFiles ? t('filesTooMany', { n: maxFiles }) : total > maxGb * 1024 ** 3 ? t('filesTooBig', { size: size(total), gb: maxGb }) : '', nameBad = !name || /[/\\?#%]/.test(name)
  // Once all of it has arrived, the version gets added even when nobody waits for that.
  sending.current = event?.type === 'sent'
  useEffect(() => () => { if (sending.current) stop.current?.abort() }, [])
  useWork(event?.type === 'sent' && 'upload'); useTab(busy && (event.type === 'sent' ? `${Math.round((event.sent / event.total) * 100)}%` : t('saving')), t(error ? 'tabStopped' : 'tabDone'))
  const take = (added: File[]) => {
    const notes: string[] = [], good = [...files]
    for (const f of added) {
      if (!extensions.some(x => f.name.toLowerCase().endsWith(x))) notes.push(t('fileRefused', { name: f.name }))
      else if (!f.size) notes.push(t('fileEmpty', { name: f.name }))
      else if (good.some(g => g.name.toLowerCase() === f.name.toLowerCase())) notes.push(t('fileTwice', { name: f.name }))
      else good.push(f)
    }
    setFiles(good); setRefused(notes.join(' '))
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true); setError(null)
    if (nameBad || !files.length || problem) return
    const c = (stop.current = new AbortController())
    setEvent({ type: 'sent', sent: 0, total })
    try { for await (const x of api.addVersion({ model: name, note: note.trim() }, files, c.signal)) { if (x.type === 'done') { onAdded(name, x.version); return } setEvent(x) } setError('unavailable') }
    catch (x) { if (c.signal.aborted) toast(t('uploadStopped')); else setError(codeOf(x)) }
    setEvent(null)
  }
  return (
    <Dialog side changed={!busy && (!!name || !!note || files.length > 0)} title={t('addVersion')} onClose={busy ? () => {} : onClose}>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        <TextField label={t('modelName')} hint={t('modelNameHint')} list={listId} maxLength={120} disabled={busy} value={model} onChange={e => setModel(e.target.value)} error={(tried || name) && nameBad ? t('modelNameRule') : ''} /><datalist id={listId}>{names.map(n => <option key={n} value={n} />)}</datalist>
        <TextField label={t('versionNote')} maxLength={500} disabled={busy} value={note} onChange={e => setNote(e.target.value)} />
        <div><h3 className="mb-2 font-semibold">{t('files')}</h3>
          {files.length > 0 && <ul className="mb-3 grid gap-2">{files.map(f => <li key={f.name} className={`flex min-h-12 items-center gap-3 rounded-2xl bg-tint py-1 pl-4 ${busy ? 'pr-4' : 'pr-1'}`}><span className="min-w-0 flex-1 font-semibold break-all">{f.name}</span><span className="shrink-0 text-quiet tabular-nums">{size(f.size)}</span>{!busy && <button type="button" aria-label={`${t('remove')} ${f.name}`} onClick={() => setFiles(files.filter(x => x !== f))} className="flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-paper"><X size={18} /></button>}</li>)}</ul>}
          {!busy && <FileLabel types={extensions.join()} multiple onFiles={take} label={t('chooseFiles')} className={buttonClass('outline')}><FilePlus2 size={18} aria-hidden="true" />{t('chooseFiles')}</FileLabel>}
          <p className="mt-2 text-sm text-quiet">{t('modelTypes', { gb: maxGb })}</p>{refused && <p role="alert" className="mt-1 font-semibold text-danger">{refused}</p>}{problem && <p role="alert" className="mt-1 font-semibold text-danger">{problem}</p>}</div>
        {event?.type === 'sent' && <div><p className="mb-2 font-semibold tabular-nums">{t('uploadProgress', { sent: size(event.sent), total: size(event.total) })}</p><div role="progressbar" aria-label={t('uploading')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((event.sent / event.total) * 100)}><ScoreBar score={event.sent / event.total} className="h-4" /></div></div>}
        {event?.type === 'saving' && <div role="status"><p className="mb-2 font-semibold">{t('uploadSaving')}</p><Working className="bg-tint!" /></div>}
        {error && <Problem code={error} />}
        {/* The key stops React from turning this button into the submit button mid-click, which would start the upload again. */}
        <Bar>{busy ? event.type === 'sent' && <Button key="stop" variant="outline" onClick={() => stop.current?.abort()}>{t('cancel')}</Button> : <><Button type="submit">{error ? t('retry') : t('addVersion')}</Button><Cancel /></>}</Bar>
      </form>
    </Dialog>
  )
}

function StageDialog({ model, version: v, live, needsApproval, onClose, onSaved }: { model: string; version: ModelVersion; live?: string; needsApproval: boolean; onClose: () => void; onSaved: (s: Stage) => void }) {
  const { t, time } = useI18n(), [reason, setReason] = useState(''), [tried, setTried] = useState(false), [stage, setStage] = useState(v.stage), [busy, setBusy] = useState(false), [error, setError] = useState<ErrorCode | null>(null), asking = stage === 'live' && v.stage !== 'live' && needsApproval, short = reason.trim().length < 10
  const effect = asking ? t('needsApproval') : stage === 'live' && live && live !== v.version ? t('replacesLive', { n: live }) : v.stage === 'live' && stage !== 'live' ? t('removesLive') : ''
  const submit = async (e: FormEvent) => { e.preventDefault(); setTried(true); if (asking && short) return; setBusy(true); setError(null); try { await api.setStage(model, v.version, stage, asking ? reason.trim() : ''); onSaved(stage) } catch (x) { setError(codeOf(x)); setBusy(false) } }
  return (
    <Dialog changed={!!reason.trim() && !busy} title={t('changeStageOf', { name: model, n: v.version })} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-5">
        <fieldset className="grid gap-2"><legend className="sr-only">{t('stage')}</legend>{stages.filter(s => s === v.stage || v.moves.includes(s)).map(s => <label key={s} className={`flex cursor-pointer items-start gap-4 rounded-2xl border-2 px-4 py-3 ${s === stage ? 'border-strong bg-tint' : 'border-line hover:border-quiet'}`}><input type="radio" name="stage" checked={s === stage} onChange={() => setStage(s)} className="tick mt-0.5" /><span><b className="block text-lg">{t(`stage_${s}`)}</b>{t(`stage_${s}_body`)}</span></label>)}</fieldset>
        <p role="status" className={effect ? 'rounded-3xl bg-marker p-4 font-semibold' : 'hidden'}>{effect}</p>{asking && v.asked && <p>{t('askedBefore', { name: v.asked.by, time: time(v.asked.at) })}</p>}
        {asking && <TextArea label={t('approvalReason')} hint={t('approvalReasonHint')} rows={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} error={tried && short ? t('approvalReasonRule') : ''} />}{error && <Problem code={error} />}
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={busy || stage === v.stage}>{busy ? t('saving') : t(asking ? 'askApproval' : 'save')}</Button><Cancel /></div>
      </form>
    </Dialog>
  )
}

function Versions({ model, onChanged }: { model: Model; onChanged: () => void }) {
  const { t, time } = useI18n(), toast = useToast(), list = useLoad(() => api.listVersions(model.name), [model]), [moving, setMoving] = useState<ModelVersion | null>(null), [fetching, setFetching] = useState(''), needsApproval = !!list.data?.needsApproval
  const download = async (v: ModelVersion) => { setFetching(v.version); try { saveFile(`${model.name} ${v.version}.zip`, await api.versionUrl(model.name, v.version)) } catch (e) { toast(t(`e_${codeOf(e)}` as Key)) } setFetching('') }
  return (
    <Loadable state={list}><ul aria-busy={list.busy}>{list.data?.items.map(v => (
      <li key={v.version} className="flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-line py-5">
        <div className="flex w-full items-center gap-3 lg:w-42 lg:flex-col lg:items-start lg:gap-2"><h3 className="text-lg font-semibold">{t('versionN', { n: v.version })}</h3><Badge tone={tone[v.stage]}>{t(`stage_${v.stage}`)}</Badge></div>
        <div className="min-w-0 flex-1 basis-72 break-words"><p>{v.note || <span className="text-quiet">{t('noNote')}</span>}</p>{v.asked && <p className="mt-1 text-sm font-semibold">{t('askedBy', { name: v.asked.by, time: time(v.asked.at) })}</p>}</div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!!fetching} aria-label={t('downloadVersion', { name: model.name, n: v.version })} onClick={() => download(v)}><Download size={18} aria-hidden="true" />{t(fetching === v.version ? 'gettingReady' : 'download')}</Button>
          {v.moves.length > 0 && <Button variant="outline" aria-label={t('changeStageOf', { name: model.name, n: v.version })} onClick={() => setMoving(v)}>{t('changeStage')}</Button>}</div>
      </li>
    ))}</ul>
      <p role="status" className={fetching ? 'mb-5 rounded-3xl bg-marker p-4 font-semibold' : 'hidden'}>{fetching && t('gettingReady_body')}</p>
      {moving && <StageDialog model={model.name} version={moving} live={list.data?.items.find(v => v.stage === 'live')?.version} needsApproval={needsApproval} onClose={() => setMoving(null)} onSaved={s => { const p = { name: model.name, n: moving.version }; toast(s === 'live' && needsApproval ? t('approvalAsked', p) : t('stageSaved', { ...p, stage: t(`stage_${s}`) })); setMoving(null); onChanged() }} />}
    </Loadable>
  )
}

/** Model files, their versions, and which version is in use. */
export function ModelsPage({ service }: { service: Service }) {
  const { t } = useI18n(), toast = useToast(), [q, setQ] = useState({ search: '', page: 1 }), list = useLoad(() => api.listModels(q), [q]), [adding, setAdding] = useState(false), [open, setOpen] = useState<string | null | undefined>()
  const items = list.data?.items ?? [], shown = open === undefined ? items[0]?.name : open // The first one starts open.
  return (
    <div className="flex flex-1 flex-col"><Head service={service} label="howItWorks" action={<Button big data-ask="add-version" data-place="add" onClick={() => setAdding(true)}><Plus size={20} aria-hidden="true" />{t('addVersion')}</Button>} /><div className="leaf"><div className="wrap">
      <div className="mb-5 max-w-lg"><TextField type="search" data-ask="find-model" label={t('findModel')} value={q.search} onChange={e => { setOpen(undefined); setQ({ search: e.target.value, page: 1 }) }} /></div>
      <Loadable state={list}>{list.data?.total === 0 ? <Empty title={t(q.search ? 'noModels' : 'noModelsYet')} action={q.search ? <Button onClick={() => setQ({ search: '', page: 1 })}>{t('clearSearch')}</Button> : undefined}>{!q.search && t('noModelsYetBody')}</Empty> : <>
        <ul className={`grid gap-4 ${list.busy ? 'opacity-60' : ''}`}>{items.map(m => { const on = m.name === shown, inUse = m.versions !== null && <Badge tone={m.live ? 'good' : 'plain'}>{m.live ? t('versionInUse', { n: m.live }) : t('noneInUse')}</Badge>; return (
          <li key={m.name} className="card px-5 sm:px-8">
            <h2 data-place={m === items[0] ? 'models' : undefined}><button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : m.name)} className="flex w-full items-center gap-4 rounded-2xl py-5 text-left"><span className="min-w-0 flex-1"><span className="say block text-2xl leading-tight break-words">{m.name}</span><span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold">{m.description && <span>{m.description}</span>}{m.versions !== null && <span className="text-quiet">{m.versions === 1 ? t('versions_one') : t('versions_many', { n: m.versions })}</span>}<span className="sm:hidden">{inUse}</span></span></span>
              <span className="max-sm:hidden">{inUse}</span><ChevronDown className={`shrink-0 transition-transform ${on ? 'rotate-180' : ''}`} aria-hidden="true" /></button></h2>
            {on && <Versions model={m} onChanged={list.reload} />}
          </li>
        ) })}</ul><Pager page={list.data?.page ?? 1} pageSize={list.data?.pageSize ?? 10} total={list.data?.total ?? 0} onPage={page => { setOpen(undefined); setQ(x => ({ ...x, page })) }} /></>}</Loadable>
      {adding && <AddVersion names={items.map(m => m.name)} onClose={() => setAdding(false)} onAdded={(name, n) => { toast(t('versionAdded', { name, n })); setAdding(false); setOpen(name); setQ({ search: '', page: 1 }) }} />}
    </div></div></div>
  )
}
