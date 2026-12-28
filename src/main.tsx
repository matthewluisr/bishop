import { StrictMode, useLayoutEffect, useState, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes, useLocation } from 'react-router'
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
import { Catalog } from './features/catalog'
import { DemoPanel } from './features/DemoPanel'
import { DesignPage } from './features/design'
import { DocsPage } from './features/docs'
import { Forbidden, NotFound, ServicePage } from './features/service'
import { I18n } from './i18n'
import './index.css'
import { travel } from './lib/motion'
import { Session, useSession } from './session'
import { Shell } from './Shell'
import { Toaster } from './ui'

function Pages() {
  const { me } = useSession(), location = useLocation(), [shown, setShown] = useState(location)
  // The old page stays until the move to the new one is ready to start.
  useLayoutEffect(() => { if (location === shown) return; if (!me) setShown(location); else travel(shown.pathname, location.pathname, () => setShown(location)) }, [location]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!me) return <SignIn />
  if (!me.termsAccepted) return <Terms />
  const need = (p: Permission, page: ReactElement) => (me.permissions.includes(p) ? page : <Forbidden />)
  return (
    <Shell key={me.id}><Routes location={shown}>
      <Route path="/" element={<Catalog />} /><Route path="/s/:id" element={<ServicePage />} /><Route path="/docs/:id?" element={<DocsPage />} /><Route path="/about" element={<AboutPage />} />
      <Route path="/users" element={need('manage-users', <UsersPage />)} /><Route path="/users/review" element={need('manage-users', <ReviewPage />)} /><Route path="/roles" element={need('manage-users', <RolesPage />)} />
      {config.features.accessRequests && <Route path="/requests" element={need('review-requests', <RequestsPage />)} />}
      <Route path="/activity" element={need('view-activity', <ActivityPage />)} /><Route path="/activity/usage" element={need('view-activity', <UsagePage />)} />
      {config.demo && <Route path="/design" element={<DesignPage />} />}
      <Route path="*" element={<NotFound />} />
    </Routes></Shell>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><I18n><HashRouter><Session><Toaster><Pages />{config.demo && <DemoPanel />}</Toaster></Session></HashRouter></I18n></StrictMode>,
)
