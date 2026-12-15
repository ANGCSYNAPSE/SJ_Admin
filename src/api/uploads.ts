import { api } from './client'
import type { ApiEnvelope } from '../types/api'

interface UploadResult {
  url: string
  filename: string
  mimeType: string
  size: number
}

/** What a file is for; the backend keeps it in that folder of the bucket (uploads/ssj/<folder>/...). */
export type UploadFolder =
  | 'avatars'
  | 'registrations'
  | 'gallery'
  | 'seva'
  | 'team'
  | 'ads'
  | 'blog'
  | 'events'
  | 'certificates'

export async function uploadFile(file: File, folder: UploadFolder) {
  const form = new FormData()
  form.append('folder', folder)
  form.append('file', file)
  const res = await api.post<ApiEnvelope<UploadResult>>('/uploads', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.data
}
