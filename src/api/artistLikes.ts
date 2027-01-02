import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** The likes, shares and booking requests of one artist page. */
export interface ArtistStats {
  likes: number
  /** likes from signed-in accounts (the rest are visitors) */
  memberLikes: number
  shares: number
  enquiries: number
  lastLikeAt: string | null
}

/** One like or share: a signed-in person (their name) or a visitor (the address and place it came from). */
export interface ArtistReaction {
  id: string
  signedIn: boolean
  userId?: string
  name: string
  email: string | null
  mobile: string | null
  ip: string | null
  place: string | null
  at: string
  /** a share: through the phone's share sheet ("app") or a copied link */
  how?: 'app' | 'link'
}

/** Each artist page's numbers, by its id. */
export async function fetchArtistStats() {
  return (await api.get<ApiEnvelope<Record<string, ArtistStats>>>('/admin/artist-likes')).data.data
}

/** Who liked and who shared one artist page, newest first. */
export async function fetchArtistReactions(id: string) {
  return (await api.get<ApiEnvelope<{ likes: ArtistReaction[]; shares: ArtistReaction[] }>>(`/admin/artist-likes/${id}`)).data.data
}
