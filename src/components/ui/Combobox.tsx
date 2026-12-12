import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

export interface ComboOption {
  value: string
  label: string
  /** smaller words beside it ("State", "₹2,100") */
  hint?: string
}

/** At most this many are drawn at once; typing finds the rest. */
const SHOWN = 120

/**
 * The admin's dropdown: a solid, rounded list in the site's colours in place of the browser's own. It can be typed in to find
 * a choice (`searchable`, the default), and with `allowCustom` a name that is not in the list can be used as typed.
 */
export function Combobox({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  invalid,
  allowCustom,
  searchable = true,
  size = 'md',
  icon,
  className = '',
  'aria-label': ariaLabel,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  options: ComboOption[]
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  allowCustom?: boolean
  searchable?: boolean
  size?: 'sm' | 'md'
  icon?: ReactNode
  className?: string
  'aria-label'?: string
}) {
  const listId = useId()
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<CSSProperties>({})

  // the list is drawn over the whole page (cards below cannot cover it), under the box, or above it near the bottom
  useLayoutEffect(() => {
    if (!open) return
    const follow = () => {
      const r = box.current?.getBoundingClientRect()
      if (!r) return
      const below = window.innerHeight - r.bottom
      const up = below < 280 && r.top > below
      setPlace({ position: 'fixed', left: r.left, minWidth: r.width, ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) })
    }
    follow()
    window.addEventListener('scroll', follow, true)
    window.addEventListener('resize', follow)
    return () => {
      window.removeEventListener('scroll', follow, true)
      window.removeEventListener('resize', follow)
    }
  }, [open])

  const chosen = options.find((o) => o.value === value)
  const shownValue = chosen?.label ?? value

  // the names that start with what was typed, then those that only contain it
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    const starts: ComboOption[] = []
    const has: ComboOption[] = []
    for (const o of options) {
      const name = o.label.toLowerCase()
      if (name.startsWith(q)) starts.push(o)
      else if (name.includes(q)) has.push(o)
    }
    return [...starts, ...has]
  }, [options, query])

  const shown = matches.slice(0, SHOWN)
  const typed = query.trim().replace(/\s+/g, ' ').slice(0, 60)
  const custom = allowCustom && typed.length >= 2 && !options.some((o) => o.label.toLowerCase() === typed.toLowerCase()) ? typed : null
  const count = shown.length + (custom ? 1 : 0)

  useEffect(() => {
    // scrolls the list alone, never the page
    const ul = list.current
    const li = open ? (ul?.children[active] as HTMLElement | undefined) : undefined
    if (!ul || !li) return
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight
  }, [active, open])

  function show() {
    if (disabled || open) return
    setQuery('')
    setActive(Math.max(0, options.slice(0, SHOWN).findIndex((o) => o.value === value)))
    setOpen(true)
  }
  function pick(v: string) {
    onChange(v)
    setOpen(false)
  }
  function pickAt(i: number) {
    if (shown[i]) pick(shown[i].value)
    else if (custom && i === shown.length) pick(custom)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show()
      if (count) setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : count - 1)) % count)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open) pickAt(active)
      else show()
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
    }
  }

  const small = size === 'sm'
  return (
    <div ref={box} className={`relative min-w-0 ${className}`}>
      {icon && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">{icon}</span>}
      <input
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && count ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        spellCheck={false}
        readOnly={!searchable}
        disabled={disabled}
        value={open && searchable ? query : shownValue}
        placeholder={open && shownValue ? shownValue : placeholder}
        onChange={(e) => {
          setOpen(true)
          setQuery(e.target.value)
          setActive(0)
        }}
        onFocus={show}
        onClick={show}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={`w-full truncate rounded-xl border bg-white text-heading shadow-sm transition placeholder:text-muted focus:border-orange focus:ring-2 focus:ring-orange/20 focus:outline-none disabled:cursor-not-allowed disabled:bg-search-bg disabled:opacity-70 ${
          small ? 'py-1.5 pr-8 text-[13px] font-medium' : 'py-2.5 pr-10 text-sm'
        } ${icon ? 'pl-9' : small ? 'pl-3' : 'pl-3.5'} ${searchable ? '' : 'cursor-pointer caret-transparent'} ${invalid ? 'border-red-400' : 'border-card-border'}`}
      />
      <ChevronDown size={small ? 14 : 16} className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted transition-transform ${small ? 'right-2.5' : 'right-3'} ${open ? 'rotate-180' : ''}`} aria-hidden />

      {open && createPortal(
        // pressing the list keeps the cursor in the box, so it does not close first
        <div
          style={place}
          className="sj-pop z-[100] max-w-[min(420px,90vw)] overflow-hidden rounded-xl border border-[#e7d3b4] bg-[#fffaf2] shadow-[0_16px_40px_rgba(62,24,21,0.22)]"
          onMouseDown={(e) => e.preventDefault()}
        >
          <ul ref={list} id={listId} role="listbox" className="max-h-64 overflow-y-auto p-1">
            {shown.map((o, i) => (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === value}
                onMouseEnter={() => setActive(i)}
                onClick={() => pickAt(i)}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[13.5px] whitespace-nowrap text-heading ${i === active ? 'bg-[#ffe6c4]' : ''} ${o.value === value ? 'font-semibold' : ''}`}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span className="shrink-0 text-[11.5px] text-muted">{o.hint}</span>}
                <Check size={14} className={`shrink-0 text-orange ${o.value === value ? '' : 'invisible'}`} aria-hidden />
              </li>
            ))}
            {custom && (
              <li
                id={`${listId}-${shown.length}`}
                role="option"
                aria-selected={false}
                onMouseEnter={() => setActive(shown.length)}
                onClick={() => pick(custom)}
                className={`cursor-pointer rounded-lg px-3 py-2 text-[13.5px] font-semibold text-[#b45309] ${active === shown.length ? 'bg-[#ffe6c4]' : ''}`}
              >
                Use “{custom}”
              </li>
            )}
          </ul>
          {!count && <p className="px-3.5 pt-1 pb-3 text-[13px] text-muted">{allowCustom ? 'Type the name to add it.' : 'No match found.'}</p>}
          {matches.length > SHOWN && <p className="border-t border-[#ecd7b5] px-3.5 py-2 text-xs text-muted">{matches.length} in all. Type to find one.</p>}
        </div>,
        document.body,
      )}
    </div>
  )
}
