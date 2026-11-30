import { api } from './client'
import type { ApiEnvelope, ReferralOverview, ReferralSummary } from '../types/api'

export async function fetchReferralOverview() {
  const res = await api.get<ApiEnvelope<ReferralOverview>>('/admin/referrals')
  return res.data.data
}

export async function fetchUserReferrals(userId: string) {
  const res = await api.get<ApiEnvelope<ReferralSummary>>(`/admin/referrals/${userId}`)
  return res.data.data
}
