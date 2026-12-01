import type { Seva, SevaMethod } from '../api/sevas'
import { SEVA_CARDS } from './sevaCards'

/** The sevas offered on the website, with their names as they are shown now. */
export type SevaKind = { slug: string; title: string }
export const SEVA_KINDS: SevaKind[] = SEVA_CARDS.map(({ slug, title }) => ({ slug, title }))

export const METHODS: { key: SevaMethod; label: string }[] = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'bank', label: 'Bank transfer' },
  { key: 'cheque', label: 'Cheque' },
  { key: 'other', label: 'Other' },
]

export const kindTitle = (slug: string | null | undefined, kinds: SevaKind[] = SEVA_KINDS) => kinds.find((k) => k.slug === slug)?.title

export const amountOf = (s: Pick<Seva, 'amountInRupees'>) => Number(s.amountInRupees) || 0

export const dateOf = (s: Seva) => s.paidAt ?? s.createdAt

export const howPaid = (s: Seva) => (s.source === 'manual' ? (METHODS.find((m) => m.key === s.payMethod)?.label ?? 'Recorded') : 'Online')

/** What a devotee wrote for a "Seva of Own Wish" (the first line of the message). */
const wishOf = (s: Pick<Seva, 'sevaType' | 'message'>) => (s.sevaType === 'your-choice' ? (/^Seva wish:\s*(.+)/.exec(s.message ?? '')?.[1]?.trim() ?? '') : '')

/** What the website's card says for a seva, given what is typed (or saved). */
export function websiteCard(s: { anonymous: boolean; donorName: string; publicName?: string | null; publicTitle?: string | null; publicWish?: string | null; cause: string; sevaType: string | null; message?: string | null }, kinds: SevaKind[] = SEVA_KINDS) {
  return {
    name: s.anonymous ? 'A devotee' : s.publicName?.trim() || s.donorName.trim() || 'A devotee',
    title: s.publicTitle?.trim() || kindTitle(s.sevaType, kinds) || s.cause.trim() || 'Seva',
    wish: s.anonymous ? '' : s.publicWish?.trim() || wishOf({ sevaType: s.sevaType, message: s.message ?? null }),
  }
}
