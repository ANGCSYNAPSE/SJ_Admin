import { api } from './client'
import type {
  ApiEnvelope,
  LedgerEntry,
  ReferralMilestone,
  ReferralNode,
  ReferralOverview,
  ReferralPersonDetail,
  ReferralRules,
} from '../types/api'

export async function fetchReferralOverview() {
  const res = await api.get<ApiEnvelope<ReferralOverview>>('/admin/referrals')
  return res.data.data
}

/** One person: their numbers, who is above them, and their own ledger entries (none from deeper levels, none reversed). */
export async function fetchUserReferrals(userId: string) {
  const res = await api.get<ApiEnvelope<ReferralPersonDetail>>(`/admin/referrals/${userId}`)
  return res.data.data
}

/** The people `parent` referred; no parent = the people at the top of the tree. */
export async function fetchReferralTree(parent?: string) {
  const res = await api.get<ApiEnvelope<ReferralNode[]>>('/admin/referrals/tree', { params: parent ? { parent } : {} })
  return res.data.data
}

export async function fetchReferralRules() {
  const res = await api.get<ApiEnvelope<ReferralRules>>('/admin/referrals/rules')
  return res.data.data
}

export async function saveReferralRules(rules: ReferralRules) {
  // the server works these out itself
  const { joinerPoints: _joiner, uplinePercents: _ups, deeperPercent: _deeper, codeOffers, levelPoints, deeperPoints, ...rest } = rules
  // the levels above the referrer go as percentages of the direct reward; the server works out their points
  Object.assign(rest, { levelPoints: levelPoints.length ? levelPoints : [0], deeperPoints: deeperPoints ?? 0 })
  // offers only when this server knows them (an older backend refuses the field); empty boxes are left out
  const body = codeOffers ? { ...rest, codeOffers: codeOffers.filter((n) => n > 0) } : rest
  const res = await api.put<ApiEnvelope<ReferralRules>>('/admin/referrals/rules', body)
  return { rules: res.data.data, message: res.data.message }
}

export async function fetchReferralMilestones() {
  const res = await api.get<ApiEnvelope<ReferralMilestone[]>>('/admin/referrals/milestones')
  return res.data.data
}

export async function saveReferralMilestones(milestones: ReferralMilestone[]) {
  const body = milestones.map(({ id, level, name, tier, division, target, points, benefits, isActive }) => ({
    ...(id ? { id } : {}),
    level,
    name,
    tier: tier ?? null,
    division: tier ? (division ?? null) : null,
    target,
    points,
    benefits,
    isActive,
  }))
  const res = await api.put<ApiEnvelope<ReferralMilestone[]>>('/admin/referrals/milestones', { milestones: body })
  return { milestones: res.data.data, message: res.data.message }
}

/** Pays whatever earlier referrals have not paid under today's rules. Nothing is paid twice. */
export async function recalculateReferrals() {
  const res = await api.post<ApiEnvelope<{ credited: number; points: number; milestones: number; mainAccount?: number }>>('/admin/referrals/recalculate')
  return res.data.message
}

/** `promotion` = a reward from a campaign or special activity (always added); otherwise a correction. */
export async function adjustReferralPoints(userId: string, points: number, reason: string, kind: 'adjustment' | 'promotion' = 'adjustment') {
  const res = await api.post<ApiEnvelope<LedgerEntry>>(`/admin/referrals/${userId}/adjust`, { points, reason, kind })
  return res.data.data
}

/** Gives someone a new referral code. Their old code keeps working for them. */
export async function changeReferralCode(userId: string, code: string) {
  const res = await api.patch<ApiEnvelope<{ code: string; previous: string | null; link: string }>>(`/admin/referrals/${userId}/code`, { code })
  return { ...res.data.data, message: res.data.message }
}

export async function reverseLedgerEntry(entryId: string, reason: string) {
  const res = await api.post<ApiEnvelope<LedgerEntry>>(`/admin/referrals/ledger/${entryId}/reverse`, { reason })
  return res.data.data
}
