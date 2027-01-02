import { api } from './client'
import type { ApiEnvelope } from '../types/api'

export type CertificateStatus = 'issued' | 'pending' | 'rejected' | 'revoked' | 'replaced' | 'ended'
export type CertificateRule = 'manual' | 'membership' | 'volunteer' | 'referrals' | 'event' | 'team' | 'seva' | 'rank'
export type CertificateCategory = 'membership' | 'volunteer' | 'seva' | 'referral' | 'event' | 'team' | 'special'
export type Design = 'shyam' | 'royal' | 'sapphire' | 'emerald' | 'golden' | 'temple'

export const DESIGN_LABEL: Record<Design, string> = {
  shyam: 'Shyam Classic',
  royal: 'Black & Gold',
  sapphire: 'Royal Blue',
  emerald: 'Emerald',
  golden: 'Golden Waves',
  temple: 'Temple Toran',
}

export const RULE_LABEL: Record<CertificateRule, string> = {
  manual: 'Given by the team',
  membership: 'Paid members',
  volunteer: 'Approved volunteers',
  referrals: 'People who brought others in',
  event: "By the event's own rule",
  team: 'Approved team appointments (automatic)',
  seva: 'Verified seva (with seva activities)',
  rank: 'The rank each person holds (automatic, new at every rank)',
}

export const CATEGORY_LABEL: Record<CertificateCategory, string> = {
  membership: 'Membership',
  volunteer: 'Volunteer',
  seva: 'Seva',
  referral: 'Referral',
  event: 'Event',
  team: 'Team',
  special: 'Special',
}

export const STATUS_LABEL: Record<CertificateStatus, { label: string; style: string }> = {
  issued: { label: 'Valid', style: 'bg-success/10 text-success' },
  pending: { label: 'Waiting for approval', style: 'bg-[#fff9e6] text-[#d39e00]' },
  rejected: { label: 'Turned down', style: 'bg-[#eef0f3] text-muted' },
  revoked: { label: 'Revoked', style: 'bg-red-50 text-red-600' },
  replaced: { label: 'Replaced', style: 'bg-[#eef0f3] text-muted' },
  ended: { label: 'Ended', style: 'bg-[#eef0f3] text-muted' },
}

export type InLanguages = Record<string, string>

/** A type's words in one language. They may hold {title}, {date}, {designation}, {place}, {team} and {count}. */
export interface CertificateWords {
  title: string
  subtitle: string
  presented: string
  body: string
}

export interface CertificateType {
  id: string
  key: string
  names: InLanguages
  category: CertificateCategory
  rule: CertificateRule
  ruleValue: number | null
  texts: Record<string, CertificateWords>
  templateId: string | null
  requiresApproval: boolean
  isSystem: boolean
  isActive: boolean
  sortOrder: number
  description: string | null
  issued: number
  pending: number
}

export interface Signatory {
  name: InLanguages
  title: InLanguages
  signatureUrl?: string | null
}

export interface CertificateTemplate {
  id: string
  name: string
  design: Design
  backgroundUrl: string | null
  logoUrl: string | null
  showLogo: boolean
  showSeal: boolean
  showQr: boolean
  signatories: Signatory[]
  isDefault: boolean
  isActive: boolean
  used: number
}

export interface Language {
  code: string
  name: string
}

export interface CertificateSetup {
  types: CertificateType[]
  templates: CertificateTemplate[]
  languages: Language[]
  designs: Design[]
  /** The website's address, where certificates are drawn and checked. */
  siteUrl: string
}

export interface IssuedCertificate {
  id: string
  number: string
  kind: string
  typeId: string | null
  typeName: string
  title: string
  status: CertificateStatus
  lang: string
  issuedAt: string
  revokedAt: string | null
  revokeReason: string | null
  replacedByNumber: string | null
  holder: string
  mobile: string | null
  email: string | null
  userId: string
  templateId: string | null
  eventId: string | null
  appointmentId: string | null
  detail: Record<string, unknown>
}

export interface EligiblePerson {
  userId: string
  fullName: string
  email: string | null
  mobile: string | null
  referrals: number
}

const data = <T>(res: { data: ApiEnvelope<T> }) => res.data.data
const message = (res: { data: ApiEnvelope<unknown> }) => res.data.message

export const fetchSetup = async () => data(await api.get<ApiEnvelope<CertificateSetup>>('/admin/certificates/setup'))

export const fetchCertificates = async (params: { status?: CertificateStatus; typeId?: string; q?: string; limit?: number; offset?: number }) =>
  data(await api.get<ApiEnvelope<{ items: IssuedCertificate[]; total: number }>>('/admin/certificates', { params }))

export type TypeInput = Omit<CertificateType, 'id' | 'key' | 'isSystem' | 'issued' | 'pending'>
export const saveType = async (id: string | null, input: Partial<TypeInput>) =>
  id ? data(await api.patch<ApiEnvelope<CertificateType>>(`/admin/certificates/types/${id}`, input)) : data(await api.post<ApiEnvelope<CertificateType>>('/admin/certificates/types', input))
