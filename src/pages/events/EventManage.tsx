import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  Award,
  Ban,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  RotateCcw,
  SquarePen,
  Star,
  StickyNote,
  X,
} from 'lucide-react'
import {
  announceEvent,
  bulkUpdateEventRegistrations,
  fetchEvent,
  fetchEventCertificates,
  fetchEventRegistrations,
  fetchEventReviews,
  fetchLegacyVolunteers,
  issueEventCertificates,
  moderateEventReview,
  revokeCertificate,
  updateEvent,
  updateEventRegistration,
  type LegacyEventVolunteer,
  type RegistrationChange,
} from '../../api/events'
import { apiErrorMessage } from '../../api/client'
import { formatDate, formatDateTime } from '../../lib/format'
import { computeEventStatus } from '../../lib/eventStatus'
import { EventStatusBadge } from '../../components/events/EventStatusBadge'
import { Loader } from '../../components/ui/Loader'
import { useToast } from '../../components/ui/Toast'
import type { Attendance, Certificate, EventItem, EventRegistration, EventRegistrationStatus, EventReview, EventRole } from '../../types/api'

type Tab = EventRole | 'reviews' | 'certificates' | 'legacy'

const ROLE_TABS: { value: EventRole; label: string }[] = [
  { value: 'attendee', label: 'Attendees' },
  { value: 'volunteer', label: 'Volunteers' },
  { value: 'artist', label: 'Artists' },
]

const STATUS_STYLES: Record<EventRegistrationStatus, string> = {
  pending: 'bg-[#fff9e6] text-[#d39e00]',
  approved: 'bg-success/10 text-success',
  rejected: 'bg-red-50 text-red-600',
  cancelled: 'bg-[#eef0f3] text-muted',
}

const RULE_TEXT: Record<string, string> = {
  none: 'No certificates for this event (change it in Edit).',
  enrolled: 'Everyone approved gets an enrolment certificate.',
  participated: 'Approved volunteers and artists get a participation certificate.',
  attended: 'Everyone marked present gets a participation certificate.',
  completed: 'Volunteers and artists marked present get a participation certificate.',
}

const SITE = 'https://www.shyamjagat.com'

const list = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === 'string' && value ? value.split(',').map((v) => v.trim()) : []

