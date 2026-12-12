import { useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Info } from 'lucide-react'
import type { LedgerKind, PointsBreakdown } from '../../types/api'

type Part = keyof PointsBreakdown['parts']

/** What each source of points is, in the words the team uses. `each` says what one entry is. */
const PART_INFO: Record<Part, { label: string; tag: string; text: string; each: string; style: string }> = {
  welcome: {
    label: 'Welcome bonus',
    tag: 'Welcome',
    text: 'Given once to every new person, with or without a referral code.',
    each: 'joining',
    style: 'bg-[#eaf3ff] text-[#1d4f91]',
  },
  bonus: {
    label: 'Referral bonus',
    tag: 'Bonus',
    text: 'Extra points, given once, to a new person who joined with someone’s referral code.',
    each: 'joining',
    style: 'bg-[#e0f2fe] text-[#075985]',
  },
  direct: {
    label: 'Referral rewards',
    tag: 'Level 1',
    text: 'People who registered with this person’s own code.',
    each: 'person',
    style: 'bg-[#fff1d8] text-[#b45309]',
  },
  chain: {
    label: 'Network referrals',
    tag: 'Level 2+',
    text: 'People who joined further down: invited by someone this person invited, and so on.',
    each: 'person',
    style: 'bg-[#fdecef] text-[#9b2335]',
  },
  main: {
    label: 'Main account referral reward',
    tag: 'Main account',
    text: 'The main account’s referral reward for every new devotee who joins anywhere in the tree (a % of the direct referral reward).',
    each: 'person',
    style: 'bg-[#f3e8ff] text-[#6b21a8]',
  },
  milestone: {
    label: 'Milestones',
    tag: 'Milestone',
    text: 'Bonus for reaching a network size, e.g. 10 or 25 people.',
    each: 'milestone',
    style: 'bg-[#fef9c3] text-[#854d0e]',
  },
  seva: {
    label: 'Seva',
    tag: 'Seva',
    text: 'Points for seva activities the team verified.',
    each: 'seva',
    style: 'bg-[#e8f7ee] text-[#1e7b3a]',
  },
  promotion: {
    label: 'Promotional rewards',
    tag: 'Promo',
    text: 'Points from a campaign or special activity, given by an admin.',
    each: 'reward',
    style: 'bg-[#fce7f3] text-[#9d174d]',
  },
  adjustment: {
    label: 'By the team',
    tag: 'Adjusted',
    text: 'Points added or taken away by an admin, always with a reason.',
    each: 'change',
    style: 'bg-[#eef0f3] text-[#4b5563]',
  },
  redeemed: {
    label: 'Used for discounts',
    tag: 'Redeemed',
    text: 'Points spent for a discount on seva or the registration fee (only once the payment went through).',
    each: 'payment',
    style: 'bg-[#fee2e2] text-[#991b1b]',
  },
  refund: {
    label: 'Given back',
    tag: 'Refund',
    text: 'Spent points given back because the payment was cancelled or refunded.',
    each: 'refund',
    style: 'bg-[#dcfce7] text-[#166534]',
  },
}

/** Which source one ledger entry belongs to. */
function partOf(kind: LedgerKind, level: number | null): Part {
  if (kind === 'referral') return (level ?? 1) > 1 ? 'chain' : 'direct'
  if (kind === 'network') return 'main'
  if (kind === 'redemption') return 'redeemed'
  return kind
}

