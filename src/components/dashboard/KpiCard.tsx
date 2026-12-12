import { Link } from 'react-router-dom'
import { ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import { CountUp } from './chartKit'

/**
 * One headline number: a coloured icon tile, the number counting up, a chip beside it (something to act on), a line under
 * it and, when there is one, a small trend line along the foot. A soft circle of the card's colour sits in the corner. The
 * whole card opens the page where the number is handled.
 */
export function KpiCard({
  label,
  value,
  icon: Icon,
  color,
  to,
  chip,
  note,
  trend,
  delay = 0,
}: {
  label: string
  value: number
  icon: LucideIcon
  /** the card's colour (icon tile, corner circle, trend line) */
  color: string
  to: string
  chip?: { text: string; alert?: boolean }
  note?: string
  /** a few numbers, oldest first, for the trend line */
  trend?: number[]
  delay?: number
}) {
  const id = `spark-${label.replace(/\W+/g, '')}`
  return (
    <Link
      to={to}
      style={{ animationDelay: `${delay}ms` }}
      className="sj-rise group relative isolate flex min-w-0 flex-col overflow-hidden rounded-[20px] border border-card-border-alt bg-white/90 p-5 shadow-[0_1px_1px_rgba(0,0,0,0.04),0_10px_30px_rgba(107,31,31,0.06)] backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(107,31,31,0.13)]"
    >
      <span aria-hidden className="absolute -top-10 -right-10 -z-10 size-32 rounded-full opacity-[0.13] transition-transform duration-500 group-hover:scale-125" style={{ background: color }} />
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 items-center justify-center rounded-2xl text-white shadow-[0_8px_18px_rgba(0,0,0,0.12)]" style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)` }}>
          <Icon size={20} strokeWidth={2.2} />
        </span>
        <ArrowUpRight size={18} className="text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
      </div>
      <p className="mt-4 text-[12.5px] font-medium text-body">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <p className="text-[30px] font-bold leading-none tracking-tight text-heading">
          <CountUp value={value} format={(n) => n.toLocaleString('en-IN')} />
        </p>
        {chip && <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${chip.alert ? 'animate-pulse bg-orange text-white' : 'bg-success/10 text-success'}`}>{chip.text}</span>}
      </div>
      {note && <p className="mt-1.5 text-[11.5px] text-muted">{note}</p>}
      {trend && trend.length > 1 && (
        <div className="-mx-5 -mb-5 mt-3 h-12">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend.map((v, i) => ({ i, v }))} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} isAnimationActive animationDuration={1000} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Link>
  )
}
