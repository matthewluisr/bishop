import { Component, type ReactNode } from 'react'
import { useI18n } from './i18n'
import { Button, QuietPage } from './ui'

function Broken({ again, bare }: { again: () => void; bare?: boolean }) {
  const { t } = useI18n(), title = t('loadFailed'), retry = <Button big onClick={again}>{t('retry')}</Button>
  return bare ? <main className="wrap py-20"><h1 className="say title">{title}</h1><div className="mt-8">{retry}</div></main> : <QuietPage title={title} action={retry} />
}
interface Props { /** Another page is a new start. */ page?: string; /** Around everything, where the message can't count on the pictures: they may be what broke. */ bare?: boolean; /** Around something the pages can do without, such as the board behind them. When it breaks twice, it's left out. */ spare?: boolean; children: ReactNode }
/** When something in a page breaks, the rest of the site stays. The page is put up again at once, and there's only a message if it breaks a second time. Without this, a single mistake would leave an empty window. */
export class Safe extends Component<Props, { broken: boolean }> {
  state = { broken: false }; private last = -Infinity
  static getDerivedStateFromError() { return { broken: true } }
  private again = () => this.setState({ broken: false })
  componentDidCatch() { const now = performance.now(), once = now - this.last > 3000; this.last = now; if (once) this.again() }
  componentDidUpdate(was: Props) { if (was.page === this.props.page) return; this.last = -Infinity; if (this.state.broken) this.again() }
  render() { return !this.state.broken ? this.props.children : this.props.spare ? null : <Broken again={this.again} bare={this.props.bare} /> }
}
