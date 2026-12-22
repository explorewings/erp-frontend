import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../authetication/auth-context.js'
import { hasPageBar, hasPinnedPageBar } from '../nav.js'
import ErpSidebar from './erp-sidebar.jsx'
import ErpTopbar from './erp-topbar.jsx'
import BackendUnreachableNotice from './backend-unreachable-notice.jsx'

const COLLAPSE_KEY = 'ew.erp.nav-collapsed'

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

export default function ErpLayout() {
  const { accessRefreshError, backendUnreachable, retryBackend } = useAuth()
  const [navOpen, setNavOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const { pathname } = useLocation()
  const isCrmPage = pathname.endsWith('/crm')
  const isWidePage = pathname.endsWith('/calendar') || pathname.endsWith('/reports')
  // The page bar sits against the header on small screens, so no top padding there.
  const isPageBarPage = hasPageBar(pathname)
  const isPinnedBarPage = hasPinnedPageBar(pathname)
  const isFullHeightPage =
    pathname.endsWith('/packages') ||
    pathname.endsWith('/resorts') ||
    pathname.endsWith('/bookings') ||
    isCrmPage

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      /* storage unavailable — preference simply does not persist */
    }
  }, [collapsed])

  // Backend unreachable takes over the entire viewport: no sidebar, no
  // topbar, no page content. The session is preserved, so when the API
  // answers again the probes flip the flag back and the console reappears.
  if (backendUnreachable) {
    return (
      <div className="h-screen overflow-y-auto bg-ground text-ink">
        <BackendUnreachableNotice onRetry={retryBackend} />
      </div>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden bg-ground text-ink">
      <ErpSidebar
        open={navOpen}
        onClose={() => setNavOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((value) => !value)}
      />

      <div className="flex h-screen min-h-0 min-w-0 flex-1 flex-col">
        <ErpTopbar onMenu={() => setNavOpen(true)} />

        <main
          className={`flex min-h-0 min-w-0 flex-1 flex-col px-4 ${
            isFullHeightPage
              ? `overflow-hidden sm:px-8 ${isPageBarPage ? 'md:pt-4' : `pt-6 ${isCrmPage ? 'sm:pt-8' : 'sm:pt-4'}`}`
              : `overflow-y-auto sm:px-8 ${isPageBarPage ? `pb-6 sm:pb-8 ${isPinnedBarPage ? '' : 'md:pt-8'}` : 'py-6 sm:py-8'}`
          }`}
        >
          {accessRefreshError ? (
            <p role="alert" className={`mb-3 ${isPageBarPage ? `mt-3 ${isPinnedBarPage ? '' : 'md:mt-0'}` : ''} rounded-xs border border-danger/30 bg-danger/5 px-4 py-2 text-sm text-danger-strong`}>
              {accessRefreshError}
            </p>
          ) : null}
          <div
            key={pathname}
            className={
              isFullHeightPage
                ? 'flex min-h-0 w-full flex-1 flex-col'
                : `ew-rise mx-auto w-full ${isWidePage ? 'max-w-[110rem]' : 'max-w-6xl'}`
            }
          >
            <Outlet />
          </div>
        </main>

      </div>
    </div>
  )
}
