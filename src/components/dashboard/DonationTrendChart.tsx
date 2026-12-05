import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { formatRupeesShort } from '../../lib/format'
import type { DonationTrendPoint } from '../../types/api'

const RANGES = [
  { key: 3, label: '3 months' },
  { key: 6, label: '6 months' },
  { key: 12, label: '12 months' },
] as const

/** Seva received month by month, with a choice of how far back, the total for that time, and the best month. */
export function DonationTrendChart({ data }: { data: DonationTrendPoint[] }) {
  const [months, setMonths] = useState<number>(12)
  const shown = data.slice(-months)
  const max = Math.max(...shown.map((d) => d.totalRupees), 1)
  const total = shown.reduce((sum, d) => sum + d.totalRupees, 0)
  const best = shown.reduce<DonationTrendPoint | null>((b, d) => (!b || d.totalRupees > b.totalRupees ? d : b), null)
  const [hover, setHover] = useState<number | null>(null)

  return (
    <section className="flex min-w-0 flex-col gap-5 rounded-2xl border border-card-border-alt bg-white p-6 shadow-[0_6px_18px_rgba(107,31,31,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg font-bold text-heading">Seva received</p>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full bg-[#f6f1ea] p-1" role="group" aria-label="How far back">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setMonths(r.key)}
                aria-pressed={months === r.key}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${months === r.key ? 'bg-white text-heading shadow-sm' : 'text-muted hover:text-heading'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <Link to="/payments" aria-label="Open payments" title="Open payments" className="flex size-9 items-center justify-center rounded-full bg-[#f6f1ea] text-body hover:text-orange">
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-10 gap-y-2">
        <div>
          <p className="text-[30px] font-bold leading-none tracking-tight text-heading">{formatRupeesShort(total)}</p>
          <p className="mt-1 text-[12px] text-muted">In the last {months} months</p>
        </div>
        {best && best.totalRupees > 0 && (
          <div>
            <p className="text-[30px] font-bold leading-none tracking-tight text-heading">{formatRupeesShort(best.totalRupees)}</p>
            <p className="mt-1 text-[12px] text-muted">Best month ({best.month})</p>
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">No seva received yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="relative flex h-[190px] items-end gap-2 border-b border-card-border-alt">
            {[0.25, 0.5, 0.75].map((f) => (
              <span key={f} aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-card-border-alt" style={{ bottom: `${f * 100}%` }} />
            ))}
            {shown.map((point, i) => {
              const height = Math.max((point.totalRupees / max) * 100, point.totalRupees > 0 ? 3 : 1.5)
              const on = hover === i
              return (
                <div
                  key={point.month + i}
                  className="relative flex h-full flex-1 items-end justify-center"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  {on && (
                    <span className="absolute z-10 -translate-y-2 whitespace-nowrap rounded-full bg-heading px-2.5 py-1 text-[11px] font-semibold text-white" style={{ bottom: `${height}%` }}>
                      ₹{point.totalRupees.toLocaleString('en-IN')}
                    </span>
                  )}
                  <div
                    className={`w-full max-w-[38px] rounded-t-lg transition-colors ${on || i === shown.length - 1 ? 'bg-gradient-to-t from-orange to-[#ffb347]' : 'bg-gradient-to-t from-maroon/80 to-maroon/50'}`}
                    style={{ height: `${height}%` }}
                  />
                </div>
              )
            })}
          </div>
          <div className="flex gap-2">
            {shown.map((point, i) => (
              <p key={point.month + i} className={`flex-1 text-center text-[11px] ${hover === i ? 'font-semibold text-heading' : 'text-muted'}`}>
                {point.month}
              </p>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
