import { api } from './client'
import type { AdminUser, ApiEnvelope, UserRole } from '../types/api'

export type NewUserStatus = 'active' | 'suspended' | 'pending'

export interface CreateUserInput {
  fullName: string
  email: string
  mobile: string
  password: string
  role: UserRole
  location?: string
  avatarUrl?: string
  status: NewUserStatus
}

export async function fetchUsers() {
  const res = await api.get<ApiEnvelope<AdminUser[]>>('/admin/users')
  return res.data.data
}

export async function createUser(input: CreateUserInput) {
  const res = await api.post<ApiEnvelope<AdminUser>>('/admin/users', input)
  return res.data.data
}

export async function setUserBlocked(id: string, blocked: boolean) {
  const res = await api.patch<ApiEnvelope<AdminUser>>(`/admin/users/${id}/${blocked ? 'block' : 'unblock'}`)
  return res.data.data
}

export async function changeUserRole(id: string, role: UserRole) {
  const res = await api.patch<ApiEnvelope<AdminUser>>(`/admin/users/${id}/role`, { role })
  return res.data.data
}

export async function fetchUser(id: string) {
  const res = await api.get<ApiEnvelope<AdminUser>>(`/admin/users/${id}`)
  return res.data.data
}

export interface UpdateUserInput {
  fullName?: string
  email?: string
  mobile?: string
  location?: string | null
  avatarUrl?: string | null
  role?: UserRole
  status?: NewUserStatus
}

export async function updateUser(id: string, input: UpdateUserInput) {
  const res = await api.patch<ApiEnvelope<AdminUser>>(`/admin/users/${id}`, input)
  return res.data.data
}

export async function sendResetPasswordLink(id: string) {
  const res = await api.post<ApiEnvelope<null>>(`/admin/users/${id}/reset-password-link`)
  return res.data.message
}

export async function deleteUser(id: string) {
  await api.delete(`/admin/users/${id}`)
}

/** Deletes several accounts at once; the server never deletes the signed-in admin. Returns the ids removed. */
export async function deleteUsers(ids: string[]): Promise<{ deleted: string[]; skippedSelf: boolean }> {
  const { data } = await api.post<ApiEnvelope<{ deleted: string[]; skippedSelf: boolean }>>('/admin/users/bulk-delete', { ids })
  return data.data
}

/** An account that was deleted: kept in the deleted-users table, gone from everywhere else. */
export interface DeletedUser {
  id: string
  fullName: string
  email: string | null
  mobile: string | null
  role: string | null
  devoteeNo: string | null
  avatarUrl: string | null
  location: string | null
  joinedAt: string | null
  deletedAt: string
  /** the admin who deleted them (null for accounts deleted before this list existed) */
  deletedBy: string | null
  /** who had referred them; the people they referred now sit under this person */
  referredBy: string | null
}

export async function fetchDeletedUsers(params: { q?: string; limit?: number; offset?: number } = {}) {
  const res = await api.get<ApiEnvelope<{ total: number; items: DeletedUser[] }>>('/admin/users/deleted', { params })
  return res.data.data
}

/** A post a deleted person held in a team. */
export interface DeletedPost {
  id: string
  designation: string
  place: string | null
  /** "India / Madhya Pradesh / Bhopal" */
  path: string | null
  /** "State Team", "District Team"... */
  teamName: string | null
  /** `unconfirmed`: it was approved, but whether its fee was paid is not known */
  status: 'approved' | 'ended' | 'unconfirmed'
  since: string | null
  validUntil: string | null
  /** found in the activity log (the account was deleted before posts were saved) */
  fromLog: boolean
}

/** The deleted people who held a post. `ready` is false until the database has its update. */
export async function fetchDeletedDesignated(params: { q?: string; limit?: number; offset?: number } = {}) {
  const res = await api.get<ApiEnvelope<{ ready: boolean; total: number; items: (DeletedUser & { posts: DeletedPost[] })[] }>>('/admin/users/deleted-designated', { params })
  return res.data.data
}

/** Emails still owed to members whose membership ID was renumbered. */
export async function fetchMembershipEmails() {
  const res = await api.get<ApiEnvelope<{ pending: number; untold?: number }>>('/admin/users/membership-id-emails')
  return res.data.data
}

/** Sends the next few of those emails; ask again while `pending` is above 0. */
export async function sendMembershipEmails() {
  const res = await api.post<ApiEnvelope<{ sent: number; failed: number; pending: number }>>('/admin/users/membership-id-emails/send')
  return res.data.data
}

/** Tells everyone with a membership ID it was updated: a notification now, and an email each put on the list above. */
export async function tellEveryoneMembershipId() {
  const res = await api.post<ApiEnvelope<{ notified: number; queued: number; pending: number }>>('/admin/users/membership-id-emails/tell-everyone')
  return res.data.data
}
