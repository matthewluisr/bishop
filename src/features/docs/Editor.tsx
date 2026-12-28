import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bold, Heading, Link2, List, ListOrdered } from 'lucide-react'
import { ApiError, api, type DocDraft, type DocPage } from '../../api'
import { services, type Lang, type ServiceId } from '../../data/services'
import { useI18n, type Key } from '../../i18n'
import { format, nextEntry, type Format } from '../../lib/editing'
import { useMe } from '../../session'
import { Bar, Button, Cancel, Dialog, Segmented, SelectField, TextArea, TextField } from '../../ui'
import { readIn } from './pages'
import { Written } from './Written'

const tools: [Format, typeof Bold][] = [['heading', Heading], ['list', List], ['steps', ListOrdered], ['bold', Bold], ['link', Link2]]
/** What someone was writing when their session ended. It's still there once they sign in again. */
let kept: { who: string; page?: string; draft: DocDraft } | null = null

/** Writing on the left, what people will see on the right. */
export function Editor({ page, about, onClose, onSaved }: { page: DocPage | null; /** The service whose guide was open. */ about: ServiceId | null; onClose: () => void; onSaved: (page: DocPage) => void }) {
  const { t, tx, num, lang } = useI18n(), me = useMe(), [back] = useState(() => (kept?.who === me.id && kept.page === page?.id ? kept.draft : null)), text = useRef<HTMLTextAreaElement>(null)
  const [d, setD] = useState<DocDraft>(() => back ?? (page ? { id: page.id, version: page.version, serviceId: page.serviceId, title: page.title, body: page.body } : { serviceId: about, title: { en: '', id: '' }, body: { en: '', id: '' } }))
  const [at, setAt] = useState<Lang>(() => (d.title.en || d.title.id ? readIn(d.title, lang) : lang)), [changed, setChanged] = useState(!!back)
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  const set = (p: Partial<DocDraft>) => { const next = { ...d, ...p }; setD(next); setChanged(true); setError(null); kept = { who: me.id, page: page?.id, draft: next } }
  const has = (l: Lang) => ({ title: !!d.title[l].trim(), body: !!d.body[l].trim() }), here = has(at), other: Lang = at === 'en' ? 'id' : 'en', there = has(other)
  const over = (l: Lang) => d.body[l].trim().length - 20_000 // As much as the server takes.
  // Only a language someone started has to be finished.
  const needed = here.title || here.body || !(there.title || there.body), leave = () => { kept = null; onClose() }
  useEffect(() => { if (!changed) return; const ask = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', ask); return () => removeEventListener('beforeunload', ask) }, [changed])
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true)
    if (needed && !(here.title && here.body)) return
    if (over(at) > 0) return
    if (there.title !== there.body || over(other) > 0) return setAt(other)
    setBusy(true)
    const trim = (x: DocDraft['title']) => ({ en: x.en.trim(), id: x.id.trim() })
    try { const saved = await api.saveDoc({ ...d, title: trim(d.title), body: trim(d.body) }); kept = null; onSaved(saved) }
    catch (x) { setError(x instanceof ApiError ? x.code : 'unavailable'); setBusy(false) }
  }
  const use = (how: Format) => { if (text.current) format(text.current, how, t(how === 'link' ? 'linkText' : 'boldText')) }
  const list = services.filter(s => me.available.includes(s.id))
  return (
    <Dialog wide changed={changed} title={page ? t('editDoc') : t('newDoc')} onClose={leave}>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        {back && <p role="status" className="rounded-3xl bg-tint px-5 py-3.5 font-semibold">{t('docBack')}</p>}
        <div className="grid items-start gap-x-8 gap-y-5 md:grid-cols-2">
          <SelectField label={t('docWhere')} value={d.serviceId ?? ''} onChange={e => set({ serviceId: (e.target.value || null) as ServiceId | null })} options={[['', t('docGeneral')], ...list.map(s => [s.id, tx(s.name)] as [string, string])]} />
          <div><p aria-hidden="true" className="mb-1.5 font-semibold">{t('language')}</p><Segmented label={t('language')} value={at} onChange={setAt} options={[['en', t('lang_en')], ['id', t('lang_id')]]} /><p className="mt-1.5 text-sm text-quiet">{t('docLangHint')}</p></div>
        </div>
        <div className="grid flex-1 gap-x-8 gap-y-5 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            <TextField key={`t-${at}`} lang={at} label={t('docTitle')} maxLength={120} value={d.title[at]} onChange={e => set({ title: { ...d.title, [at]: e.target.value } })} error={tried && needed && !here.title ? t('docTitleMissing') : ''} />
            <div className="min-w-0">
              <div className="mb-1.5 flex items-end justify-between gap-3"><p aria-hidden="true" className="font-semibold">{t('docText')}</p>
                <div role="group" aria-label={t('formatting')} className="-mt-1.5 flex">{tools.map(([how, Icon]) => <button key={how} type="button" title={t(`fmt_${how}`)} aria-label={t(`fmt_${how}`)} onMouseDown={e => e.preventDefault()} onClick={() => use(how)} className="flex size-10 items-center justify-center rounded-xl hover:bg-tint"><Icon size={19} strokeWidth={2.3} aria-hidden="true" /></button>)}</div></div>
              <TextArea key={`b-${at}`} ref={text} hideLabel lang={at} label={t('docText')} value={d.body[at]} className="block h-[clamp(13rem,92dvh-32.5rem,36rem)] resize-none leading-relaxed" onChange={e => set({ body: { ...d.body, [at]: e.target.value } })} error={over(at) > 0 ? t('docTextLong', { n: num(over(at)) }) : tried && needed && !here.body ? t('docTextMissing') : ''}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && nextEntry(e.currentTarget)) e.preventDefault(); else if (e.key === 'b' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); use('bold') } }} />
            </div>
          </div>
          <section aria-label={t('preview')} className="relative min-h-64 min-w-0"><div tabIndex={0} className="card absolute inset-0 overflow-y-auto p-6"><p aria-hidden="true" className="mb-4 text-sm font-semibold text-quiet">{t('preview')}</p>
            {here.title || here.body ? <div lang={at}>{here.title && <h3 className="mb-4 say text-3xl leading-tight wrap-anywhere">{d.title[at]}</h3>}<Written text={d.body[at]} level={4} /></div> : <p className="text-lg text-quiet">{t('previewEmpty')}</p>}</div></section>
        </div>
        <Bar>{error && <p role="alert" className="w-full rounded-3xl bg-alarm p-4"><b className="font-semibold">{t(`e_${error}` as Key)}.</b>{error === 'docChanged' && ` ${t('e_docChanged_body')}`}</p>}<Button type="submit" disabled={busy}>{page ? t('save') : t('publish')}</Button><Cancel /><p className="flex min-h-11 items-center text-quiet">{t('docReach')}</p></Bar>
      </form>
    </Dialog>
  )
}
