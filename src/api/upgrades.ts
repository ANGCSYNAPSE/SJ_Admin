import { api } from './client'
import type { ApiEnvelope } from '../types/api'

export type UpgradeStatus = 'requested' | 'pending_payment' | 'pending_approval' | 'approved' | 'rejected' | 'cancelled'

/** A member level (National biggest … Village smallest) and its price. */
export interface MemberLevel {
  key: string
  name: string
  hindi: string | null
  price: number
  enabled: boolean
  description: string | null
  rank?: number
}

/** The starting levels, biggest first (the same list the server starts with). Shown when the server has none yet. */
export const DEFAULT_LEVELS: MemberLevel[] = [
  ['national', 'National Member', 'राष्ट्रीय सदस्य', 101000],
  ['state', 'State Member', 'प्रदेश सदस्य', 51000],
  ['district', 'District Member', 'जिला सदस्य', 31000],
  ['town', 'Town Member', 'नगर सदस्य', 21000],
  ['sector', 'Sector Member', 'सेक्टर सदस्य', 11000],
  ['society', 'Society Member', 'सोसाइटी सदस्य', 5100],
  ['colony', 'Colony Member', 'कॉलोनी सदस्य', 3100],
  ['village', 'Village Member', 'ग्राम सदस्य', 1100],
  ['management', 'Management Member', 'प्रबंधन सदस्य', 0],
  ['international', 'International Member', 'अंतर्राष्ट्रीय सदस्य', 0],
].map(([key, name, hindi, price]) => ({ key: String(key), name: String(name), hindi: String(hindi), price: Number(price), enabled: true, description: null }))

/** A member's answers on the team membership application. */
export interface UpgradeApplication {
  occupation?: string
  organisation?: string
  experience?: string
  about?: string
  why?: string
  requestedDesignation?: string
  otherDesignation?: boolean
}

export interface UpgradeRow {
  id: string
  /** the post: what they asked for, or what the team gave when approving (older requests have none) */
  designation: string | null
  /** what they wrote on the application form (older requests have none) */
  application?: UpgradeApplication | null
  /** when the team approved it and set the fee (null = an old request paid before the team saw it) */
  acceptedAt: string | null
  /** when the team marked the new request as under review (the person sees "Under review"); null = not marked */
  underReviewAt?: string | null
  /** the fee to suggest: the level's price less what their current level cost */
  suggested: number
  level: string
  levelName: string
  fromLevel: string | null
  area: string | null
  note: string | null
  price: number
  credit: number
  amount: number
  points: number
  discount: number
  payable: number
  status: UpgradeStatus
  payMethod: 'online' | 'offline'
  orderId: string | null
  paymentId: string | null
  offlineReference: string | null
  paidAt: string | null
  refundStatus: string | null
  refundedAmount: number
  adminNote: string | null
  decidedAt: string | null
  decidedBy: string | null
  failureReason: string | null
  createdAt: string
  user: { id: string; name: string; email: string; mobile: string; avatarUrl: string | null }
}

export interface UpgradeList {
  counts: { requested: number; pendingApproval: number; pendingPayment: number; approved: number; rejected: number; collected: number; toCollect?: number; points: number }
  items: UpgradeRow[]
}

export const fetchUpgrades = async (status?: UpgradeStatus) =>
  (await api.get<ApiEnvelope<UpgradeList>>('/admin/upgrades', { params: status ? { status } : {} })).data.data

export const fetchLevels = async () => (await api.get<ApiEnvelope<MemberLevel[]>>('/admin/upgrades/levels')).data.data

export async function saveLevels(levels: MemberLevel[]) {
  const body = { levels: levels.map(({ key, name, hindi, price, enabled, description }) => ({ key, name, hindi: hindi || null, price, enabled, description: description || null })) }
  const res = await api.put<ApiEnvelope<MemberLevel[]>>('/admin/upgrades/levels', body)
  return { levels: res.data.data, message: res.data.message }
}

/** `designation` only when the team gives another post than the one asked for. */
export const acceptUpgrade = async (id: string, amount: number, note?: string, designation?: string) =>
  (await api.post<ApiEnvelope<UpgradeRow>>(`/admin/upgrades/${id}/accept`, { amount, ...(note ? { note } : {}), ...(designation ? { designation } : {}) })).data.message
export const approveUpgrade = async (id: string, note?: string) => (await api.post<ApiEnvelope<UpgradeRow>>(`/admin/upgrades/${id}/approve`, note ? { note } : {})).data.message
/** Marks a new request as under review (the person is told), or takes the mark off. */
export const reviewUpgrade = async (id: string, underReview: boolean) => (await api.post<ApiEnvelope<UpgradeRow>>(`/admin/upgrades/${id}/review`, { underReview })).data.message
export const declineUpgrade = async (id: string, reason: string) => (await api.post<ApiEnvelope<UpgradeRow>>(`/admin/upgrades/${id}/decline`, { reason })).data.message
export const recordUpgradePayment = async (id: string, reference: string) => (await api.post<ApiEnvelope<UpgradeRow>>(`/admin/upgrades/${id}/record-payment`, { reference })).data.message
