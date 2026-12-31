import { api } from '../../api/client'
import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react'

/**
 * A date (and time) field drawn the same in every browser. A click anywhere on the field opens a small calendar under it,
 * with the time below the month when `withTime` is on.
 *
 * The value is the same text a native input would hold, so it can replace one without other changes:
 *   withTime: "YYYY-MM-DDTHH:mm" (local time)    date only: "YYYY-MM-DD"    nothing chosen: ""
 */
type Props = {
  value: string
  onChange: (value: string) => void
  alignEnd?: boolean
  showSevas?: boolean
  withTime?: boolean
  id?: string
  placeholder?: string
  /** Earliest / latest day that can be picked, as "YYYY-MM-DD" (a longer value is cut to its day). */
  min?: string
  max?: string
  disabled?: boolean
  /** A blank field is allowed: shows a Clear button. */
  clearable?: boolean
  className?: string
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)
const pad = (n: number) => String(n).padStart(2, '0')
const dayText = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`

type Parts = { y: number; m: number; d: number; h: number; min: number }

function parse(value: string): Parts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value)
  if (!match) return null
  return { y: +match[1], m: +match[2] - 1, d: +match[3], h: +(match[4] ?? 9), min: +(match[5] ?? 0) }
}

const format = (p: Parts, withTime: boolean) => (withTime ? `${dayText(p.y, p.m, p.d)}T${pad(p.h)}:${pad(p.min)}` : dayText(p.y, p.m, p.d))

function label(p: Parts, withTime: boolean) {
  const date = `${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}`
  if (!withTime) return date
  const h12 = p.h % 12 || 12
  return `${date}, ${h12}:${pad(p.min)} ${p.h < 12 ? 'AM' : 'PM'}`
}

export function DateTimePicker({ alignEnd, showSevas, value, onChange, withTime = false, id, placeholder, min, max, disabled, clearable = true, className = '' }: Props) {
  const chosen = parse(value)
  const [open, setOpen] = useState(false)
  const now = new Date()
  const [view, setView] = useState({ y: chosen?.y ?? now.getFullYear(), m: chosen?.m ?? now.getMonth() })
  type Booking = { title: string; by?: string; first: string; last: string; dates?: string[]; confirmed: boolean }
  const [preview, setPreview] = useState('')
  const [calendar, setCalendar] = useState<{ month: string; entries?: Booking[] }>()
  const month = dayText(view.y, view.m, 1)
  useEffect(() => {
    if (!open || !showSevas) return
    const controller = new AbortController()
    api.get<{ data: Booking[] }>('/donations/calendar', {
      params: { from: month, days: new Date(view.y, view.m + 1, 0).getDate() }, signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setCalendar({ month, entries: data.data })
    }).catch(() => {
      if (!controller.signal.aborted) setCalendar({ month })
    })
    return () => controller.abort()
  }, [open, showSevas, month, view.y, view.m])
  const bookings = (day: string) => calendar?.month === month ? calendar.entries?.filter((e) =>
    e.dates ? e.dates.includes(day) : e.first <= day && day <= e.last
  ).map((e) => [e.title, e.by, !e.confirmed && 'Requested'].filter(Boolean).join(' · ')) ?? [] : []
  const box = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const minDay = min?.slice(0, 10)
  const maxDay = max?.slice(0, 10)

  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  function toggle() {
    if (disabled) return
    if (!open) setView({ y: chosen?.y ?? now.getFullYear(), m: chosen?.m ?? now.getMonth() })
    setOpen(!open)
  }

  const blocked = (day: string) => Boolean((minDay && day < minDay) || (maxDay && day > maxDay))
  const pick = (patch: Partial<Parts>) => {
    const base: Parts = chosen ?? { y: view.y, m: view.m, d: 1, h: 9, min: 0 }
    onChange(format({ ...base, ...patch }, withTime))
  }
  const shift = (by: number) => setView(({ y, m }) => ({ y: y + Math.floor((m + by) / 12), m: (((m + by) % 12) + 12) % 12 }))

  // the days of the month, Monday first, with blanks before the 1st
  const first = (new Date(view.y, view.m, 1).getDay() + 6) % 7
  const count = new Date(view.y, view.m + 1, 0).getDate()
  const cells = [...Array<null>(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)]
  const today = dayText(now.getFullYear(), now.getMonth(), now.getDate())
  const hour12 = chosen ? chosen.h % 12 || 12 : null
  const pm = chosen ? chosen.h >= 12 : false
  const setHour = (h12: number, isPm: boolean) => pick({ h: (h12 % 12) + (isPm ? 12 : 0) })
  const timeBtn = (on: boolean) =>
    `rounded-md px-0 py-1 text-[12px] font-semibold transition-colors ${on ? 'bg-orange text-white' : 'text-heading hover:bg-search-bg'}`

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        className={`flex w-full items-center gap-2.5 rounded-lg border bg-white py-2.5 pl-3.5 pr-9 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
          open ? 'border-orange ring-2 ring-orange/15' : 'border-card-border hover:border-orange/60'
        }`}
      >
        <CalendarDays size={16} className="shrink-0 text-orange" aria-hidden />
        <span className={`flex-1 truncate ${chosen ? 'text-heading' : 'text-muted'}`}>
          {chosen ? label(chosen, withTime) : (placeholder ?? (withTime ? 'Choose date and time' : 'Choose a date'))}
        </span>
      </button>
      {clearable && chosen && !disabled && (
        <button
          type="button"
          aria-label="Clear"
          onClick={() => {
            onChange('')
            setOpen(false)
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-search-bg hover:text-heading"
        >
          <X size={14} />
        </button>
      )}

      <div
        id={panelId}
        role="dialog"
        aria-label={withTime ? 'Choose date and time' : 'Choose a date'}
        hidden={!open}
        className={`absolute left-0 ${alignEnd ? 'sm:left-auto sm:right-0' : ''} top-full z-40 mt-2 rounded-xl border border-card-border-alt bg-white p-3 shadow-[0_18px_40px_rgba(43,34,34,0.16)] ${withTime ? 'w-[min(540px,calc(100vw-5rem))]' : 'w-[min(296px,100%)]'}`}
      >
        {open && (
          <div className={withTime ? 'grid gap-3 sm:grid-cols-[272px_1fr]' : ''}>
            <div>
              {showSevas && calendar?.month === month && !calendar.entries && <p role="status">Schedule unavailable</p>}
              <div className="mb-2 flex items-center justify-between">
                <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="rounded-md p-1.5 text-heading hover:bg-search-bg">
                  <ChevronLeft size={16} />
                </button>
                <div className="flex items-center gap-1">
                  <select aria-label="Month" value={view.m} onChange={(e) => setView((v) => ({ ...v, m: +e.target.value }))} className="rounded-md bg-transparent px-1 py-0.5 text-sm font-bold text-maroon hover:bg-search-bg focus:outline-none">
                    {MONTHS.map((name, i) => (
                      <option key={name} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Year"
                    type="number"
                    value={view.y}
                    onChange={(e) => e.target.value.length === 4 && setView((v) => ({ ...v, y: +e.target.value }))}
                    className="w-[64px] rounded-md bg-transparent px-1 py-0.5 text-sm font-bold text-maroon hover:bg-search-bg focus:outline-none"
                  />
                </div>
                <button type="button" onClick={() => shift(1)} aria-label="Next month" className="rounded-md p-1.5 text-heading hover:bg-search-bg">
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-0.5 text-center">
                {DAYS.map((d) => (
                  <span key={d} className="py-1 text-[11px] font-semibold text-muted">
                    {d}
                  </span>
                ))}
                {cells.map((d, i) => {
                  if (d === null) return <span key={`b${i}`} />
                  const day = dayText(view.y, view.m, d)
                  const labels = bookings(day)
                  const on = chosen && dayText(chosen.y, chosen.m, chosen.d) === day
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={blocked(day)}
                      onClick={() => {
                        pick({ y: view.y, m: view.m, d })
                        if (!withTime) setOpen(false)
                      }}
                      aria-pressed={Boolean(on)}
                      onFocus={showSevas ? () => setPreview(day) : undefined}
                      onMouseEnter={showSevas ? () => setPreview(day) : undefined}
                      title={labels.join('\n') || undefined}
                      aria-label={`${d} ${MONTHS[view.m]} ${view.y} ${labels.join(', ')}`}
                      className={`min-w-0 h-9 rounded-lg text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                        on ? 'bg-orange font-bold text-white' : day === today ? 'font-bold text-orange ring-1 ring-orange/40 hover:bg-search-bg' : 'text-heading hover:bg-search-bg'
                      }`}
                    >
                      {d}
                      {labels.length > 0 && <span className="block truncate text-[9px] leading-3">{labels.length > 1 ? labels.length + ' sevas' : labels[0]}</span>}
                    </button>
                  )
                })}
              </div>
              {showSevas && preview.startsWith(month.slice(0, 7)) && bookings(preview).length > 0 && (
                <div className="mt-2 max-h-24 overflow-y-auto rounded-lg bg-search-bg p-2 text-xs" aria-live="polite">
                  {bookings(preview).map((name, i) => <p key={i}>{preview.slice(-2)} · {name}</p>)}
                </div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-card-border pt-2">
                <button
                  type="button"
                  disabled={blocked(today)}
                  onClick={() => {
                    setView({ y: now.getFullYear(), m: now.getMonth() })
                    pick({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate() })
                    if (!withTime) setOpen(false)
                  }}
                  className="text-[12px] font-semibold text-orange hover:underline disabled:opacity-40"
                >
                  Today
                </button>
                {!withTime && (
                  <button type="button" onClick={() => setOpen(false)} className="text-[12px] font-semibold text-body hover:text-heading">
                    Close
                  </button>
                )}
              </div>
            </div>

            {withTime && (
              <div className="flex flex-col border-t border-card-border pt-3 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
                <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-maroon">
                  <Clock size={13} /> Time {chosen && <span className="font-semibold text-body">· {label(chosen, true).split(', ')[1]}</span>}
                </p>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Hour</p>
                <div className="mt-1 grid grid-cols-6 gap-1">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                    <button key={h} type="button" onClick={() => setHour(h, pm)} className={timeBtn(hour12 === h)}>
                      {h}
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted">Minute</p>
                <div className="mt-1 grid grid-cols-6 gap-1">
                  {MINUTES.map((m) => (
                    <button key={m} type="button" onClick={() => pick({ min: m })} className={timeBtn(chosen?.min === m)}>
                      {pad(m)}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-search-bg p-1">
                  {(['AM', 'PM'] as const).map((half) => (
                    <button key={half} type="button" onClick={() => setHour(hour12 ?? 9, half === 'PM')} className={timeBtn(Boolean(chosen) && pm === (half === 'PM'))}>
                      {half}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setOpen(false)} className="mt-auto self-end rounded-lg bg-orange px-4 py-1.5 pt-1.5 text-[13px] font-semibold text-white hover:opacity-90 max-sm:mt-3">
                  Done
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
