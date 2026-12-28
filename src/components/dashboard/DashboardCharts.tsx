import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DonationTrendPoint } from '../../types/api'
import { ChartCard, CountUp, PALETTE, Segmented, TooltipBox, inr, shortInr } from './chartKit'
import { RangePicker, defaultCustom, rangeOf, type Custom, type Period, type Slot } from './chartRange'

const RANGES: [number, string][] = [
  [3, '3M'],
  [6, '6M'],
  [12, '12M'],
]
const axis = { fontSize: 11, fill: '#968a8a' }

type SeriesKey = 'seva' | 'membership' | 'registration'
/** The three ways money comes in, in BoardUI's area-chart colours. */
const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: 'seva', label: 'Seva', color: '#84cc16' },
  { key: 'membership', label: 'Membership', color: '#3b82f6' },
  { key: 'registration', label: 'Registration', color: '#a855f7' },
]

/** Money received on one day (India time), by kind. */
export interface MoneyDay {
  date: string
  seva: number
  membership: number
  registration: number
}
type Row = { label: string; full: string } & Record<SeriesKey, number>

/** Each chart point's money, added up from the days it covers. */
function moneyRows(index: Map<string, MoneyDay>, slots: Slot[]): Row[] {
  return slots.map((slot) => {
    const row: Row = { label: slot.label, full: slot.full, seva: 0, membership: 0, registration: 0 }
    for (const key of slot.days) {
      const day = index.get(key)
      if (day) for (const s of SERIES) row[s.key] += day[s.key]
    }
    return row
  })
}

/**
 * Money received as stacked areas with soft gradient fills (BoardUI's Area Chart Card): seva, membership and registration,
 * day by day for this month or month by month. The headline counts up to the total for the time chosen, with the change
 * against the time before it, and swaps to the day or month under the pointer; the tiles under the chart give each kind's
 * total (or that point's) and turn it off and on. `partial` says designation fees are not in the numbers yet.
 */
