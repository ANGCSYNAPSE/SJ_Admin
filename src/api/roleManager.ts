import { api } from './client'
import type { ApiEnvelope } from '../types/api'
import type { RoleGroup, Showcase } from '../lib/roleLook'

export const QUESTION_TYPES = {
  section: 'Step heading', text: 'Short answer', textarea: 'Paragraph', choice: 'Single choice', checks: 'Multiple choices',
  number: 'Whole number', date: 'Date', email: 'Email', tel: 'Phone', url: 'Website link', checkbox: 'Checkbox',
  state: 'State', city: 'City by state', photo: 'Profile photo', work: 'Work samples', document: 'Document',
  events: 'Event list', photos: 'Photo gallery', videos: 'Video gallery', bookings: 'Booked dates and times',
} as const

export type QuestionType = keyof typeof QUESTION_TYPES
export interface Question {
  label: string
  type: QuestionType
  half?: boolean
  placeholder?: string
  help?: string
  required?: boolean
  options?: string[]
}

/** A role of Upgrade profile: its form, and how it looks and shows on the website. */
export interface RoleForm {
  id?: string
  revision?: number
  /** one of the six first roles (artist, musician ...) that still register with the signup steps until its form is edited */
  category?: string | null
  name: string
  name_hi?: string | null
  description: string
  position: number
  active: boolean
  artist_group?: boolean
  icon?: string
  theme?: string
  role_group?: RoleGroup
  subtypes?: string[]
  showcase?: Showcase
  fields: Question[]
}

const endpoint = '/admin/roles/profile-forms'

export async function fetchRoleForms() {
  return (await api.get<ApiEnvelope<RoleForm[]>>(endpoint)).data.data
}

/** How many people hold each role and how many wait for it, by role id. */
export async function fetchRolePeople() {
  return (await api.get<ApiEnvelope<Record<string, { approved: number; pending: number }>>>(`${endpoint}/people`)).data.data
}

export async function saveRoleForm(form: RoleForm) {
  const { id, revision, name, name_hi, description, position, active, icon, theme, role_group, subtypes, showcase, fields } = form
  const body = { id, revision, name, name_hi: name_hi ?? '', description, position, active, icon, theme, role_group, subtypes, showcase, fields, artist_group: role_group === 'artists' || role_group === 'services' }
  return (await api.post<ApiEnvelope<RoleForm>>(endpoint, body)).data.data
}

/** Sends a published role's form to the person who asked for a role that was not in the list. */
export async function sendRoleForm(requestId: string, formId: string) {
  return (await api.post(`/admin/verification/role-requests/${requestId}/assign/${formId}`)).data
}
