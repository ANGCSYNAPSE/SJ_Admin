import { api } from './client'
import type { ApiEnvelope } from '../types/api'

type Item = { id: string; hidden?: boolean }
export interface Showcase {
  /** the picture across the top of their page, their photo there, and the line under their name */
  cover?: string
  photo?: string
  tagline?: string
  kinds: string[]
  events: (Item & { when: 'past' | 'upcoming'; name: string; date: string; place: string; poster?: string; note?: string })[]
  photos: (Item & { url: string; caption?: string })[]
  videos: (Item & { url: string; title?: string })[]
  socials: Partial<Record<'youtube' | 'instagram' | 'facebook' | 'spotify' | 'website', string>>
  hiddenSocials?: string[]
  playlist: (Item & { title: string; url: string })[]
  achievements: (Item & { title: string; year?: string })[]
}
export type ShowcasePart = 'events' | 'photos' | 'videos' | 'playlist' | 'achievements' | 'socials'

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
    /** what they show on their profile; the team can hide any single item */
    showcase?: Showcase
    /** changes they made to their page after approval, waiting for the team */
    showcaseDraft?: Showcase & { sentAt: string }
    showcaseReview?: { status: 'approved' | 'declined'; note: string | null; at: string }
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

/** Hides or shows one item of what a person sent (an event, a photo, a link …); the rest stays. */
export async function setShowcaseItem(requestId: string, part: ShowcasePart, id: string, hidden: boolean) {
  const res = await api.patch<ApiEnvelope<CustomRoleRequest>>(`/admin/verification/role-requests/${requestId}/showcase`, { part, id, hidden })
  return res.data
}

/** Approve the changes a person made to their page (they go live), or decline them with a note they see. */
export async function decideShowcaseDraft(requestId: string, action: 'approve' | 'decline', note?: string) {
  const res = await api.patch<ApiEnvelope<CustomRoleRequest>>(`/admin/verification/role-requests/${requestId}/showcase-draft`, { action, ...(note ? { note } : {}) })
  return res.data
}

/** One person who can be on the website's Artists page, and whether they show there now. */
export interface DirectoryArtist {
  id: string
  /** an older signup registration, or a role of the Role Manager */
  source: 'registration' | 'role'
  kind: 'artist' | 'dancer' | 'musician'
  userId?: string
  name: string
  role: string
  photo: string | null
  place: string
  listed: boolean
  /** false when the role itself is switched off the Artists page in the Role Manager */
  roleListed: boolean
  addedByTeam?: boolean
  addedAt: string
}

const directory = '/admin/verification/role-requests/directory'

export async function fetchArtistDirectory() {
  return (await api.get<ApiEnvelope<DirectoryArtist[]>>(directory)).data.data
}

/** Takes an artist off the Artists page (listed false), or puts them back. */
export async function setArtistListed(id: string, listed: boolean) {
  return (await api.put<ApiEnvelope<{ id: string; listed: boolean }>>(`${directory}/${id}`, { listed })).data
}

/** Adds an artist: an existing account gets an approved artist role, with its kinds and the line under their name. */
export async function addArtist(input: { userId: string; formId: string; kinds: string[]; tagline?: string; shareMedia: boolean }) {
  return (await api.post<ApiEnvelope<CustomRoleRequest>>(directory, input)).data
}
