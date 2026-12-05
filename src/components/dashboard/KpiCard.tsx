import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react'

/**
 * One headline number: the label, the number with a small coloured chip beside it (a change, or a count to act on), a line
 * under it, and a round icon on the right. The whole card opens the page where the number is handled.
 */
export function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
  to,
  chip,
  note,
}: {
  label: string
  value: string
  icon: LucideIcon
  /** the icon's circle: a soft background and the icon colour */
  tone: string
  to: string
  chip?: { text: string; trend?: 'up' | 'down'; alert?: boolean }
  note?: string
}) {
  const chipStyle = chip?.alert
    ? 'bg-orange text-white'
    : chip?.trend === 'down'
      ? 'bg-red-600 text-white'
      : 'bg-success text-white'
  return (
    <Link
      to={to}
      className="group flex min-w-0 flex-col gap-3 rounded-2xl border border-card-border-alt bg-white p-5 shadow-[0_6px_18px_rgba(107,31,31,0.05)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(107,31,31,0.1)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-body">{label}</p>
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${tone}`}>
          <Icon size={20} strokeWidth={2.2} />
        </span>
      </div>
      <div className="-mt-3 flex flex-wrap items-center gap-2">
        <p className="text-[30px] font-bold leading-none tracking-tight text-heading">{value}</p>
        {chip && (
          <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${chipStyle}`}>
            {chip.text}
            {chip.trend === 'up' && <ArrowUpRight size={12} />}
            {chip.trend === 'down' && <ArrowDownRight size={12} />}
          </span>
        )}
      </div>
      {note && <p className="text-[12px] text-muted">{note}</p>}
    </Link>
  )
}
