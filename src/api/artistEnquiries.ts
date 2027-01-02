import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** A booking enquiry sent with an artist's Book form on the website. */
export interface ArtistEnquiry {
  id: string
  artistId: string
  artistName: string
  ownerName?: string
  ownerEmail?: string
  name: string
  phone: string
  email: string | null
  date: string
  place: string
  answers: { question: string; answer: string }[]
  status: 'new' | 'seen' | 'done'
  signedIn: boolean
  createdAt: string
}

export async function fetchArtistEnquiries() {
  const res = await api.get<ApiEnvelope<ArtistEnquiry[]>>('/admin/artist-enquiries')
  return res.data.data
}

export async function setArtistEnquiryStatus(id: string, status: ArtistEnquiry['status']) {
  const res = await api.patch<ApiEnvelope<ArtistEnquiry>>(`/admin/artist-enquiries/${id}`, { status })
  return res.data.data
}
