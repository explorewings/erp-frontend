import { useLocation } from 'react-router-dom'
import { getSectionLabel } from '../nav.js'
import { MenuIcon } from '../../components/icons.jsx'
import UserMenu from './user-menu.jsx'
import NotificationBell from '../../notifications/components/notification-bell.jsx'

export default function ErpTopbar({ onMenu }) {
  const { pathname } = useLocation()
  const section = getSectionLabel(pathname)

  return (
    <header className="sticky top-0 z-30 flex h-[var(--ew-header-h)] shrink-0 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
      <p className="min-w-0 flex-1 truncate text-left text-body font-semibold tracking-[-0.01em] text-ink">
        {section}
      </p>

      <div className="flex items-center lg:order-last">
        <UserMenu />
      </div>

      {/* Below lg the bell and the menu button share one pill; from lg up only the bell is left. */}
      <div className="flex shrink-0 items-center max-lg:h-9 max-lg:rounded-full max-lg:border max-lg:border-line max-lg:bg-ground max-lg:px-0.5">
        {/* Notifications are not a menu-gated feature: every signed-in user gets the bell. */}
        <NotificationBell />
        <span className="h-4 w-px bg-field lg:hidden" aria-hidden="true" />
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open navigation"
          className="flex h-8 w-9 items-center justify-center rounded-full text-ink outline-none transition-colors hover:bg-line focus-visible:ring-4 focus-visible:ring-accent/15 lg:hidden"
        >
          <MenuIcon className="h-[18px] w-[18px]" />
        </button>
      </div>
    </header>
  )
}
