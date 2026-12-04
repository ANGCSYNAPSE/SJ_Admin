import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** The website's settings, edited on the Settings page. */
export interface SiteSettings {
  organisation: { name: string; tagline: string; contactEmail: string; phone: string; whatsapp: string; office: string }
  social: { facebook: string; instagram: string; youtube: string; twitter: string }
  announcement: { enabled: boolean; text: string; link: string; tone: 'info' | 'festival' | 'alert' }
  darshan: { liveUrl: string; channelUrl: string }
  updatedAt: string | null
}

export type SettingsSection = Exclude<keyof SiteSettings, 'updatedAt'>

export async function fetchSiteSettings() {
  return (await api.get<ApiEnvelope<SiteSettings>>('/admin/settings')).data.data
}

/** Saves one section; the others stay as they are. */
export async function saveSiteSettings<K extends SettingsSection>(section: K, values: SiteSettings[K]) {
  const res = await api.patch<ApiEnvelope<SiteSettings>>('/admin/settings', { [section]: values })
  return { settings: res.data.data, message: res.data.message }
}

/** Ends every sign-in of this account, here and on every other device. */
export async function signOutEverywhere() {
  await api.post('/auth/logout-everywhere')
}
