import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** A role not in the list that someone asked for from "Upgrade profile". */
export interface CustomRoleRequest {
  id: string
  userId: string
  role: string
  about: string
  assignedFormId?: string
  artistGroup?: boolean
  submission?: {
    fields: { label: string; type: string }[]
    answers: (string | boolean | string[] | { name: string; date: string; place: string; start?: string; end?: string }[] | null)[]
    shareMedia: boolean
  }
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  adminNote: string | null
  decidedAt: string | null
  createdAt: string
  fullName: string
  email: string
  phone: string | null
}

export async function fetchCustomRoles(status: CustomRoleRequest['status'] | 'all' = 'pending') {
  const res = await api.get<ApiEnvelope<CustomRoleRequest[]>>('/admin/verification/role-requests', { params: { status } })
  return res.data.data
}

export async function decideCustomRole(id: string, action: 'approve' | 'decline', note?: string) {
  const res = await api.patch<ApiEnvelope<CustomRoleRequest>>(`/admin/verification/role-requests/${id}`, { action, note })
  return res.data.data
}