/** One entry's source as a coloured tag, with its level for network referrals. */
export function EntryTag({ kind, level }: { kind: LedgerKind; level: number | null }) {
  const part = partOf(kind, level)
  return (
    <span title={PART_INFO[part].text} className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold ${PART_INFO[part].style}`}>
      {part === 'chain' && level ? `Level ${level}` : PART_INFO[part].tag}
    </span>
  )
}

const ORDER: Part[] = ['welcome', 'bonus', 'direct', 'chain', 'main', 'milestone', 'seva', 'promotion', 'adjustment', 'redeemed', 'refund']
const EMPTY = { points: 0, count: 0 }
/** A source's numbers (an older backend leaves the newer sources out). */
const partIn = (breakdown: PointsBreakdown, key: Part) => breakdown.parts[key] ?? EMPTY

/**
 * A small "i" that shows `children` on hover or keyboard focus. The panel is drawn on top of the page (not inside the
 * table), so a scrolling table never cuts it off.
 */
export function InfoTip({ children, label = 'More about this', className = '' }: { children: ReactNode; label?: string; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [at, setAt] = useState<{ x: number; y: number; up: boolean } | null>(null)
  const show = () => {
    const r = ref.current?.getBoundingClientRect()
    if (!r) return
    const up = r.bottom + 260 > window.innerHeight
    setAt({ x: Math.min(Math.max(r.left + r.width / 2, 170), window.innerWidth - 170), y: up ? r.top - 8 : r.bottom + 8, up })
  }
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        onMouseEnter={show}
        onMouseLeave={() => setAt(null)}
        onFocus={show}
        onBlur={() => setAt(null)}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (at) setAt(null)
          else show()
        }}
        className={`inline-flex size-4 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-orange focus:text-orange focus:outline-none ${className}`}
      >
        <Info size={14} />
      </button>
      {at &&
        createPortal(
          <div
            role="tooltip"
            style={{ left: at.x, top: at.y, transform: `translate(-50%, ${at.up ? '-100%' : '0'})` }}
            className="pointer-events-none fixed z-[100] w-[320px] rounded-xl border border-card-border-alt bg-white p-3.5 text-left text-[12px] font-normal normal-case leading-relaxed tracking-normal text-body shadow-xl"
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}

/** Each source of points with how many entries, the points, and the total underneath. Empty sources are left out. */
export function BreakdownList({ breakdown, title }: { breakdown: PointsBreakdown; title?: string }) {
  const used = ORDER.filter((key) => partIn(breakdown, key).count > 0 || partIn(breakdown, key).points !== 0)
  return (
    <div className="flex flex-col gap-2">
      {title && <p className="text-[12px] font-bold text-heading">{title}</p>}
      {used.length === 0 ? (
        <p className="text-muted">No points yet.</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {used.map((key) => {
            const part = partIn(breakdown, key)
            const info = PART_INFO[key]
            return (
              <li key={key} className="flex items-start gap-2">
                <span className={`mt-px shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${info.style}`}>{info.tag}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-heading">{info.label}</span>
                  <span className="block text-[11px] text-muted">
                    {part.count} {part.count === 1 ? info.each : `${info.each}s`}
                    {key !== 'adjustment' && key !== 'redeemed' && key !== 'refund' && part.count > 0 && part.points % part.count === 0 ? ` × ${part.points / part.count}` : ''}
                  </span>
                </span>
                <span className={`shrink-0 font-bold ${part.points < 0 ? 'text-red-600' : 'text-maroon'}`}>
                  {part.points > 0 ? '+' : ''}
                  {part.points.toLocaleString('en-IN')}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      <p className="flex justify-between border-t border-card-border-alt pt-2 font-bold text-heading">
        <span>Total</span>
        <span>{breakdown.total.toLocaleString('en-IN')} points</span>
      </p>
    </div>
  )
}

/** The sources as small coloured tags with their points, for a row or a card (no hover needed). */
export function BreakdownTags({ breakdown, max = 4 }: { breakdown: PointsBreakdown; max?: number }) {
  // biggest first, so a row's main source is never hidden behind "+N more"
  const used = ORDER.filter((key) => partIn(breakdown, key).points !== 0).sort(
    (a, b) => Math.abs(partIn(breakdown, b).points) - Math.abs(partIn(breakdown, a).points),
  )
  if (!used.length) return null
  return (
    <span className="flex flex-wrap gap-1">
      {used.slice(0, max).map((key) => (
        <span key={key} title={PART_INFO[key].label} className={`rounded px-1.5 py-px text-[10px] font-semibold ${PART_INFO[key].style}`}>
          {PART_INFO[key].tag} {partIn(breakdown, key).points > 0 ? '+' : ''}
          {partIn(breakdown, key).points.toLocaleString('en-IN')}
        </span>
      ))}
      {used.length > max && <span className="text-[10px] text-muted">+{used.length - max} more</span>}
    </span>
  )
}

/** Every source explained (for the "how points work" tooltip). */
export function PointsLegend() {
  return (
    <ul className="flex flex-col gap-1.5">
      {ORDER.map((key) => (
        <li key={key} className="flex items-start gap-2">
          <span className={`mt-px shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${PART_INFO[key].style}`}>{PART_INFO[key].tag}</span>
          <span>
            <b className="text-heading">{PART_INFO[key].label}.</b> {PART_INFO[key].text}
          </span>
        </li>
      ))}
    </ul>
  )
}