export const deleteType = async (id: string) => message(await api.delete<ApiEnvelope<unknown>>(`/admin/certificates/types/${id}`))

export type TemplateInput = Omit<CertificateTemplate, 'id' | 'used'>
export const saveTemplate = async (id: string | null, input: Partial<TemplateInput>) =>
  id
    ? data(await api.patch<ApiEnvelope<CertificateTemplate>>(`/admin/certificates/templates/${id}`, input))
    : data(await api.post<ApiEnvelope<CertificateTemplate>>('/admin/certificates/templates', input))
export const deleteTemplate = async (id: string) => message(await api.delete<ApiEnvelope<unknown>>(`/admin/certificates/templates/${id}`))

export const saveLanguages = async (languages: Language[]) => data(await api.put<ApiEnvelope<Language[]>>('/admin/certificates/languages', { languages }))

export const fetchEligible = async (typeId: string) =>
  data(await api.get<ApiEnvelope<{ people: EligiblePerson[]; note?: string | null }>>(`/admin/certificates/eligible/${typeId}`))

export interface IssueInput {
  typeId: string
  userIds: string[]
  title?: string
  titles?: InLanguages
  note?: string
  date?: string
  templateId?: string
  lang?: string
  override?: string
}
export interface IssueResult {
  issued: number
  skipped: { userId: string; name?: string; reason: string }[]
}
export const issueCertificates = async (input: IssueInput) => {
  const res = await api.post<ApiEnvelope<IssueResult>>('/admin/certificates/issue', input)
  return { message: res.data.message, result: res.data.data }
}

export const approveCertificates = async (ids: string[]) => message(await api.post<ApiEnvelope<unknown>>('/admin/certificates/approve', { ids }))
export const rejectCertificate = async (id: string, reason: string) => message(await api.post<ApiEnvelope<unknown>>(`/admin/certificates/${id}/reject`, { reason }))
export const revokeCertificate = async (id: string, reason: string) => message(await api.post<ApiEnvelope<unknown>>(`/admin/certificates/${id}/revoke`, { reason }))
export const reissueCertificate = async (id: string, input: { reason: string; templateId?: string; lang?: string; title?: string }) =>
  message(await api.post<ApiEnvelope<unknown>>(`/admin/certificates/${id}/reissue`, input))

export const fetchNames = async (userId: string) => data(await api.get<ApiEnvelope<{ name: string; names: InLanguages }>>(`/admin/certificates/people/${userId}/names`))
export const saveNames = async (userId: string, names: InLanguages) =>
  data(await api.put<ApiEnvelope<{ name: string; names: InLanguages }>>(`/admin/certificates/people/${userId}/names`, { names }))

/** A made-up certificate in the shape the website draws, for previewing a type or template before it is saved. */
export function sampleCertificate(setup: CertificateSetup, type: Pick<CertificateType, 'names' | 'texts' | 'key'>, template: Omit<TemplateInput, 'isDefault' | 'isActive'> | null, extra?: { holder?: string; holderNames?: InLanguages; title?: string; titles?: InLanguages | null }) {
  const look = template ?? setup.templates.find((t) => t.isDefault) ?? null
  return {
    number: 'SJ-2026-SAMPLE1',
    kind: type.key,
    typeName: type.names.en ?? '',
    typeNames: type.names,
    title: extra?.title ?? 'Shri Shyam Phalgun Mela 2026',
    status: 'issued',
    lang: 'en',
    issuedAt: new Date().toISOString(),
    endedAt: null,
    endedBecause: null,
    replacedBy: null,
    holder: extra?.holder ?? 'Shyam Sundar Sharma',
    holderNames: extra?.holderNames ?? { hi: 'श्याम सुंदर शर्मा' },
    detail: { date: new Date().toISOString(), place: 'Rajasthan', designation: 'President', team: 'national', count: 25, titles: extra?.titles ?? null, eventPlace: 'Khatu' },
    eventSlug: null,
    texts: type.texts,
    template: {
      design: look?.design ?? 'shyam',
      backgroundUrl: look?.backgroundUrl ?? null,
      logoUrl: look?.logoUrl ?? null,
      showLogo: look?.showLogo ?? true,
      showSeal: look?.showSeal ?? true,
      showQr: look?.showQr ?? true,
      signatories: look?.signatories ?? [],
    },
    languages: setup.languages,
    verifyUrl: `${setup.siteUrl}/certificates/SJ-2026-SAMPLE1`,
  }
}

/** The website's address: VITE_SITE_URL when set, else the one the backend reports. */
export function siteAddress(fromBackend: string) {
  const configured = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '')
  return configured || fromBackend.replace(/\/+$/, '')
}
