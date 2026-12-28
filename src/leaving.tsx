import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useI18n } from './i18n'
import { atRisk, letGoOfWork } from './lib/work'
import { useSession } from './session'
import { Button, Dialog } from './ui'

interface Asked { work: NonNullable<ReturnType<typeof atRisk>>; go: () => void; stay?: () => void }
interface Value {
  /** Goes somewhere else, but asks first when work that's kept nowhere else would be lost. */
  leave: (go: () => void, stay?: () => void) => void
  /** Takes the question back, because there's no reason for it anymore. */
  settle: () => void
}
const Ctx = createContext<Value>(null!)
export const useLeaving = () => useContext(Ctx)

export function Leaving({ children }: { children: ReactNode }) {
  const { t } = useI18n(), { ended } = useSession(), [asked, ask] = useState<Asked | null>(null)
  const value = useMemo<Value>(() => ({ leave: (go, stay) => { const work = atRisk(); if (work) ask({ work, go, stay }); else go() }, settle: () => ask(null) }), [])
  const go = () => { letGoOfWork(); ask(null); asked!.go() }, stay = () => { ask(null); asked!.stay?.() }
  const kind = asked?.work.kind, save = ended ? undefined : asked?.work.save // Whoever finds a page where the session has ended may close it, but not take its results.
  return (
    <Ctx value={value}>{children}
      {kind && <Dialog title={t(`lv_${kind}`)} onClose={stay}>
        <p className="text-lg">{t(`lv_${kind}_body`)}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          {save ? <Button data-first onClick={async () => { await save(); go() }}>{t(asked.work.as === 'faces' ? 'downloadAndLeave' : 'exportAndLeave')}</Button> : <Button data-first onClick={stay}>{t('stayHere')}</Button>}
          <Button variant="danger" onClick={go}>{t('leavePage')}</Button>{save && <Button variant="outline" onClick={stay}>{t('stayHere')}</Button>}
        </div>
      </Dialog>}
    </Ctx>
  )
}
