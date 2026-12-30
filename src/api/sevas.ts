import { api } from './client'
import type { ApiEnvelope } from '../types/api'
import type { SevaCardChange, SevaCardChanges } from '../lib/sevaCards'

export type SevaStatus = 'created' | 'paid' | 'failed'
export type SevaMethod = 'cash' | 'upi' | 'bank' | 'cheque' | 'other'

/** One seva (donation) as the admin sees it. The optional fields arrive once the database has had its update. */
export interface Seva {
  id: string
  amountInRupees: number | string
  cause: string
  donorName: string
  email: string | null
  phone: string | null
  anonymous: boolean
  status: SevaStatus
  createdAt: string
  paidAt?: string | null
  sevaType: string | null
  message: string | null
  dedicatedTo: string | null
  city: string | null
  // What the devotee asked for when giving.
  occasion?: string | null
  preferredDates?: string[] | null
  preferredDate?: string | null
  /** The time range asked for with the day, "12:00-15:00", or "any". */
  preferredTime?: string | null
  /** null: no day asked. "requested": waiting for the team. "scheduled": the team set the day and time below. */
  scheduleStatus?: 'requested' | 'scheduled' | null
  scheduledDate?: string | null
  scheduledDates?: string[] | null
  scheduledTime?: string | null
  scheduledAt?: string | null
  scheduleNote?: string | null
  instructions?: string | null
  gotra?: string | null
  attend?: string | null
  updates?: string | null
  witness?: string | null
  witnessTime?: string | null
  videoNumber?: string | null
  payMethod?: string | null
  razorpayPaymentId: string | null
  // The team's side.
  source?: 'razorpay' | 'manual'
  reference?: string | null
  userId?: string | null
  showOnSite?: boolean
  publicTitle?: string | null
  publicName?: string | null
  publicWish?: string | null
  adminNote?: string | null
  /** The account it belongs to: linked, or with the same email. */
  accountId?: string | null
  accountName?: string | null
}

/** What can be changed on any seva. */
export interface SevaChanges {
  userId?: string | null
  donorName?: string
  email?: string
  phone?: string
  cause?: string
  sevaType?: string | null
  message?: string
  dedicatedTo?: string
  city?: string
  anonymous?: boolean
  showOnSite?: boolean
  publicTitle?: string
  publicName?: string
  publicWish?: string
  adminNote?: string
  // Recorded sevas only.
  amount?: number
  receivedOn?: string
  method?: SevaMethod
  reference?: string
}

export type NewSeva = SevaChanges & { donorName: string; cause: string; amount: number; sendReceipt?: boolean }

export async function fetchSevas() {
  return (await api.get<ApiEnvelope<Seva[]>>('/admin/donations')).data.data
}

export async function recordSeva(input: NewSeva) {
  return (await api.post<ApiEnvelope<Seva>>('/admin/donations', input)).data.data
}

export async function editSeva(id: string, changes: SevaChanges) {
  return (await api.patch<ApiEnvelope<Seva>>(`/admin/donations/${id}`, changes)).data.data
}

export async function removeSeva(id: string) {
  await api.delete(`/admin/donations/${id}`)
}

/** What has been changed on the website's "Give Seva" cards. */
export async function fetchSevaCardChanges() {
  return (await api.get<ApiEnvelope<SevaCardChanges>>('/donations/catalogue')).data.data
}

/** Replaces one card's changes; an empty change puts the card back. Answers with all the changes. */
export async function saveSevaCard(slug: string, change: SevaCardChange) {
  return (await api.put<ApiEnvelope<SevaCardChanges>>(`/admin/donations/catalogue/${slug}`, change)).data.data
}

export async function fetchSevaReceipt(id: string) {
  return (await api.get<Blob>(`/admin/donations/${id}/document`, { responseType: 'blob' })).data
}

/** Sets the day and time of a seva and approves it: the devotee is told in their account and by email. */
export async function scheduleSeva(id: string, input: { date?: string; dates?: string[]; time: string; note?: string }) {
  const { data } = await api.post<ApiEnvelope<Seva>>(`/admin/donations/${id}/schedule`, input)
  return { seva: data.data, message: data.message }
}

/** One of the team's time slots: a range, a short name, and how many sevas it takes (0 = no limit). */
export interface SevaSlot {
  time: string
  label: string
  capacity: number
}
/** Every seva's slots: "default" for sevas without their own list, and one list per seva slug that has its own. */
export type SevaSlots = Record<string, SevaSlot[]>

export async function fetchSevaSlots() {
  return (await api.get<ApiEnvelope<SevaSlots>>('/admin/donations/slots')).data.data
}

/** Saves one seva's slots ("default" for all the others). An empty list for a seva makes it use the default again. */
export async function saveSevaSlots(key: string, slots: SevaSlot[]) {
  return (await api.put<ApiEnvelope<SevaSlots>>(`/admin/donations/slots/${key}`, { slots })).data.data
}
