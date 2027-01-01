import { api } from './client'
import type { ApiEnvelope } from '../types/api'

export type TeamKey = 'management' | 'national' | 'international' | 'patrons'
export const TEAM_LABEL: Record<TeamKey, string> = { management: 'Management Team', national: 'National Team', international: 'International Team', patrons: 'Patrons & Advisory Board' }

export interface OrgBody {
  id: string
  team: TeamKey
  parentId: string | null
  name: string
  type: string
  description: string | null
  sortOrder: number
  isActive: boolean
  /** Published members directly in this body. */
  members: number
}

export interface MembershipPlan {
  id: string
  slug: string
  name: string
  fee: number
  description: string | null
  benefits: string[]
  eligibility: string | null
  sortOrder: number
  isActive: boolean
}

export interface Designation {
  id: string
  name: string
  teams: TeamKey[]
  bodyTypes: string[]
  fee: number
  requiresApproval: boolean
  vacancies: number | null
  eligiblePlans: string[]
  responsibilities: string | null
  benefits: string[]
  validityMonths: number | null
  rank: number
  reportsTo: string | null
  reportsToName?: string | null
  requiredDocuments: string[]
  certificateEligible: boolean
  isActive: boolean
  holders?: number
}

export type AppointmentStatus = 'pending_payment' | 'pending_approval' | 'approved' | 'rejected' | 'withdrawn' | 'ended'

export interface Appointment {
  id: string
  userId: string
  bodyId: string
  designationId: string
  planId: string | null
  team: TeamKey
  status: AppointmentStatus
  isPublic: boolean
  planFee: number
  designationFee: number
  credit: number
  amountDue: number
  complimentary: boolean
  complimentaryReason: string | null
  discount?: number
  discountReason?: string | null
  source: 'self' | 'admin'
  bio: string | null
  tags: string[]
  note: string | null
  adminNote: string | null
  documents: { label: string; url: string }[]
  validUntil: string | null
  createdAt: string
  decidedAt: string | null
  fullName: string
  email: string
  mobile: string
  avatarUrl: string | null
  designation: string
  planName: string | null
  recorded: number
  path: string
  /** "State Team", "District Team"... where they serve (left out by an older backend) */
  teamName?: string
}

export interface TeamRules {
  volunteerExempt: boolean
  volunteerMayHoldPaid: boolean
  exemptPlans: string[]
  bodyTypes: string[]
}

export interface Quote {
  lines: { key: string; label: string; amount: number; note?: string | null }[]
  total: number
  paid: number
  due: number
}

export const PAYMENT_METHODS = [
  ['cash', 'Cash'],
  ['upi', 'UPI'],
  ['bank_transfer', 'Bank transfer'],
  ['card', 'Card'],
  ['cheque', 'Cheque'],
  ['online_gateway', 'Online gateway'],
  ['other', 'Other'],
] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number][0]

