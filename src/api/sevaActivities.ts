import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** The kinds of seva (the website's initiatives, plus event seva and other). */
export const SEVA_KINDS: [string, string][] = [
  ['annadan', 'Annadan (food)'],
  ['pani-ki-pyau', 'Pani ki Pyau (water)'],
  ['gaushala', 'Gaushala (cows)'],
  ['swachh-vahini', 'Swachh Vahini (cleanliness)'],
  ['juta-seva', 'Juta Seva (footwear)'],
  ['dharamshala', 'Dharamshala'],
  ['rain-basera', 'Rain Basera (night shelter)'],
  ['vriddhashram', 'Vriddhashram (elders)'],
  ['health', 'Health'],
  ['education', 'Education'],
  ['ambulance', 'Ambulance'],
  ['shauchalay', 'Shauchalay (toilets)'],
  ['event-seva', 'Seva at an event'],
  ['your-choice', 'Seva of Own Wish'],
  ['other', 'Other'],
]
export const sevaKind = (slug: string) => SEVA_KINDS.find(([k]) => k === slug)?.[1] ?? slug

export type ActivityStatus = 'draft' | 'open' | 'closed' | 'cancelled'
export type ParticipationStatus = 'joined' | 'reported' | 'verified' | 'not_verified' | 'cancelled'

export interface SevaActivity {
  id: string
  title: string
  category: string
  description: string | null
  location: string | null
  city: string | null
  startsAt: string
  endsAt: string | null
  capacity: number | null
  points: number
  givesCertificate: boolean
  imageUrl: string | null
  sevaBy: string | null
  contact: string | null
  status: ActivityStatus
  recurrence: { frequency: 'daily'; occurrences: number; time: string } | null
  phase: 'upcoming' | 'live' | 'ended' | 'cancelled'
  taken: number
  verified: number
  full: boolean
}

export interface SevaParticipation {
  id: string
  userId: string
  activityId: string | null
  title: string
  category: string
  location: string | null
  sevaDate: string
  hours: number | string | null
  description: string | null
  photos: string[]
  status: ParticipationStatus
  points: number
  certificateNumber: string | null
  certificateStatus: string | null
  adminNote: string | null
  verifiedAt: string | null
  createdAt: string
  fullName: string
  mobile: string | null
  email: string | null
}

export const PARTICIPATION_STATUS: Record<ParticipationStatus, { label: string; style: string }> = {
  joined: { label: 'Joined', style: 'bg-[#eef4ff] text-[#2f5bd3]' },
  reported: { label: 'Reported, to verify', style: 'bg-[#fff9e6] text-[#d39e00]' },
  verified: { label: 'Verified', style: 'bg-success/10 text-success' },
  not_verified: { label: 'Not verified', style: 'bg-red-50 text-red-600' },
  cancelled: { label: 'Withdrawn', style: 'bg-[#eef0f3] text-muted' },
}

export type ActivityInput = Omit<SevaActivity, 'id' | 'phase' | 'taken' | 'verified' | 'full'> & { announce?: 'none' | 'volunteers' | 'everyone' }

const data = <T>(res: { data: ApiEnvelope<T> }) => res.data.data
const message = (res: { data: ApiEnvelope<unknown> }) => res.data.message

export const fetchActivities = async () => data(await api.get<ApiEnvelope<SevaActivity[]>>('/admin/seva-activities'))
export const saveActivity = async (id: string | null, input: Partial<ActivityInput>) =>
  id ? message(await api.patch<ApiEnvelope<SevaActivity>>(`/admin/seva-activities/${id}`, input)) : message(await api.post<ApiEnvelope<SevaActivity>>('/admin/seva-activities', input))
export const deleteActivity = async (id: string) => message(await api.delete<ApiEnvelope<unknown>>(`/admin/seva-activities/${id}`))

export const fetchParticipations = async (params: { status?: ParticipationStatus | 'waiting'; activityId?: string; q?: string; limit?: number }) =>
  data(await api.get<ApiEnvelope<{ items: SevaParticipation[]; total: number }>>('/admin/seva-activities/participations', { params }))
export const verifySeva = async (ids: string[], options: { points?: number; certificate?: boolean; note?: string }) =>
  message(await api.post<ApiEnvelope<unknown>>('/admin/seva-activities/verify', { ids, ...options }))
export const rejectSeva = async (id: string, note: string) => message(await api.post<ApiEnvelope<unknown>>(`/admin/seva-activities/participations/${id}/reject`, { note }))
export const undoSeva = async (id: string, note: string) => message(await api.post<ApiEnvelope<unknown>>(`/admin/seva-activities/participations/${id}/undo`, { note }))
