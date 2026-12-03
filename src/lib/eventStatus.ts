import type { EventItem } from '../types/api'

/** Where an event stands. "scheduled" = published, shown on the site from a later moment. */
export type EventStatus = 'draft' | 'scheduled' | 'upcoming' | 'live' | 'completed' | 'cancelled'

export function computeEventStatus(event: EventItem): EventStatus {
  // the server says, once its database has the events upgrade
  if (event.phase) return event.phase === 'ended' ? 'completed' : event.phase
  if (!event.isPublished) return 'draft'

  const now = Date.now()
  const start = new Date(event.startDate).getTime()
  // no end date: the event lasts the day it starts on
  const end = event.endDate ? new Date(event.endDate).getTime() : start + 24 * 60 * 60 * 1000

  if (now < start) return 'upcoming'
  if (now > end) return 'completed'
  return 'live'
}

export const eventStatusLabel: Record<EventStatus, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  upcoming: 'Upcoming',
  live: 'Live',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const eventStatusStyles: Record<EventStatus, string> = {
  draft: 'bg-[#fff9e6] text-[#d39e00]',
  scheduled: 'bg-[#f3e8ff] text-[#7c3aed]',
  upcoming: 'bg-orange/10 text-orange',
  live: 'bg-success/10 text-success',
  completed: 'bg-[#eef0f3] text-muted',
  cancelled: 'bg-red-50 text-red-600',
}

/** How many joined in each role and status: counts look like { "attendee:approved": 12 }. */
export function registrationCount(event: EventItem, filter?: { role?: string; status?: string }) {
  let total = 0
  for (const [key, n] of Object.entries(event.counts ?? {})) {
    const [role, status] = key.split(':')
    if (filter?.role && role !== filter.role) continue
    if (filter?.status ? status !== filter.status : status === 'cancelled' || status === 'rejected') continue
    total += n
  }
  return total
}