export function MoneyChart({ days, partial }: { days: MoneyDay[]; partial?: boolean }) {
  const [period, setPeriod] = useState<Period>('day')
  const [custom, setCustom] = useState<Custom>(defaultCustom)
  const [off, setOff] = useState<SeriesKey[]>([])
  const [hover, setHover] = useState<number | null>(null)
  const index = useMemo(() => new Map(days.map((d) => [d.date, d])), [days])
  const { rows, head, before, title, versus } = useMemo(() => {
    const range = rangeOf(period, custom)
    return { rows: moneyRows(index, range.slots), head: moneyRows(index, range.head), before: moneyRows(index, range.before), title: range.title, versus: range.versus }
  }, [index, period, custom])
  const on = SERIES.filter((s) => !off.includes(s.key))
  const sum = (r: Row) => on.reduce((n, s) => n + r[s.key], 0)
  const total = head.reduce((n, r) => n + sum(r), 0)
  const earlier = before.reduce((n, r) => n + sum(r), 0)
  const change = earlier ? (total - earlier) / earlier : null
  const focus = hover !== null ? (rows[hover] ?? null) : null
  const tile = (key: SeriesKey) => (focus ? focus[key] : head.reduce((n, r) => n + r[key], 0))
  const empty = rows.every((r) => SERIES.every((s) => r[s.key] === 0))

  return (
    <section className="sj-rise flex min-w-0 flex-col gap-3 rounded-[20px] border border-card-border-alt bg-[#f7f5f2] p-4 shadow-[0_1px_1px_rgba(0,0,0,0.04),0_10px_30px_rgba(107,31,31,0.06)] sm:p-5" style={{ animationDelay: '80ms' }}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-1">
        <div>
          <p className="text-[13px] font-medium text-body">Money received · <span className="text-muted">{focus ? focus.full : title}</span></p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2">
            <span className="text-[28px] leading-tight font-semibold tracking-tight text-heading">
              <CountUp value={focus ? sum(focus) : total} format={inr} />
            </span>
            {focus ? null : (
              change !== null && (
                <span title={`Against ${versus}`} className={`rounded-md px-2 py-0.5 text-[12px] font-semibold ${change >= 0 ? 'bg-[#d9f99d] text-[#3f6212]' : 'bg-red-100 text-red-700'}`}>
                  {change >= 0 ? '+' : ''}
                  {(change * 100).toFixed(1)}%
                </span>
              )
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <RangePicker
            period={period}
            custom={custom}
            onPeriod={(p) => {
              setPeriod(p)
              setHover(null)
            }}
            onCustom={(c) => {
              setCustom(c)
              setHover(null)
            }}
          />
          <Link to="/payments" aria-label="Open payments" title="Open payments" className="flex size-8 items-center justify-center rounded-xl border border-card-border-alt bg-white text-body shadow-sm transition-colors hover:bg-orange hover:text-white">
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>

      <div className="relative h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={rows}
            margin={{ top: 10, right: 8, left: -6, bottom: 0 }}
            onMouseMove={(state) => setHover(state?.activeTooltipIndex != null ? Number(state.activeTooltipIndex) : null)}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              {SERIES.map((s) => (
                <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0.03} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke="#e5e0d8" strokeDasharray="4 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} dy={8} interval={rows.length > 12 ? 'preserveStartEnd' : 0} minTickGap={12} padding={{ left: 4, right: 4 }} />
            <YAxis tickLine={false} axisLine={false} tick={axis} width={48} tickFormatter={(v: number) => shortInr(v)} domain={[0, (max: number) => Math.max(max, 100)]} allowDecimals={false} />
            <Tooltip cursor={{ stroke: '#b9ada0', strokeDasharray: '4 4' }} content={() => null} />
            {on.map((s) => (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stackId="money"
                stroke={s.color}
                strokeWidth={2}
                fill={`url(#fill-${s.key})`}
                dot={rows.length === 1 ? { r: 4, fill: s.color, stroke: '#fff', strokeWidth: 2 } : false}
                activeDot={{ r: 4.5, strokeWidth: 2, stroke: '#fff', fill: s.color }}
                animationDuration={900}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
        {empty && <p className="pointer-events-none absolute inset-x-0 top-[38%] text-center text-[13px] text-muted">No money received in this time yet.</p>}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {SERIES.map((s) => {
          const shown = !off.includes(s.key)
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={shown}
              onClick={() => setOff(shown ? (on.length > 1 ? [...off, s.key] : off) : off.filter((k) => k !== s.key))}
              className={`rounded-xl px-3 py-2.5 text-left transition-all ${shown ? 'bg-white shadow-sm' : 'bg-white/40 opacity-50'}`}
              title={shown ? `Hide ${s.label}` : `Show ${s.label}`}
            >
              <span className="flex items-center gap-1.5 text-[13px] text-body">
                <span className="size-3 rounded-[4px]" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="mt-0.5 block text-[15px] font-semibold text-heading">
                <CountUp value={tile(s.key)} format={inr} />
              </span>
            </button>
          )
        })}
      </div>
      {partial && <p className="px-1 text-[11.5px] text-muted">Membership here is upgrades paid on the website; designation fees the team records join once the backend update is live.</p>}
    </section>
  )
}

/**
 * New accounts month by month as bars; the bar under the pointer is outlined and the headline counts to it. Hidden when
 * the server does not send sign-ups.
 */
export function SignupsChart({ data, days }: { data: DonationTrendPoint[]; /** new accounts per day; an older server sends none */ days?: SignupDay[] | null }) {
  if (days) return <DailySignups days={days} />
  return <MonthlySignups data={data} />
}

/** New accounts on one day (India time). */
export interface SignupDay {
  date: string
  count: number
}

/** New accounts as bars for the time chosen (daily by default), with the change against the time before. */
function DailySignups({ days }: { days: SignupDay[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [period, setPeriod] = useState<Period>('day')
  const [custom, setCustom] = useState<Custom>(defaultCustom)
  const index = useMemo(() => new Map(days.map((d) => [d.date, d.count])), [days])
  const { rows, total, earlier, title, versus } = useMemo(() => {
    const range = rangeOf(period, custom)
    const count = (slots: Slot[]) => slots.map((slot) => ({ label: slot.label, full: slot.full, value: slot.days.reduce((n, k) => n + (index.get(k) ?? 0), 0) }))
    const add = (rs: { value: number }[]) => rs.reduce((n, r) => n + r.value, 0)
    return { rows: count(range.slots), total: add(count(range.head)), earlier: add(count(range.before)), title: range.title, versus: range.versus }
  }, [index, period, custom])
  const focus = hover !== null ? rows[hover] : null
  const last = rows.length - 1
  const change = earlier ? (total - earlier) / earlier : null
  return (
    <ChartCard
      title="New sign-ups"
      sub="Accounts made on the website"
      delay={160}
      action={
        <RangePicker
          period={period}
          custom={custom}
          onPeriod={(p) => {
            setPeriod(p)
            setHover(null)
          }}
          onCustom={(c) => {
            setCustom(c)
            setHover(null)
          }}
        />
      }
    >
      <div>
        <p className="flex items-center gap-2 text-[28px] font-bold leading-none tracking-tight text-heading">
          <CountUp value={focus ? focus.value : total} format={(n) => n.toLocaleString('en-IN')} />
          {!focus && change !== null && (
            <span title={`Against ${versus}`} className={`rounded-md px-2 py-0.5 text-[12px] font-semibold ${change >= 0 ? 'bg-[#d9f99d] text-[#3f6212]' : 'bg-red-100 text-red-700'}`}>
              {change >= 0 ? '+' : ''}
              {(change * 100).toFixed(0)}%
            </span>
          )}
        </p>
        <p className="mt-1 text-[12px] text-muted">{focus ? focus.full : title}</p>
      </div>
      <div className="h-[170px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            margin={{ top: 6, right: 0, left: -24, bottom: 0 }}
            onMouseMove={(state) => setHover(state?.activeTooltipIndex != null ? Number(state.activeTooltipIndex) : null)}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="bar-on-daily" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffb347" />
                <stop offset="100%" stopColor={PALETTE.saffron} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#f1e8dc" strokeDasharray="3 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} dy={6} interval={rows.length > 12 ? 'preserveStartEnd' : 0} minTickGap={12} />
            <YAxis tickLine={false} axisLine={false} tick={axis} allowDecimals={false} width={40} domain={[0, (max: number) => Math.max(max, 4)]} />
            <Tooltip cursor={false} content={({ active, payload }) => (active && payload?.length ? <TooltipBox title={String((payload[0].payload as { full?: string }).full ?? '')} rows={[{ label: 'Sign-ups', value: String(payload[0].value ?? 0), color: PALETTE.saffron }]} /> : null)} />
            <Bar dataKey="value" radius={[6, 6, 2, 2]} maxBarSize={30} minPointSize={2} animationDuration={800}>
              {rows.map((_, i) => (
                <Cell key={i} fill={hover === i || (hover === null && i === last) ? 'url(#bar-on-daily)' : '#ead9c6'} stroke={hover === i ? PALETTE.maroon : 'none'} strokeWidth={hover === i ? 1.5 : 0} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** Before the server sends sign-ups by day: month by month. */
function MonthlySignups({ data }: { data: DonationTrendPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [months, setMonths] = useState(6)
  if (!data.some((d) => d.signups !== undefined)) return null
  const rows = data.slice(-months).map((d) => ({ label: d.month, year: d.year, value: d.signups ?? 0 }))
  const total = rows.reduce((n, r) => n + r.value, 0)
  const focus = hover !== null ? rows[hover] : null
  const last = rows.length - 1
  return (
    <ChartCard
      title="New sign-ups"
      sub="Accounts made on the website"
      delay={160}
      action={<Segmented label="How far back" value={months} options={RANGES} onChange={(m) => { setMonths(m); setHover(null) }} />}
    >
      <div>
        <p className="text-[28px] font-bold leading-none tracking-tight text-heading">
          <CountUp value={focus ? focus.value : total} format={(n) => n.toLocaleString('en-IN')} />
        </p>
        <p className="mt-1 text-[12px] text-muted">{focus ? `In ${focus.label}${focus.year ? ` ${focus.year}` : ''}` : `In the last ${months} months`}</p>
      </div>
      <div className="h-[170px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            margin={{ top: 6, right: 0, left: -24, bottom: 0 }}
            onMouseMove={(state) => setHover(state?.activeTooltipIndex != null ? Number(state.activeTooltipIndex) : null)}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="bar-on" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffb347" />
                <stop offset="100%" stopColor={PALETTE.saffron} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#f1e8dc" strokeDasharray="3 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} dy={6} />
            <YAxis tickLine={false} axisLine={false} tick={axis} allowDecimals={false} width={40} domain={[0, (max: number) => Math.max(max, 4)]} />
            <Tooltip cursor={false} content={({ active, payload, label }) => (active && payload?.length ? <TooltipBox title={String(label)} rows={[{ label: 'Sign-ups', value: String(payload[0].value ?? 0), color: PALETTE.saffron }]} /> : null)} />
            <Bar dataKey="value" radius={[8, 8, 3, 3]} maxBarSize={34} minPointSize={3} animationDuration={800}>
              {rows.map((_, i) => (
                <Cell
                  key={i}
                  fill={hover === i || (hover === null && i === last) ? 'url(#bar-on)' : '#ead9c6'}
                  stroke={hover === i ? PALETTE.maroon : 'none'}
                  strokeWidth={hover === i ? 1.5 : 0}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** The people in each team as a ring, with the total in the middle. */
export function TeamsRing({ teams }: { teams: { management: number | null; national: number | null; international: number | null } | null }) {
  const [hover, setHover] = useState<number | null>(null)
  if (!teams) return null
  const parts = [
    { label: 'National Team', value: teams.national ?? 0, color: PALETTE.saffron },
    { label: 'Management Team', value: teams.management ?? 0, color: PALETTE.maroon },
    { label: 'International Team', value: teams.international ?? 0, color: PALETTE.gold },
  ]
  const total = parts.reduce((n, p) => n + p.value, 0)
  const focus = hover !== null ? parts[hover] : null
  return (
    <ChartCard
      title="Team members"
      sub="People serving in each team"
      delay={220}
      action={
        <Link to="/teams" aria-label="Open teams" title="Open teams" className="flex size-8 items-center justify-center rounded-full bg-[#f6f1ea] text-body transition-colors hover:bg-orange hover:text-white">
          <ArrowUpRight size={15} />
        </Link>
      }
    >
      <div className="flex items-center gap-5">
        <div className="relative size-[150px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={total ? parts : [{ label: 'none', value: 1, color: '#efe5d8' }]}
                dataKey="value"
                innerRadius={52}
                outerRadius={70}
                paddingAngle={total ? 3 : 0}
                cornerRadius={6}
                stroke="none"
                startAngle={90}
                endAngle={-270}
                onMouseEnter={(_, i) => total && setHover(i)}
                onMouseLeave={() => setHover(null)}
                animationDuration={900}
              >
                {(total ? parts : [{ color: '#efe5d8' }]).map((p, i) => (
                  <Cell key={i} fill={p.color} opacity={hover === null || hover === i ? 1 : 0.35} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[24px] font-bold leading-none text-heading">
              <CountUp value={focus ? focus.value : total} format={(n) => n.toLocaleString('en-IN')} />
            </span>
            <span className="mt-1 max-w-[90px] text-center text-[10.5px] leading-tight text-muted">{focus ? focus.label : 'in all'}</span>
          </div>
        </div>
        <ul className="flex min-w-0 flex-1 flex-col gap-2.5">
          {parts.map((p, i) => (
            <li key={p.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="flex items-center gap-2 text-[12.5px]">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
              <span className="min-w-0 flex-1 truncate text-body">{p.label}</span>
              <span className="font-bold text-heading">{p.value.toLocaleString('en-IN')}</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartCard>
  )
}
