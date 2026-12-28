import { StrictMode, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes, useLocation, useNavigate } from 'react-router'
import type { Permission } from './api'
import { config } from './config'
import { AboutPage } from './features/about'
import { ActivityPage } from './features/admin/Activity'
import { RequestsPage } from './features/admin/Requests'
import { RolesPage } from './features/admin/Roles'
import { ReviewPage } from './features/admin/Review'
import { UsagePage } from './features/admin/Usage'
import { UsersPage } from './features/admin/Users'
import { SignIn, Terms } from './features/auth'
import { Again } from './features/auth/Again'
import { Catalog } from './features/catalog'
import { DemoPanel } from './features/DemoPanel'
import { DesignPage } from './features/design'
import { DocsPage } from './features/docs'
import { HowMatching } from './features/how'
import { HowSearch } from './features/how/search'
import { HowSpoof } from './features/how/live'
import { FullCheck } from './features/full'
import { Forbidden, NotFound, ServicePage } from './features/service'
import { Tours } from './features/tour'
import { I18n } from './i18n'
import './index.css'
import { Leaving, useLeaving } from './leaving'
import { travel } from './lib/motion'
import { showsPage } from './lib/places'
import { Safe } from './safe'
import { Session, useSession } from './session'
import { Shell } from './Shell'
import { Toaster } from './ui'

function Pages() {
  const { me, ended, early } = useSession(), location = useLocation(), [shown, setShown] = useState(location), { leave, settle } = useLeaving(), go = useNavigate(), at = useRef(0), latest = useRef(location)
  latest.current = location
  // The old page stays until the move to the new one is ready to start, and longer if someone would lose work and decides to stay.
  useLayoutEffect(() => {
    // Where this page stands in the browser's history. One that was typed into the address bar doesn't have a number yet.
    if (typeof history.state?.idx !== 'number') history.replaceState({ ...history.state, idx: at.current + 1 }, '')
    const now: number = history.state.idx, here = location.pathname === shown.pathname, move = () => { at.current = now; travel(shown.pathname, location.pathname, () => setShown(location), () => latest.current === location) }
    if (location === shown) at.current = now
    else if (!me || (here && location.key === shown.key)) { settle(); at.current = now; setShown(location) } // The last one is someone who stayed.
    else if (here) { settle(); move() }
    else leave(move, () => (now === at.current ? go(shown, { replace: true }) : go(at.current - now)))
  }, [location]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { document.documentElement.dataset.page = shown.pathname; showsPage(shown.pathname) }, [shown.pathname]) // For the assistant and the tour, which wait for the page they opened.
  if (!me) return <SignIn />
  if (!me.termsAccepted) return <Terms />
  const need = (p: Permission, page: ReactElement) => (me.permissions.includes(p) ? page : <Forbidden />)
  return (
    <><Tours key={me.id}><Shell><Safe page={shown.pathname}><Routes location={shown}>
      <Route path="/" element={<Catalog />} /><Route path="/s/:id" element={<ServicePage />} /><Route path="/full-check" element={<FullCheck />} /><Route path="/docs/:id?" element={<DocsPage />} /><Route path="/how/face-matching" element={<HowMatching />} /><Route path="/how/face-search" element={<HowSearch />} /><Route path="/how/spoof-detection" element={<HowSpoof />} /><Route path="/about" element={<AboutPage />} />
      <Route path="/users" element={need('manage-users', <UsersPage />)} /><Route path="/users/review" element={need('manage-users', <ReviewPage />)} /><Route path="/roles" element={need('manage-users', <RolesPage />)} />
      {config.features.accessRequests && <Route path="/requests" element={need('review-requests', <RequestsPage />)} />}
      <Route path="/activity" element={need('view-activity', <ActivityPage />)} /><Route path="/activity/usage" element={need('view-activity', <UsagePage />)} />
      {config.demo && <Route path="/design" element={<DesignPage />} />}
      <Route path="*" element={<NotFound />} />
    </Routes></Safe></Shell></Tours>{(ended || early) && <Again />}</>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><I18n><HashRouter><Session><Toaster><Leaving><Safe bare><Pages /></Safe>{config.demo && <DemoPanel />}</Leaving></Toaster></Session></HashRouter></I18n></StrictMode>,
)