function downloadCsv(event: EventItem, rows: EventRegistration[]) {
  const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = ['Name', 'Devotee no', 'Email', 'Mobile', 'Place', 'Role', 'Status', 'Attendance', 'Skills / art', 'Their note', 'Team note', 'Joined']
  const body = rows.map((r) => [
    r.fullName,
    r.devoteeNo,
    r.email,
    r.mobile,
    r.location || [r.volunteerCity, r.volunteerState].filter(Boolean).join(', '),
    r.role,
    r.status,
    r.attendance,
    r.role === 'artist' ? [r.performanceType, r.primarySpecialty].filter(Boolean).join(' · ') : list(r.volunteerSkills).join(', '),
    r.note,
    r.adminNote,
    formatDateTime(r.createdAt),
  ])
  const blob = new Blob(['﻿' + [head, ...body].map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${event.slug || 'event'}-registrations.csv`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/**
 * One event, run from here: who joined (attendees, volunteers, artists), approving them and marking attendance, telling its
 * audience, cancelling it, publishing reviews and issuing certificates.
 */
export function EventManage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const [event, setEvent] = useState<EventItem | null>(null)
  const [registrations, setRegistrations] = useState<EventRegistration[]>([])
  const [reviews, setReviews] = useState<EventReview[]>([])
  const [certificates, setCertificates] = useState<Certificate[]>([])
  const [legacy, setLegacy] = useState<LegacyEventVolunteer[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('attendee')
  const [statusFilter, setStatusFilter] = useState<EventRegistrationStatus | 'all'>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      fetchEvent(id),
      fetchEventRegistrations(id),
      fetchEventReviews(id).catch(() => []),
      fetchEventCertificates(id).catch(() => []),
      fetchLegacyVolunteers(id).catch(() => []),
    ])
      .then(([found, regs, revs, certs, old]) => {
        if (cancelled) return
        setEvent(found)
        setRegistrations(regs)
        setReviews(revs)
        setCertificates(certs)
        setLegacy(old)
        // the role with someone waiting opens first
        const waiting = ROLE_TABS.find((t) => regs.some((r) => r.role === t.value && r.status === 'pending'))
        const anyone = ROLE_TABS.find((t) => regs.some((r) => r.role === t.value))
        if (waiting ?? anyone) setTab((waiting ?? anyone)!.value)
      })
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err, 'Failed to load this event.'))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const byRole = useMemo(() => {
    const out: Record<EventRole, EventRegistration[]> = { attendee: [], volunteer: [], artist: [] }
    for (const r of registrations) out[r.role]?.push(r)
    return out
  }, [registrations])

  const rows = useMemo(() => {
    if (tab !== 'attendee' && tab !== 'volunteer' && tab !== 'artist') return []
    return byRole[tab].filter((r) => statusFilter === 'all' || r.status === statusFilter)
  }, [byRole, tab, statusFilter])

  if (error) return <p className="text-sm text-red-600">{error}</p>
  if (!event) return <Loader label="Loading event…" />

  const status = computeEventStatus(event)
  const isCancelled = event.status === 'cancelled'
  const canAnnounce = status === 'upcoming' || status === 'live'
  const roleTab = tab === 'attendee' || tab === 'volunteer' || tab === 'artist'

  async function run(key: string, work: () => Promise<string | void>) {
    setBusy(key)
    try {
      const message = await work()
      if (message) toast.success(message)
    } catch (err) {
      toast.error(apiErrorMessage(err, 'That did not work.'))
    } finally {
      setBusy(null)
    }
  }

  const replaceRegistrations = (changed: EventRegistration[]) => {
    const byId = new Map(changed.map((r) => [r.id, r]))
    // the list rows carry the person's details; the saved rows only the registration's own fields
    setRegistrations((prev) => prev.map((r) => (byId.has(r.id) ? { ...r, ...byId.get(r.id)! } : r)))
  }

  const change = (registration: EventRegistration, patch: RegistrationChange) =>
    run(`row:${registration.id}`, async () => {
      replaceRegistrations([await updateEventRegistration(event.id, registration.id, patch)])
      return 'Saved.'
    })

  const bulk = (patch: { status?: 'approved' | 'rejected'; attendance?: Attendance }) =>
    run('bulk', async () => {
      const ids = [...selected]
      replaceRegistrations(await bulkUpdateEventRegistrations(event.id, ids, patch))
      setSelected(new Set())
      return `${ids.length} updated.`
    })

  const editNote = (registration: EventRegistration) => {
    const note = window.prompt(`Team note for ${registration.fullName} (only the team sees it)`, registration.adminNote ?? '')
    if (note === null) return
    void change(registration, { adminNote: note.trim() || null })
  }

  const setEventStatus = (next: 'published' | 'draft' | 'cancelled', reason?: string) =>
    run('status', async () => {
      const updated = await updateEvent(event.id, { status: next, ...(reason !== undefined ? { cancelReason: reason || null } : {}) })
      setEvent((prev) => ({ ...prev!, ...updated }))
      setCancelOpen(false)
      return next === 'cancelled' ? 'Event cancelled. Everyone who joined has been told.' : next === 'published' ? 'Published.' : 'Moved to drafts.'
    })

  const counts = (role: EventRole) => {
    const items = byRole[role]
    return {
      approved: items.filter((r) => r.status === 'approved').length,
      pending: items.filter((r) => r.status === 'pending').length,
    }
  }

  const tabButton = (value: Tab, label: string, badge?: number) => (
    <button
      key={value}
      type="button"
      onClick={() => {
        setTab(value)
        setSelected(new Set())
        setStatusFilter('all')
      }}
      className={`flex items-center gap-1.5 border-b-2 px-3 pb-2.5 text-[13px] font-semibold transition-colors ${
        tab === value ? 'border-orange text-orange' : 'border-transparent text-muted hover:text-heading'
      }`}
    >
      {label}
      {badge ? <span className="rounded-full bg-orange px-1.5 text-[10px] text-white">{badge}</span> : null}
    </button>
  )

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))

  return (
    <div className="flex flex-col gap-6">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-header-border bg-white p-6">
        <div className="flex min-w-0 flex-col gap-2">
          <Link to="/events" className="text-xs font-semibold text-muted hover:text-orange">
            ← All events
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="truncate text-xl font-semibold text-heading">{event.title}</h1>
            <EventStatusBadge status={status} />
          </div>
          <p className="text-[13px] text-muted">
            {formatDateTime(event.startDate)}
            {event.endDate ? ` – ${formatDateTime(event.endDate)}` : ''} · {[event.area, event.city, event.state].filter(Boolean).join(', ') || event.location}
          </p>
          {status === 'scheduled' && event.publishAt && <p className="text-xs text-[#7c3aed]">Shows on the website from {formatDateTime(event.publishAt)}.</p>}
          {isCancelled && <p className="text-xs text-red-600">Cancelled{event.cancelReason ? `: ${event.cancelReason}` : '.'}</p>}
          {event.announcedAt && <p className="text-xs text-muted">Audience told on {formatDateTime(event.announcedAt)}.</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {event.slug && (status === 'upcoming' || status === 'live' || status === 'completed') && (
            <a
              href={`${SITE}/events/${event.slug}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-header-border px-3 py-2 text-xs font-semibold text-heading hover:bg-search-bg"
            >
              <ExternalLink size={13} /> View
            </a>
          )}
          <Link
            to={`/events/${event.id}/edit`}
            className="flex items-center gap-1.5 rounded-lg border border-header-border px-3 py-2 text-xs font-semibold text-heading hover:bg-search-bg"
          >
            <SquarePen size={13} /> Edit
          </Link>
          {canAnnounce && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => run('announce', () => announceEvent(event.id))}
              title="Send its audience a notification now (only those not told yet)"
              className="flex items-center gap-1.5 rounded-lg border border-header-border px-3 py-2 text-xs font-semibold text-heading hover:bg-search-bg disabled:opacity-60"
            >
              {busy === 'announce' ? <Loader2 size={13} className="animate-spin" /> : <Megaphone size={13} />} Announce
            </button>
          )}
          {status === 'draft' && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setEventStatus('published')}
              className="flex items-center gap-1.5 rounded-lg bg-orange px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              <Check size={13} /> Publish
            </button>
          )}
          {isCancelled ? (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => setEventStatus('draft')}
              className="flex items-center gap-1.5 rounded-lg border border-header-border px-3 py-2 text-xs font-semibold text-heading hover:bg-search-bg disabled:opacity-60"
            >
              <RotateCcw size={13} /> Reopen as draft
            </button>
          ) : (
            status !== 'completed' && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => setCancelOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                <Ban size={13} /> Cancel event
              </button>
            )
          )}
        </div>
      </div>

      {/* numbers */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat
          label="Attendees"
          value={counts('attendee').approved}
          of={event.allowAttendees === false ? null : event.registrationLimit}
          pending={counts('attendee').pending}
          off={event.allowAttendees === false}
        />
        <Stat label="Volunteers" value={counts('volunteer').approved} of={event.volunteersNeeded || null} pending={counts('volunteer').pending} />
        <Stat label="Artists" value={counts('artist').approved} of={event.artistsNeeded || null} pending={counts('artist').pending} />
        <Stat label="Reviews" value={reviews.filter((r) => r.status === 'published').length} pending={reviews.filter((r) => r.status === 'pending').length} />
        <Stat label="Certificates" value={certificates.filter((c) => c.status === 'issued').length} />
      </div>

      <div className="flex flex-col rounded-2xl border border-header-border bg-white">
        <div className="flex flex-wrap gap-1 border-b border-card-border-alt px-4 pt-4">
          {ROLE_TABS.map((t) => tabButton(t.value, `${t.label} (${byRole[t.value].length})`, counts(t.value).pending))}
          {tabButton('reviews', `Reviews (${reviews.length})`, reviews.filter((r) => r.status === 'pending').length)}
          {tabButton('certificates', `Certificates (${certificates.length})`)}
          {legacy.length > 0 && tabButton('legacy', `Old form sign-ups (${legacy.length})`)}
        </div>

        {roleTab && (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2 px-6 py-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as EventRegistrationStatus | 'all')}
                className="rounded-md border border-header-border bg-search-bg px-3 py-1.5 text-xs text-heading"
              >
                <option value="all">All statuses</option>
                <option value="pending">Waiting</option>
                <option value="approved">Approved</option>
                <option value="rejected">Turned down</option>
                <option value="cancelled">Cancelled</option>
              </select>
              {selected.size > 0 && (
                <div className="flex items-center gap-2 rounded-lg bg-search-bg px-3 py-1.5">
                  <span className="text-xs font-semibold text-heading">{selected.size} selected</span>
                  <BulkButton onClick={() => bulk({ status: 'approved' })} disabled={busy !== null}>
                    Approve
                  </BulkButton>
                  <BulkButton onClick={() => bulk({ status: 'rejected' })} disabled={busy !== null}>
                    Turn down
                  </BulkButton>
                  <BulkButton onClick={() => bulk({ attendance: 'present' })} disabled={busy !== null}>
                    Present
                  </BulkButton>
                  <BulkButton onClick={() => bulk({ attendance: 'absent' })} disabled={busy !== null}>
                    Absent
                  </BulkButton>
                  {busy === 'bulk' && <Loader2 size={13} className="animate-spin text-orange" />}
                </div>
              )}
              <button
                type="button"
                onClick={() => downloadCsv(event, rows)}
                disabled={!rows.length}
                className="ml-auto flex items-center gap-1.5 rounded-md border border-header-border px-3 py-1.5 text-xs font-semibold text-heading hover:bg-search-bg disabled:opacity-50"
              >
                <Download size={13} /> Export CSV
              </button>
            </div>

            <div className="flex items-center bg-[#fcfaf2] px-6 py-3 text-[11px] font-bold text-[#666]">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))}
                className="mr-4 accent-orange"
                aria-label="Select all"
              />
              <p className="flex-1">PERSON</p>
              <p className="w-[220px] shrink-0">{tab === 'artist' ? 'ART' : tab === 'volunteer' ? 'SKILLS' : 'NOTE'}</p>
              <p className="w-[100px] shrink-0">JOINED</p>
              <p className="w-[90px] shrink-0">STATUS</p>
              <p className="w-[110px] shrink-0">ATTENDANCE</p>
              <p className="w-[120px] shrink-0 text-right">ACTIONS</p>
            </div>

            {rows.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted">Nobody here yet.</p>
            ) : (
              rows.map((r) => (
                <div key={r.id} className="flex items-center border-b border-card-border-alt px-6 py-3 last:border-b-0">
                  <input
                    type="checkbox"
                    checked={selected.has(r.id)}
                    onChange={() =>
                      setSelected((prev) => {
                        const next = new Set(prev)
                        if (next.has(r.id)) next.delete(r.id)
                        else next.add(r.id)
                        return next
                      })
                    }
                    className="mr-4 accent-orange"
                    aria-label={`Select ${r.fullName}`}
                  />
                  <div className="flex min-w-0 flex-1 flex-col pr-3">
                    <p className="truncate text-xs font-semibold text-heading">
                      {r.fullName}
                      {r.devoteeNo && <span className="ml-1.5 font-normal text-muted">#{r.devoteeNo}</span>}
                    </p>
                    <p className="truncate text-[11px] text-muted">{[r.mobile, r.email].filter(Boolean).join(' · ')}</p>
                    <p className="truncate text-[11px] text-muted">{r.location || [r.volunteerCity, r.volunteerState].filter(Boolean).join(', ')}</p>
                    {r.adminNote && <p className="truncate text-[11px] text-[#7c3aed]">Team: {r.adminNote}</p>}
                  </div>
                  <div className="w-[220px] shrink-0 pr-3 text-[11px] text-body">
                    {r.role === 'artist' && (
                      <p className="truncate font-semibold">{[r.performanceType, r.primarySpecialty].filter(Boolean).join(' · ') || '—'}</p>
                    )}
                    {r.role === 'artist' && r.experience && <p className="truncate text-muted">{r.experience}</p>}
                    {r.role === 'volunteer' && <p className="line-clamp-2">{list(r.volunteerSkills).join(', ') || '—'}</p>}
                    {r.note && <p className="line-clamp-2 text-muted">“{r.note}”</p>}
                  </div>
                  <p className="w-[100px] shrink-0 text-[11px] text-body">{formatDate(r.createdAt)}</p>
                  <div className="w-[90px] shrink-0">
                    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[r.status]}`}>
                      {r.status === 'rejected' ? 'turned down' : r.status}
                    </span>
                    {r.status === 'cancelled' && r.cancelledBy && <p className="text-[10px] text-muted">by {r.cancelledBy === 'user' ? 'them' : 'team'}</p>}
                  </div>
                  <div className="w-[110px] shrink-0">
                    <select
                      value={r.attendance}
                      disabled={busy !== null || r.status !== 'approved'}
                      onChange={(e) => change(r, { attendance: e.target.value as Attendance })}
                      className="rounded-md border border-header-border bg-white px-2 py-1 text-[11px] text-heading disabled:opacity-50"
                    >
                      <option value="unknown">Not marked</option>
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                    </select>
                  </div>
                  <div className="flex w-[120px] shrink-0 items-center justify-end gap-2">
                    {busy === `row:${r.id}` && <Loader2 size={13} className="animate-spin text-orange" />}
                    {r.status !== 'approved' && (
                      <IconButton title="Approve" onClick={() => change(r, { status: 'approved' })} disabled={busy !== null} className="text-success">
                        <Check size={15} />
                      </IconButton>
                    )}
                    {r.status === 'pending' && (
                      <IconButton title="Turn down" onClick={() => change(r, { status: 'rejected' })} disabled={busy !== null} className="text-red-500">
                        <X size={15} />
                      </IconButton>
                    )}
                    {r.status === 'approved' && (
                      <IconButton
                        title="Cancel this registration"
                        onClick={() => window.confirm(`Cancel ${r.fullName}'s registration? They will be told.`) && change(r, { status: 'cancelled' })}
                        disabled={busy !== null}
                        className="text-red-500"
                      >
                        <Ban size={14} />
                      </IconButton>
                    )}
                    <IconButton title="Team note" onClick={() => editNote(r)} disabled={busy !== null} className="text-heading">
                      <StickyNote size={14} />
                    </IconButton>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="flex flex-col">
            {event.reviewsEnabled === false && <p className="px-6 pt-4 text-xs text-muted">Reviews are turned off for this event.</p>}
            {reviews.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted">No reviews yet. They can be written after the event ends.</p>
            ) : (
              reviews.map((review) => (
                <div key={review.id} className="flex items-start gap-4 border-b border-card-border-alt px-6 py-4 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-heading">{review.fullName}</p>
                      <span className="flex text-orange">
                        {Array.from({ length: 5 }, (_, i) => (
                          <Star key={i} size={12} fill={i < review.rating ? 'currentColor' : 'none'} />
                        ))}
                      </span>
                      <span className="text-[11px] text-muted">{formatDate(review.createdAt)}</span>
                    </div>
                    {review.body && <p className="text-[13px] text-body">{review.body}</p>}
                  </div>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${review.status === 'published' ? 'bg-success/10 text-success' : review.status === 'hidden' ? 'bg-[#eef0f3] text-muted' : 'bg-[#fff9e6] text-[#d39e00]'}`}>
                    {review.status === 'pending' ? 'waiting' : review.status}
                  </span>
                  {review.status !== 'published' && (
                    <IconButton
                      title="Publish on the event page"
                      disabled={busy !== null}
                      className="text-success"
                      onClick={() =>
                        run(`review:${review.id}`, async () => {
                          const saved = await moderateEventReview(event.id, review.id, 'published')
                          setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, status: saved.status } : r)))
                          return 'Published.'
                        })
                      }
                    >
                      <Eye size={15} />
                    </IconButton>
                  )}
                  {review.status !== 'hidden' && (
                    <IconButton
                      title="Hide"
                      disabled={busy !== null}
                      className="text-heading"
                      onClick={() =>
                        run(`review:${review.id}`, async () => {
                          const saved = await moderateEventReview(event.id, review.id, 'hidden')
                          setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, status: saved.status } : r)))
                          return 'Hidden.'
                        })
                      }
                    >
                      <EyeOff size={15} />
                    </IconButton>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'certificates' && (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-3 px-6 py-4">
              <p className="text-[13px] text-body">{RULE_TEXT[event.certificateRule ?? 'none']}</p>
              {event.certificateRule && event.certificateRule !== 'none' && (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() =>
                    run('issue', async () => {
                      const message = await issueEventCertificates(event.id)
                      setCertificates(await fetchEventCertificates(event.id))
                      return message
                    })
                  }
                  className="ml-auto flex items-center gap-1.5 rounded-lg bg-orange px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {busy === 'issue' ? <Loader2 size={13} className="animate-spin" /> : <Award size={13} />} Issue certificates
                </button>
              )}
            </div>
            {certificates.length === 0 ? (
              <p className="px-6 pb-10 text-center text-sm text-muted">No certificates issued yet.</p>
            ) : (
              certificates.map((c) => (
                <div key={c.id} className="flex items-center gap-4 border-t border-card-border-alt px-6 py-3">
                  <p className="w-[130px] shrink-0 font-mono text-xs text-heading">{c.number}</p>
                  <p className="flex-1 truncate text-xs text-heading">{c.fullName}</p>
                  <p className="w-[160px] shrink-0 text-[11px] text-muted">{c.kind === 'event_enrollment' ? 'Enrolment' : 'Participation'}</p>
                  <p className="w-[100px] shrink-0 text-[11px] text-body">{formatDate(c.issuedAt)}</p>
                  {c.status === 'issued' ? (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => {
                        const reason = window.prompt(`Why is ${c.number} being revoked?`)
                        if (!reason || reason.trim().length < 3) return
                        void run(`cert:${c.id}`, async () => {
                          const saved = await revokeCertificate(c.id, reason.trim())
                          setCertificates((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: saved.status, revokeReason: reason.trim() } : x)))
                          return 'Certificate revoked.'
                        })
                      }}
                      className="w-[70px] shrink-0 text-right text-[11px] font-semibold text-red-500 hover:underline"
                    >
                      Revoke
                    </button>
                  ) : (
                    <p className="w-[70px] shrink-0 text-right text-[11px] text-red-500" title={c.revokeReason ?? undefined}>
                      Revoked
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'legacy' && (
          <div className="flex flex-col">
            <p className="px-6 pt-4 text-xs text-muted">Sign-ups from the older volunteer form, made without an account.</p>
            {legacy.map((v) => (
              <div key={v.id} className="flex items-center gap-4 border-b border-card-border-alt px-6 py-3 last:border-b-0">
                <p className="flex-1 truncate text-xs font-semibold text-heading">{v.fullName}</p>
                <p className="w-[200px] shrink-0 truncate text-[11px] text-body">{v.email}</p>
                <p className="w-[120px] shrink-0 text-[11px] text-body">{v.phone}</p>
                <p className="w-[220px] shrink-0 truncate text-[11px] text-muted">{v.message}</p>
                <p className="w-[100px] shrink-0 text-[11px] text-muted">{formatDate(v.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
            <p className="text-lg font-semibold text-heading">Cancel this event?</p>
            <p className="text-[13px] text-body">
              Everyone who joined ({registrations.filter((r) => r.status === 'pending' || r.status === 'approved').length}) is told. The event and its
              registrations are kept, and you can reopen it later.
            </p>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value.slice(0, 1000))}
              rows={3}
              className="w-full resize-none rounded-lg border border-card-border px-3.5 py-2.5 text-sm text-heading focus:border-orange focus:outline-none"
              placeholder="Reason, shown to those who joined (optional)"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCancelOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold text-heading hover:bg-search-bg">
                Keep it
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => setEventStatus('cancelled', cancelReason.trim())}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {busy === 'status' && <Loader2 size={14} className="animate-spin" />}
                Cancel event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, of, pending, off }: { label: string; value: number; of?: number | null; pending?: number; off?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-header-border bg-white px-4 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      {off ? (
        <p className="text-sm text-muted">Not taking attendees</p>
      ) : (
        <p className="text-xl font-semibold text-heading">
          {value.toLocaleString('en-IN')}
          {of ? <span className="text-sm font-normal text-muted"> / {of.toLocaleString('en-IN')}</span> : null}
        </p>
      )}
      {pending ? <p className="text-[11px] font-semibold text-orange">{pending} waiting</p> : null}
    </div>
  )
}

function BulkButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="rounded-md border border-header-border bg-white px-2.5 py-1 text-[11px] font-semibold text-heading hover:border-orange disabled:opacity-50"
    >
      {children}
    </button>
  )
}

function IconButton({
  children,
  title,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode
  title: string
  onClick: () => void
  disabled?: boolean
  className: string
}) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled} className={`${className} hover:opacity-70 disabled:opacity-40`}>
      {children}
    </button>
  )
}
