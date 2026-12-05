import { api } from '../../api/client'
import type { ApiEnvelope } from '../../types/api'

/** The platform numbers the dashboard shows (members, teams, events, what is waiting, rewards, what the team did last). */
export interface Platform {
  users: number | null
  activeMemberships: number | null
  volunteers: number | null
  artists: number | null
  teams: { management: number | null; national: number | null; international: number | null }
  events: { live: number; upcoming: number; ended: number; registrationsWaiting: number } | null
  waiting: {
    teamApprovals: number | null
    teamPayments: number | null
    teamPaymentsDue: number | null
    changesOpen: number | null
    changesAwaitingPayment: number | null
    sevaToVerify: number | null
    certificatesToApprove: number | null
  }
  referralPoints: number | null
  sevaVerified: number | null
  certificatesIssued: number | null
  recent: { action: string; entity: string | null; at: string; actor: string | null }[]
}

export async function fetchPlatform(): Promise<Platform> {
  const res = await api.get<ApiEnvelope<Platform>>('/admin/dashboard/platform')
  return res.data.data
}

/** "event_registration.update" → "Event registration update" */
export const actionLabel = (action: string) => {
  const words = action.replace(/[._]/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
