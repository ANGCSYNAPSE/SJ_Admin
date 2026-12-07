import { api } from './client'
import type { ApiEnvelope } from '../types/api'

/** The certificate designs the website can draw (Royal Blue is "sapphire"). */
export const CERTIFICATE_DESIGNS = [
  { id: 'sapphire', name: 'Royal Blue', colours: ['#163a7a', '#d4a937', '#f7f9fd'] },
  { id: 'shyam', name: 'Shyam Classic', colours: ['#7a1f1f', '#d4a937', '#fffaf0'] },
  { id: 'royal', name: 'Black & Gold', colours: ['#151515', '#d4a937', '#fffdf8'] },
  { id: 'emerald', name: 'Emerald', colours: ['#0f5a3e', '#d4a937', '#f8fbf8'] },
  { id: 'golden', name: 'Golden Waves', colours: ['#c9a24a', '#f3e2b3', '#fffdf6'] },
  { id: 'temple', name: 'Temple Toran', colours: ['#8b1d1d', '#e0a526', '#fdf3e1'] },
] as const
export type CertificateDesign = (typeof CERTIFICATE_DESIGNS)[number]['id']

/** The website's settings, edited on the Settings page. */
export interface SiteSettings {
  organisation: { name: string; tagline: string; contactEmail: string; phone: string; whatsapp: string; office: string }
  social: { facebook: string; instagram: string; youtube: string; twitter: string }
  announcement: { enabled: boolean; text: string; link: string; tone: 'info' | 'festival' | 'alert' }
  darshan: { liveUrl: string; channelUrl: string }
  /** The one design the website draws every member's certificate of appreciation in. */
  certificate: { design: CertificateDesign }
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
