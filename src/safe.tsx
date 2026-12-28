import { Component, type ReactNode } from 'react'
import { useI18n } from './i18n'
import { Button, QuietPage } from './ui'

function Broken({ again }: { again: () => void }) { const { t } = useI18n(); return <QuietPage title={t('loadFailed')} action={<Button big onClick={again}>{t('retry')}</Button>} /> }
/** When something in a page breaks, the rest of the site stays. The page is put up again at once, and there's only a message if it breaks a second time. Without this, a single mistake would leave an empty window. */
export class Safe extends Component<{ /** Another page is a new start. */ page: string; children: ReactNode }, { broken: boolean }> {
  state = { broken: false }; private last = -Infinity
  static getDerivedStateFromError() { return { broken: true } }
  private again = () => this.setState({ broken: false })
  componentDidCatch() { const now = performance.now(), once = now - this.last > 3000; this.last = now; if (once) this.again() }
  componentDidUpdate(was: { page: string }) { if (was.page === this.props.page) return; this.last = -Infinity; if (this.state.broken) this.again() }
  render() { return this.state.broken ? <Broken again={this.again} /> : this.props.children }
}
