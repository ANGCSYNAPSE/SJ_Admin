import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Calendar, ChevronDown, Search, Settings2, SquarePen, Trash2 } from 'lucide-react'
import { deleteEvent, fetchEvents } from '../../api/events'
import { apiErrorMessage } from '../../api/client'
import { formatDateTime } from '../../lib/format'
import { computeEventStatus, registrationCount, type EventStatus } from '../../lib/eventStatus'
import { EventStatusBadge } from '../../components/events/EventStatusBadge'
import { EventsCalendar } from '../../components/events/EventsCalendar'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import type { EventItem } from '../../types/api'
import { Loader } from '../../components/ui/Loader'

type Tab = 'active' | 'upcoming' | 'live' | 'completed' | 'draft' | 'cancelled' | 'all'

const TABS: { value: Tab; label: string; statuses: EventStatus[] | null }[] = [
  { value: 'active', label: 'Active', statuses: ['scheduled', 'upcoming', 'live'] },
  { value: 'upcoming', label: 'Upcoming', statuses: ['scheduled', 'upcoming'] },
  { value: 'live', label: 'Live', statuses: ['live'] },
  { value: 'completed', label: 'Expired', statuses: ['completed'] },
  { value: 'draft', label: 'Drafts', statuses: ['draft'] },
  { value: 'cancelled', label: 'Cancelled', statuses: ['cancelled'] },
  { value: 'all', label: 'All', statuses: null },
]

