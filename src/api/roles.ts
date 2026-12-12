import { api } from './client'
import type { AdminAccess, ApiEnvelope } from '../types/api'

export interface Permission {
  key: string
  group: string
  label: string
}

export interface AdminRole {
  id: string
  key: string
  name: string
  description: string | null
  permissions: string[]
  holders: number
}

/** A role an account can have (the roles table), and how many people have it. */
export interface AccountRole {
  key: string
  name: string
  nameHi: string | null
  description: string | null
  isDefault: boolean
  people: number
}

export interface AdminPerson {
  id: string
  fullName: string
  email: string | null
  mobile: string | null
  adminRoleId: string | null
}

export interface RolesData {
  /** Missing from an older server, and empty until its database update is run. */
  accountRoles?: AccountRole[]
  roles: AdminRole[]
  admins: AdminPerson[]
  permissions: Permission[]
  me: AdminAccess
}

export type RoleInput = { name: string; description: string | null; permissions: string[] }

export const fetchRoles = async () => (await api.get<ApiEnvelope<RolesData>>('/admin/roles')).data.data
export const saveRole = async (id: string | null, input: RoleInput) =>
  id ? (await api.patch<ApiEnvelope<AdminRole>>(`/admin/roles/${id}`, input)).data.message : (await api.post<ApiEnvelope<AdminRole>>('/admin/roles', input)).data.message
export const deleteRole = async (id: string) => (await api.delete<ApiEnvelope<unknown>>(`/admin/roles/${id}`)).data.message
export const assignRole = async (userId: string, roleId: string | null) => (await api.put<ApiEnvelope<unknown>>(`/admin/roles/admins/${userId}`, { roleId })).data.message
