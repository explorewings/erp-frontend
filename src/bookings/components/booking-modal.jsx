import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuX } from 'react-icons/lu'
import { isTopDrawer, registerDrawer, useCloseOnBack } from '../../components/drawer-back.js'

/**
 * Wide popup for the booking form. Anchored to the content area (<main>), not
 * the whole viewport (DESIGN.md "Dialogs, Modals, and Drawers"), with a fixed
 * header and footer and a body that scrolls only when the screen is short.
 * Escape, the scrim and the back button close it unless `busy`.
 */
export default function BookingModal({ labelledBy, title, busy = false, onClose, footer, children }) {
  const [visible, setVisible] = useState(false)
  const [bounds, setBounds] = useState(null)
  const closeRef = useRef(null)
  const idRef = useRef(null)
  if (idRef.current === null) idRef.current = Symbol('booking-modal')
  const { close } = useCloseOnBack(true, onClose)

  useEffect(() => {
    const main = document.querySelector('main')
    const update = () => {
      const rect = main?.getBoundingClientRect()
      setBounds(rect && window.innerWidth >= 768 ? { left: rect.left, width: rect.width } : null)
    }
    update()
    const observer = main ? new ResizeObserver(update) : null
    if (main) observer.observe(main)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    const returnTo = document.activeElement
    const frame = requestAnimationFrame(() => {
      setVisible(true)
      closeRef.current?.focus()
    })
    return () => {
      cancelAnimationFrame(frame)
      returnTo?.focus?.()
    }
  }, [])

  useEffect(() => registerDrawer(idRef.current), [])

  const handleClose = () => {
    if (!busy) close()
  }

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !busy && isTopDrawer(idRef.current)) close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, close])

  return createPortal(
    <div
      className="fixed bottom-0 top-16 z-50 flex items-center justify-center p-0 md:p-6"
      style={bounds ? { left: bounds.left, width: bounds.width } : { left: 0, right: 0 }}
    >
      <div
        className={`absolute inset-0 bg-ink/25 transition-opacity duration-200 ${visible ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden="true"
        onMouseDown={handleClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative flex h-full w-full flex-col overflow-hidden bg-[#f8f7f5] shadow-panel transition-[opacity,transform] duration-200 motion-reduce:transition-none md:h-auto md:max-h-full md:max-w-6xl md:rounded-control md:border md:border-line ${
          visible ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
        }`}
      >
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-5">
          <h2 id={labelledBy} className="truncate text-title text-ink">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={handleClose}
            disabled={busy}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xs border border-line text-muted transition-colors hover:bg-ground hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/20 disabled:opacity-50"
          >
            <LuX className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        {children}
        {footer}
      </div>
    </div>,
    document.body,
  )
}
