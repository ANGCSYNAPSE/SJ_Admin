import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** How many things are waiting for an admin, section by section (GET /admin/dashboard/pending). */
export interface PendingCounts {
  registrations: number
  temples: number
  artists: number
  dharamshalas: number
  organisations: number
  volunteers: number
  verification: number
  contactInquiries: number
  gallery: number
  /** Member upgrade requests waiting for a decision: new ones to approve with a fee, and old paid ones. */
  upgrades?: number
  /** Team applications waiting for approval (from the platform numbers). */
  teams?: number
  /** Event registrations waiting for a decision, for events not yet over. */
  events?: number
  /** Designation changes still open. */
  changes?: number
  /** Seva done by members and waiting to be verified. */
  seva?: number
  /** Certificates waiting for approval. */
  certificates?: number
}

export async function fetchPendingCounts() {
  const res = await api.get<ApiEnvelope<PendingCounts>>('/admin/dashboard/pending')
  return res.data.data
}
