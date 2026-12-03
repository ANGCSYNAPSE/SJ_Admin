import { api } from './client'
import type {
  ApiEnvelope,
  Attendance,
  Certificate,
  CertificateRule,
  EventAudience,
  EventTeamAudience,
  EventItem,
  EventPublishStatus,
  EventRegistration,
  EventRegistrationStatus,
  EventReview,
} from '../types/api'

export interface EventInput {
  title: string
  description: string
  location: string
  venueAddress?: string | null
  startDate: string
  endDate?: string | null
  type: string
  registrationLimit?: number | null
  organizerName?: string | null
  contactNumber?: string | null
  image?: string | null
  slug?: string
  metaTitle?: string | null
  metaDescription?: string | null
  focusKeywords: string[]
  isIndexed: boolean
  // the events upgrade
  status: EventPublishStatus
  publishAt?: string | null
  state?: string | null
  city?: string | null
  area?: string | null
  registrationOpensAt?: string | null
  registrationClosesAt?: string | null
  instructions?: string | null
  eligibility?: string | null
  volunteersNeeded: number
  artistsNeeded: number
  allowAttendees: boolean
  audience: EventAudience[]
  audienceTeam?: EventTeamAudience | null
  approvalMode: 'manual' | 'auto'
  gallery: string[]
  customFields: { label: string; value: string }[]
  certificateRule: CertificateRule
  reviewsEnabled: boolean
  cancelReason?: string | null
}

export async function fetchEvents() {
  const res = await api.get<ApiEnvelope<EventItem[]>>('/admin/events')
  return res.data.data
}

export async function fetchEvent(id: string) {
  const res = await api.get<ApiEnvelope<EventItem>>(`/admin/events/${id}`)
  return res.data.data
}

export async function createEvent(input: EventInput) {
  const res = await api.post<ApiEnvelope<EventItem>>('/admin/events', input)
  return res.data.data
}

export async function updateEvent(id: string, input: Partial<EventInput>) {
  const res = await api.patch<ApiEnvelope<EventItem>>(`/admin/events/${id}`, input)
  return res.data.data
}

export async function deleteEvent(id: string) {
  await api.delete(`/admin/events/${id}`)
}

/** Tells the event's audience now (only those not told yet). */
export async function announceEvent(id: string) {
  const res = await api.post<ApiEnvelope<{ sent: number }>>(`/admin/events/${id}/announce`)
  return res.data.message ?? 'Sent.'
}

/* ── Registrations ── */

export async function fetchEventRegistrations(id: string) {
  const res = await api.get<ApiEnvelope<EventRegistration[]>>(`/admin/events/${id}/registrations`)
  return res.data.data
}

export interface RegistrationChange {
  status?: EventRegistrationStatus
  attendance?: Attendance
  adminNote?: string | null
}

export async function updateEventRegistration(eventId: string, registrationId: string, change: RegistrationChange) {
  const res = await api.patch<ApiEnvelope<EventRegistration>>(`/admin/events/${eventId}/registrations/${registrationId}`, change)
  return res.data.data
}

export async function bulkUpdateEventRegistrations(
  eventId: string,
  ids: string[],
  change: { status?: 'approved' | 'rejected'; attendance?: Attendance },
) {
  const res = await api.post<ApiEnvelope<EventRegistration[]>>(`/admin/events/${eventId}/registrations/bulk`, { ids, ...change })
  return res.data.data
}

/* ── Reviews ── */

export async function fetchEventReviews(eventId: string) {
  const res = await api.get<ApiEnvelope<EventReview[]>>(`/admin/events/${eventId}/reviews`)
  return res.data.data
}

export async function moderateEventReview(eventId: string, reviewId: string, status: EventReview['status']) {
  const res = await api.patch<ApiEnvelope<EventReview>>(`/admin/events/${eventId}/reviews/${reviewId}`, { status })
  return res.data.data
}

/* ── Certificates ── */

export async function fetchEventCertificates(eventId: string) {
  const res = await api.get<ApiEnvelope<Certificate[]>>(`/admin/events/${eventId}/certificates`)
  return res.data.data
}

export async function issueEventCertificates(eventId: string, registrationIds?: string[]) {
  const res = await api.post<ApiEnvelope<{ issued: number }>>(`/admin/events/${eventId}/certificates`, registrationIds ? { registrationIds } : {})
  return res.data.message ?? 'Done.'
}

export async function revokeCertificate(certificateId: string, reason: string) {
  const res = await api.post<ApiEnvelope<Certificate>>(`/admin/events/certificates/${certificateId}/revoke`, { reason })
  return res.data.data
}

/* ── The older anonymous volunteer form ── */

export interface LegacyEventVolunteer {
  id: string
  fullName: string
  email: string
  phone: string
  message: string | null
  createdAt: string
}

export async function fetchLegacyVolunteers(eventId: string) {
  const res = await api.get<ApiEnvelope<LegacyEventVolunteer[]>>(`/admin/events/${eventId}/volunteers`)
  return res.data.data
}
