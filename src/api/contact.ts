import { api } from './client'
import type { ApiEnvelope, ContactInquiry } from '../types/api'

export async function fetchContactInquiries() {
  const res = await api.get<ApiEnvelope<ContactInquiry[]>>('/admin/contact')
  return res.data.data
}

export async function markContactInquiryHandled(id: string) {
  const res = await api.patch<ApiEnvelope<ContactInquiry>>(`/admin/contact/${id}/handle`)
  return res.data.data
}

export async function deleteContactInquiry(id: string) {
  await api.delete(`/admin/contact/${id}`)
}