export interface PaymentInput {
  amount: number
  method: PaymentMethod
  reference?: string | null
  proofUrl?: string | null
  note?: string | null
}

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`

export async function fetchBodies() {
  const res = await api.get<ApiEnvelope<{ teams: { key: TeamKey; name: string; rootId: string | null }[]; bodies: OrgBody[] }>>('/admin/teams/bodies')
  return res.data.data
}
export async function createBody(input: { parentId: string; name: string; type: string; description?: string | null; sortOrder?: number }) {
  return (await api.post<ApiEnvelope<OrgBody>>('/admin/teams/bodies', input)).data.data
}
export async function updateBody(id: string, patch: Partial<Pick<OrgBody, 'parentId' | 'name' | 'type' | 'description' | 'sortOrder' | 'isActive'>>) {
  return (await api.patch<ApiEnvelope<OrgBody>>(`/admin/teams/bodies/${id}`, patch)).data.data
}
export async function deleteBody(id: string) {
  await api.delete(`/admin/teams/bodies/${id}`)
}

export async function fetchPlans() {
  return (await api.get<ApiEnvelope<MembershipPlan[]>>('/admin/teams/plans')).data.data
}
type PlanInput = Omit<MembershipPlan, 'id' | 'slug'>
export async function savePlan(id: string | null, input: PlanInput) {
  const res = id ? await api.patch<ApiEnvelope<MembershipPlan>>(`/admin/teams/plans/${id}`, input) : await api.post<ApiEnvelope<MembershipPlan>>('/admin/teams/plans', input)
  return res.data.data
}
export async function deletePlan(id: string) {
  return (await api.delete<ApiEnvelope<{ deleted: boolean }>>(`/admin/teams/plans/${id}`)).data.message
}

export async function fetchDesignations() {
  return (await api.get<ApiEnvelope<Designation[]>>('/admin/teams/designations')).data.data
}
export type DesignationInput = Omit<Designation, 'id' | 'holders' | 'reportsToName'>
export async function saveDesignation(id: string | null, input: DesignationInput) {
  const res = id
    ? await api.patch<ApiEnvelope<Designation>>(`/admin/teams/designations/${id}`, input)
    : await api.post<ApiEnvelope<Designation>>('/admin/teams/designations', input)
  return res.data.data
}
export async function deleteDesignation(id: string) {
  return (await api.delete<ApiEnvelope<{ deleted: boolean }>>(`/admin/teams/designations/${id}`)).data.message
}

export async function fetchAppointments(filters: { status?: string; team?: string; bodyId?: string } = {}) {
  return (await api.get<ApiEnvelope<Appointment[]>>('/admin/teams/appointments', { params: filters })).data.data
}
export async function decideAppointment(id: string, change: { status?: 'approved' | 'rejected' | 'ended'; adminNote?: string; isPublic?: boolean }) {
  const res = await api.patch<ApiEnvelope<Appointment>>(`/admin/teams/appointments/${id}`, change)
  return res.data.message
}
export async function makeComplimentary(id: string, reason: string) {
  return (await api.post<ApiEnvelope<Appointment>>(`/admin/teams/appointments/${id}/complimentary`, { reason })).data.message
}
export async function recordPayment(userId: string, appointmentId: string | undefined, payment: PaymentInput) {
  return (await api.post<ApiEnvelope<unknown>>('/admin/teams/payments', { userId, appointmentId, ...payment })).data.message
}
export async function fetchBalance(userId: string) {
  return (await api.get<ApiEnvelope<Quote>>(`/admin/teams/people/${userId}/balance`)).data.data
}

export interface RegisterInput {
  userId?: string
  person?: { fullName: string; email: string; mobile: string; location?: string }
  photoUrl?: string
  bodyId: string
  designationId: string
  planId?: string | null
  bio?: string | null
  tags?: string[]
  adminNote?: string
  payment?: PaymentInput
  complimentaryReason?: string
  approve: boolean
  isPublic: boolean
}
export async function registerPerson(input: RegisterInput) {
  const res = await api.post<ApiEnvelope<{ appointment: Appointment; due: number }>>('/admin/teams/register', input)
  return { ...res.data.data, message: res.data.message }
}

export async function fetchTeamRules() {
  return (await api.get<ApiEnvelope<TeamRules>>('/admin/teams/rules')).data.data
}
export async function saveTeamRules(rules: TeamRules) {
  return (await api.put<ApiEnvelope<TeamRules>>('/admin/teams/rules', rules)).data.data
}

/** "India / Rajasthan / Jaipur". */
export function bodyPath(bodies: OrgBody[], id: string | null | undefined) {
  const byId = new Map(bodies.map((b) => [b.id, b]))
  const out: OrgBody[] = []
  let b = id ? byId.get(id) : undefined
  while (b && out.length < 50) {
    out.unshift(b)
    b = b.parentId ? byId.get(b.parentId) : undefined
  }
  return out
}

/* ── Designation changes, refunds, discounts, statements (Phase 5) ── */

export type ChangeStatus = 'offered' | 'awaiting_payment' | 'awaiting_approval' | 'completed' | 'declined' | 'cancelled'

export interface ChangeRequest {
  id: string
  userId: string
  appointmentId: string
  toDesignationId: string
  toBodyId: string
  toPlanId: string | null
  initiatedBy: 'user' | 'admin'
  reason: string | null
  status: ChangeStatus
  oldFee: number
  newFee: number
  waived: number
  waiveReason: string | null
  requiresApproval: boolean
  createdAt: string
  decidedAt: string | null
  toDesignation: string
  toBody: string
  toPlan: string | null
  fromDesignation: string
  fromBody: string
  fullName?: string
  mobile?: string
  email?: string
  quote: Quote | null
}

export interface StatementPayment {
  id: string
  source: 'joining' | 'team'
  label: string
  amount: number
  refunded: number
  refundReason?: string | null
  method: string
  status: string
  at: string
  reference: string | null
  manual?: boolean
  proofUrl?: string | null
  note?: string | null
}

export interface Statement {
  balance: Quote & { spare: number }
  payments: StatementPayment[]
  allocations: { paymentId: string; source: string; charge: 'membership' | 'designation' | 'credit'; label: string; amount: number }[]
  changes: ChangeRequest[]
  onlinePayment: boolean
}

export async function fetchChanges(status?: string) {
  return (await api.get<ApiEnvelope<ChangeRequest[]>>('/admin/teams/changes', { params: status ? { status } : {} })).data.data
}
export async function offerChange(appointmentId: string, input: { toDesignationId: string; toBodyId?: string; toPlanId?: string | null; reason?: string }) {
  return (await api.post<ApiEnvelope<ChangeRequest>>(`/admin/teams/appointments/${appointmentId}/change`, input)).data.message
}
export async function approveChange(id: string) {
  return (await api.post<ApiEnvelope<ChangeRequest>>(`/admin/teams/changes/${id}/approve`)).data.message
}
export async function cancelChange(id: string, reason?: string) {
  return (await api.post<ApiEnvelope<ChangeRequest>>(`/admin/teams/changes/${id}/cancel`, reason ? { reason } : {})).data.message
}
export async function waiveChange(id: string, reason: string) {
  return (await api.post<ApiEnvelope<ChangeRequest>>(`/admin/teams/changes/${id}/waive`, { reason })).data.message
}
export async function recordChangePayment(userId: string, changeRequestId: string, payment: PaymentInput) {
  return (await api.post<ApiEnvelope<unknown>>('/admin/teams/payments', { userId, changeRequestId, ...payment })).data.message
}
export async function refundPayment(id: string, amount: number, reason: string) {
  return (await api.post<ApiEnvelope<unknown>>(`/admin/teams/payments/${id}/refund`, { amount, reason })).data.message
}
export async function setDiscount(appointmentId: string, amount: number, reason: string) {
  return (await api.post<ApiEnvelope<unknown>>(`/admin/teams/appointments/${appointmentId}/discount`, { amount, reason })).data.message
}
export async function fetchStatement(userId: string) {
  return (await api.get<ApiEnvelope<Statement>>(`/admin/teams/people/${userId}/statement`)).data.data
}
