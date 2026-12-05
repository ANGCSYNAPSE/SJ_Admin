import { api } from './client'
import type { ApiEnvelope, LedgerEntry } from '../types/api'

export type RewardService = 'seva' | 'registration' | 'upgrade'
export type RewardPeriod = 'day' | 'week' | 'month'

/** The settings for spending points on payments. */
export interface RedemptionConfig {
  pointsPerRupee: number
  minPoints: number
  maxPointsPerOrder: number
  /** How long points are held for a payment that is not finished. */
  reserveMinutes: number
  services: Record<RewardService, { enabled: boolean; maxPercent: number }>
}

export interface RewardStats {
  totals: {
    users: number
    masterPoints: number
    referralRewards: number
    welcomeBonuses: number
    referralBonuses: number
    otherRewards: number
    pointsRedeemed: number
    discountRupees: number
    reservedPoints: number
    outstandingPoints: number
    outstandingValue: number
  }
  period: RewardPeriod
  series: { label: string; earned: number; master: number; spent: number; registrations: number }[]
  mainAccount: { id: string; name: string | null } | null
  /** The main account's latest entries. */
  masterHistory: (LedgerEntry & { type: string })[]
  config: RedemptionConfig
  rules: { welcomePoints: number; referralBonusPoints: number; directPoints: number; masterPercent: number; masterPoints: number }
}

export async function fetchRewardStats(period: RewardPeriod) {
  const res = await api.get<ApiEnvelope<RewardStats>>('/admin/rewards/stats', { params: { period } })
  return res.data.data
}

export async function saveRedemptionConfig(config: RedemptionConfig) {
  const res = await api.put<ApiEnvelope<RedemptionConfig>>('/admin/rewards/config', config)
  return { config: res.data.data, message: res.data.message }
}

/** Gives back the points spent on a cancelled or refunded order. `share` 1 = all; never more than was spent. */
export async function restorePoints(service: RewardService, orderId: string, reason: string, share = 1) {
  const res = await api.post<ApiEnvelope<{ points: number }>>('/admin/rewards/restore', { service, orderId, share, reason })
  return { points: res.data.data.points, message: res.data.message }
}
