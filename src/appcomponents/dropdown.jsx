import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LuCheck, LuChevronDown } from 'react-icons/lu'

const DEFAULT_TRIGGER =
  'h-10 w-full rounded-xs border border-field bg-surface px-3 text-body-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15'
const MENU_MAX_HEIGHT = 288 // px, about 8 options
const GAP = 4

/**
 * Styled replacement for a native <select>: same field look as the app's
 * inputs, a themed option list, keyboard support (arrows, Home/End, Enter,
 * Escape, type to jump) and disabled options.
 *
 * The list is rendered in a portal with fixed positioning, so drawers and
 * modals with `overflow: auto` never clip it; it opens upwards when there is
 * not enough room below.
 *
 * options: [{ value: string, label: ReactNode, disabled?: boolean }]
 * onChange receives the option's value (not an event).
 */
export default function Dropdown({
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Select',
  disabled = false,
  className = DEFAULT_TRIGGER,
  style,
  ariaLabel,
  ariaLabelledBy,
}) {
  const autoId = useId()
  const buttonId = id ?? `dropdown-${autoId}`
  const listId = `${buttonId}-list`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [position, setPosition] = useState(null)
  const buttonRef = useRef(null)
  const listRef = useRef(null)
  const typed = useRef({ text: '', at: 0 })

  const selectedIndex = options.findIndex((option) => String(option.value) === String(value ?? ''))
  const selected = selectedIndex === -1 ? null : options[selectedIndex]

  const place = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    const below = window.innerHeight - rect.bottom - GAP - 8
    const above = rect.top - GAP - 8
    const upwards = below < Math.min(MENU_MAX_HEIGHT, 160) && above > below
    setPosition({
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(120, Math.min(MENU_MAX_HEIGHT, upwards ? above : below)),
      ...(upwards ? { bottom: window.innerHeight - rect.top + GAP } : { top: rect.bottom + GAP }),
    })
  }, [])

  const nextEnabled = useCallback(
    (from, step) => {
      for (let i = 1; i <= options.length; i += 1) {
        const index = (from + step * i + options.length * 2) % options.length
        if (!options[index]?.disabled) return index
      }
      return -1
    },
    [options],
  )

  const openList = () => {
    if (disabled || options.length === 0) return
    place()
    setActive(selectedIndex !== -1 && !options[selectedIndex].disabled ? selectedIndex : nextEnabled(-1, 1))
    setOpen(true)
  }

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }

  const choose = (index) => {
    const option = options[index]
    if (!option || option.disabled) return
    if (String(option.value) !== String(value ?? '')) onChange?.(option.value)
    close()
  }

  useLayoutEffect(() => {
    if (!open) return undefined
    place()
    const onMove = () => place()
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [open, place])

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => {
      if (buttonRef.current?.contains(event.target) || listRef.current?.contains(event.target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [open])

  // Keep the highlighted option in view.
  useEffect(() => {
    if (!open || active < 0) return
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const onKeyDown = (event) => {
    if (disabled) return
    const { key } = event
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault()
        openList()
      }
      return
    }
    if (key === 'Escape') {
      // Don't let the drawer or modal underneath close too.
      event.preventDefault()
      event.stopPropagation()
      close()
    } else if (key === 'Tab') {
      setOpen(false)
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => nextEnabled(current, key === 'ArrowDown' ? 1 : -1))
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault()
      setActive(key === 'Home' ? nextEnabled(-1, 1) : nextEnabled(0, -1))
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      choose(active)
    } else if (key.length === 1 && /\S/.test(key)) {
      // Type to jump: first enabled option starting with what was typed.
      const now = Date.now()
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase(), at: now }
      const match = options.findIndex(
        (option) => !option.disabled && String(option.label ?? '').toLowerCase().startsWith(typed.current.text),
      )
      if (match !== -1) setActive(match)
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onKeyDown}
        className={`${className} flex items-center justify-between gap-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60`}
        style={style}
      >
        <span className={`min-w-0 truncate ${selected ? '' : 'text-muted'}`}>{selected ? selected.label : placeholder}</span>
        <LuChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && position
        ? createPortal(
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-labelledby={ariaLabelledBy ?? buttonId}
              tabIndex={-1}
              className="fixed z-[70] overflow-y-auto rounded-xs border border-line bg-surface p-1 shadow-panel"
              style={{
                left: position.left,
                top: position.top,
                bottom: position.bottom,
                minWidth: position.width,
                maxWidth: Math.max(position.width, 320),
                maxHeight: position.maxHeight,
              }}
            >
              {options.map((option, index) => {
                const isSelected = index === selectedIndex
                const isActive = index === active
                return (
                  <li
                    key={`${option.value}`}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onMouseEnter={() => !option.disabled && setActive(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(index)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xs px-3 py-2 text-body-sm ${
                      option.disabled
                        ? 'cursor-not-allowed text-muted opacity-60'
                        : isSelected
                          ? 'bg-accent-soft font-medium text-accent-strong'
                          : isActive
                            ? 'bg-ground text-ink'
                            : 'text-ink'
                    } ${isActive && isSelected ? 'ring-1 ring-inset ring-accent/30' : ''}`}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
                    {isSelected ? <LuCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                  </li>
                )
              })}
            </ul>,
            document.body,
          )
        : null}
    </>
  )
}
