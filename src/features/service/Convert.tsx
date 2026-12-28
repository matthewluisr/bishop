import { useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { config } from '../../config'
import type { Service } from '../../data/services'
import { useI18n } from '../../i18n'
import { copyText } from '../../lib/copy'
import { Button, buttonClass, saveFile, Segmented, TextArea, useToast } from '../../ui'
import { DropArea, DropSign, FileLabel, MediaView, useAnywhere, useFileCheck } from './inputs'
import { SendOn } from './SendOn'
import { useJob } from './useJob'
import { Bench, useSamples } from './Workbench'

const SHOWN = 6000
export function ConvertPage({ service }: { service: Service }) {
  const { t } = useI18n(), toast = useToast(), check = useFileCheck(), job = useJob(service), { files, setFile, clear, load } = useSamples(service.id, job.reset)
  const [mode, setMode] = useState<'text' | 'file'>('text'), [text, setText] = useState(''), [error, setError] = useState('')
  const result = job.done?.result, encoded = result?.kind === 'text' ? result.text : null, file = result?.kind === 'media' ? result : null, a = files.a
  const copy = async () => toast(t((await copyText(encoded!)) ? 'copied' : 'copyFailed'))
  const take = ([f]: File[]) => { const r = check(f, 'media'); if (typeof r === 'string') setError(r); else { setError(''); setFile('a', r) } }
  const over = useAnywhere(take, mode === 'text' && !job.running)
  const kindOf = (type = '') => (type.startsWith('audio') ? 'audio' : type.startsWith('video') ? 'video' : 'image')
  const visual = mode === 'text' ? <div>{a ? <><MediaView url={a.url} media={kindOf(a.type)} name={a.name} /><div data-clear="" className="mt-3 flex flex-wrap items-center gap-3 [--clear:40px]"><b className="min-w-0 break-all">{a.name}</b>{!job.running && <FileLabel kind="media" onFiles={take} label={t('replace')} className={buttonClass('light')}>{t('replace')}</FileLabel>}</div></> : <DropArea kind="media" onFiles={take} label={t('chooseFile')} className="slot" />}{error && <p role="alert" data-clear="" className="mt-3 font-semibold text-danger [--clear:40px]">{error}</p>}</div>
    : file ? <MediaView url={file.url} media={file.media} name={t('decoded')} />
    : <div data-clear=""><TextArea data-ask="file" label={t('pasteHere')} rows={12} value={text} spellCheck={false} readOnly={job.running} onChange={e => { setText(e.target.value); job.reset() }} error={job.failed === 'invalidText' ? t('e_invalidText') : ''} className="font-num text-base break-all" /></div>
  return (<>
    <Bench service={service} job={job} visual={visual} actions={
      job.running ? null : <>
        {encoded !== null ? <Button big onClick={copy}><Copy size={20} aria-hidden="true" />{t('copy')}</Button> : file ? <Button big onClick={() => saveFile(`decoded.${file.extension}`, file.url)}><Download size={20} aria-hidden="true" />{t('download')}</Button>
          : <Button big data-ask="start-button" data-place="start" disabled={mode === 'text' ? !a : !text.trim()} onClick={() => job.run(mode === 'text' ? { a } : { text })}>{job.failed ? t('retry') : t('runConvert')}</Button>}
        {file?.media === 'image' && <SendOn from={service.id} url={file.url} change="decoded" />}
        {mode === 'text' && !a && config.examples && <Button data-place="example" big variant="light" onClick={load}>{t('useSample')}</Button>}
        {job.done && <Button data-place="again" variant="quiet" onClick={() => { clear(); setText('') }}>{t('startOver')}</Button>}
      </>}>
      {!job.running && !job.done && <Segmented ask="ways" label={t('runConvert')} value={mode} onChange={m => { job.reset(); setMode(m) }} options={[['text', t('toText')], ['file', t('toFile')]]} />}
      {encoded !== null && <TextArea label={t('encoded')} readOnly rows={8} value={encoded.slice(0, SHOWN)} hint={encoded.length > SHOWN ? t('encoded_cut') : undefined} className="font-num text-base break-all" />}
    </Bench><DropSign on={over} /></>
  )
}