export function Events() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<EventItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('active')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [view, setView] = useState<'table' | 'calendar'>('table')
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetchEvents()
      .then((items) => {
        if (cancelled) return
        setEvents(items)
      })
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err, 'Failed to load events.'))
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const eventTypes = useMemo(() => Array.from(new Set(events.map((e) => e.type))).sort(), [events])

  const tabCounts = useMemo(() => {
    const counts = {} as Record<Tab, number>
    for (const t of TABS) counts[t.value] = events.filter((e) => !t.statuses || t.statuses.includes(computeEventStatus(e))).length
    return counts
  }, [events])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const statuses = TABS.find((t) => t.value === tab)?.statuses
    const list = events.filter((event) => {
      if (statuses && !statuses.includes(computeEventStatus(event))) return false
      if (typeFilter !== 'all' && event.type !== typeFilter) return false
      if (q && !event.title.toLowerCase().includes(q) && !event.location.toLowerCase().includes(q)) return false
      return true
    })
    // what is coming first, soonest at the top; what is past, latest at the top
    const soonestFirst = tab === 'active' || tab === 'upcoming' || tab === 'live'
    return list.sort((a, b) => (soonestFirst ? 1 : -1) * (new Date(a.startDate).getTime() - new Date(b.startDate).getTime()))
  }, [events, search, typeFilter, tab])

  async function confirmDelete() {
    if (!eventToDelete) return
    setIsDeleting(true)
    try {
      await deleteEvent(eventToDelete.id)
      setEvents((prev) => prev.filter((e) => e.id !== eventToDelete.id))
      setEventToDelete(null)
    } catch (err) {
      alert(apiErrorMessage(err, 'Failed to delete this event.'))
    } finally {
      setIsDeleting(false)
    }
  }

  if (isLoading) {
    return <Loader label="Loading events…" />
  }

  if (error) {
    return <p className="text-sm text-red-600">{error}</p>
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === t.value ? 'border-orange bg-orange text-white' : 'border-header-border bg-white text-heading hover:border-orange'
            }`}
          >
            {t.label}
            <span className={`rounded-full px-1.5 text-[10px] ${tab === t.value ? 'bg-white/25' : 'bg-search-bg text-muted'}`}>{tabCounts[t.value]}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex w-[220px] items-center gap-2 rounded-md border border-header-border bg-search-bg px-3 py-2">
            <Search size={14} className="shrink-0 text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events..."
              className="w-full bg-transparent text-xs text-heading placeholder:text-muted focus:outline-none"
            />
          </div>

          <div className="relative">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="appearance-none rounded-md border border-header-border bg-search-bg py-2 pl-3 pr-8 text-xs text-heading focus:border-orange focus:outline-none"
            >
              <option value="all">Type: All Events</option>
              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  Type: {type}
                </option>
              ))}
            </select>
            <ChevronDown size={12} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setView((v) => (v === 'table' ? 'calendar' : 'table'))}
            title={view === 'table' ? 'Switch to calendar view' : 'Switch to table view'}
            aria-pressed={view === 'calendar'}
            className={`rounded-md border p-2.5 transition-colors ${
              view === 'calendar'
                ? 'border-orange bg-orange text-white'
                : 'border-header-border bg-search-bg text-heading hover:bg-white'
            }`}
          >
            <Calendar size={16} />
          </button>
          <Link
            to="/events/new"
            className="rounded-lg bg-orange px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            Create New Event
          </Link>
        </div>
      </div>

      {view === 'calendar' ? (
        <EventsCalendar events={filtered} onSelectEvent={(event) => navigate(`/events/${event.id}/manage`)} />
      ) : (
        <div className="w-full overflow-hidden rounded-xl border border-card-border-alt bg-white">
          <div className="flex items-center bg-[#fcfaf2] px-6 py-3.5">
            <p className="flex-1 text-[11px] font-bold text-[#666]">EVENT NAME</p>
            <p className="w-[180px] shrink-0 text-[11px] font-bold text-[#666]">TYPE</p>
            <p className="w-40 shrink-0 text-[11px] font-bold text-[#666]">LOCATION</p>
            <p className="w-[140px] shrink-0 text-[11px] font-bold text-[#666]">DATE & TIME</p>
            <p className="w-[130px] shrink-0 text-[11px] font-bold text-[#666]">JOINED</p>
            <p className="w-[100px] shrink-0 text-[11px] font-bold text-[#666]">STATUS</p>
            <p className="w-24 shrink-0 text-right text-[11px] font-bold text-[#666]">ACTIONS</p>
          </div>

          {filtered.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted">No events match these filters.</p>
          ) : (
            filtered.map((event) => (
              <div
                key={event.id}
                className="flex items-center border-b border-card-border-alt bg-[#fffdf9] px-6 py-3.5 last:border-b-0"
              >
                <Link to={`/events/${event.id}/manage`} className="flex-1 truncate pr-4 text-xs font-semibold text-heading hover:text-orange">
                  {event.title}
                </Link>
                <p className="w-[180px] shrink-0 truncate pr-2 text-xs text-body">{event.type}</p>
                <p className="w-40 shrink-0 truncate pr-2 text-xs text-muted">{event.location}</p>
                <p className="w-[140px] shrink-0 pr-2 text-xs text-body">{formatDateTime(event.startDate)}</p>
                <JoinedCell event={event} />
                <div className="w-[100px] shrink-0">
                  <EventStatusBadge status={computeEventStatus(event)} />
                </div>
                <div className="flex w-24 shrink-0 items-center justify-end gap-2">
                  <Link to={`/events/${event.id}/manage`} title="Registrations, reviews and certificates" className="text-heading hover:text-orange">
                    <Settings2 size={14} />
                  </Link>
                  <Link to={`/events/${event.id}/edit`} title="Edit event" className="text-orange hover:text-orange-active">
                    <SquarePen size={14} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setEventToDelete(event)}
                    title="Delete event"
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {eventToDelete && (
        <ConfirmDialog
          title="Delete Event?"
          description={`Are you sure you want to delete "${eventToDelete.title}"? This action cannot be undone.`}
          isConfirming={isDeleting}
          onConfirm={confirmDelete}
          onCancel={() => setEventToDelete(null)}
        />
      )}
    </div>
  )
}

/** Attendees · volunteers · artists who joined (not counting cancelled or turned down), and how many wait for a decision. */
function JoinedCell({ event }: { event: EventItem }) {
  if (!event.counts) return <p className="w-[130px] shrink-0 text-xs text-muted">—</p>
  const total = registrationCount(event)
  const waiting = registrationCount(event, { status: 'pending' })
  return (
    <div className="flex w-[130px] shrink-0 flex-col">
      <p className="text-xs font-semibold text-heading">{total.toLocaleString('en-IN')}</p>
      <p className="text-[10px] text-muted">
        {registrationCount(event, { role: 'attendee' })} att · {registrationCount(event, { role: 'volunteer' })} vol · {registrationCount(event, { role: 'artist' })} art
      </p>
      {waiting > 0 && <p className="text-[10px] font-semibold text-orange">{waiting} waiting</p>}
    </div>
  )
}
