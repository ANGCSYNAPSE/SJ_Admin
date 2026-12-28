import { CalendarDays } from 'lucide-react'
import { Combobox } from '../ui/Combobox'

/**
 * The times a dashboard chart can show: today (with the two weeks before it drawn for context), the last 7 days, this
 * month, the last 3 months, or any range picked by hand. Daily is the default.
 */
export type Period = 'day' | '7' | 'month' | '90' | 'custom'
export const PERIODS: [Period, string][] = [
  ['day', 'Daily'],
  ['7', 'Last 7 days'],
  ['month', 'This month'],
  ['90', 'Last 3 months'],
  ['custom', 'Custom'],
]
export interface Custom {
  from: string
  to: string
}

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n: number) => String(n).padStart(2, '0')
/** A day as YYYY-MM-DD, in this computer's time. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const parse = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** The last 30 days, as the custom range starts. */
export function defaultCustom(): Custom {
  const today = startOf(new Date())
  return { from: dayKey(plusDays(today, -29)), to: dayKey(today) }
}

/** One point of a chart: a day or a month, with its short and full name and the days it covers. */
export interface Slot {
  label: string
  full: string
  days: string[]
}

function daySlots(from: Date, to: Date): Slot[] {
  const out: Slot[] = []
  for (let d = startOf(from); d <= to; d = plusDays(d, 1)) out.push({ label: `${d.getDate()} ${MONTH[d.getMonth()]}`, full: `${d.getDate()} ${MONTH[d.getMonth()]} ${d.getFullYear()}`, days: [dayKey(d)] })
  return out
}
function monthSlots(from: Date, to: Date): Slot[] {
  const out: Slot[] = []
  for (let m = new Date(from.getFullYear(), from.getMonth(), 1); m <= to; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const days: string[] = []
    for (let d = new Date(Math.max(m.getTime(), startOf(from).getTime())); d.getMonth() === m.getMonth() && d <= to; d = plusDays(d, 1)) days.push(dayKey(d))
    out.push({ label: MONTH[m.getMonth()], full: `${MONTH[m.getMonth()]} ${m.getFullYear()}`, days })
  }
  return out
}
/** Day by day, or month by month for a range longer than three months. */
const slotsFor = (from: Date, to: Date) => ((to.getTime() - from.getTime()) / 86400000 > 92 ? monthSlots(from, to) : daySlots(from, to))

/**
 * What a chart shows for a time: the points drawn (`slots`), the points the headline adds up (`head`: just today for
 * Daily, else all of them), the time before it to compare with (`before`), and how to name both.
 */
export function rangeOf(period: Period, custom: Custom): { slots: Slot[]; head: Slot[]; before: Slot[]; title: string; versus: string } {
  const today = startOf(new Date())
  if (period === 'day') {
    const slots = daySlots(plusDays(today, -13), today)
    return { slots, head: slots.slice(-1), before: slots.slice(-2, -1), title: 'Today', versus: 'yesterday' }
  }
  if (period === '7' || period === '90') {
    const n = Number(period)
    const slots = daySlots(plusDays(today, -(n - 1)), today)
    return { slots, head: slots, before: daySlots(plusDays(today, -(2 * n - 1)), plusDays(today, -n)), title: `In the last ${n === 7 ? '7 days' : '3 months'}`, versus: `the ${n} days before` }
  }
  if (period === 'month') {
    const first = new Date(today.getFullYear(), today.getMonth(), 1)
    const slots = daySlots(first, today)
    const prevFirst = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const prevLast = new Date(today.getFullYear(), today.getMonth(), 0)
    const before = daySlots(prevFirst, new Date(Math.min(plusDays(prevFirst, today.getDate() - 1).getTime(), prevLast.getTime())))
    return { slots, head: slots, before, title: 'This month', versus: 'the same days last month' }
  }
  let from = parse(custom.from)
  let to = parse(custom.to)
  if (from > to) [from, to] = [to, from]
  if (to > today) to = today
  const length = Math.round((to.getTime() - from.getTime()) / 86400000) + 1
  const slots = slotsFor(from, to)
  return { slots, head: slots, before: slotsFor(plusDays(from, -length), plusDays(from, -1)), title: `${slots[0]?.full ?? ''} to ${dayKey(to) === dayKey(today) ? 'today' : (daySlots(to, to)[0]?.full ?? '')}`, versus: `the ${length} days before` }
}

/** The time picker of a chart: the list of times, and two dates when Custom is chosen. */
export function RangePicker({ period, custom, onPeriod, onCustom }: { period: Period; custom: Custom; onPeriod: (p: Period) => void; onCustom: (c: Custom) => void }) {
  const today = dayKey(new Date())
  const date = 'h-8 rounded-lg border border-card-border-alt bg-white px-2 text-[12px] text-heading focus:border-orange focus:outline-none'
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {period === 'custom' && (
        <span className="flex items-center gap-1.5 text-[12px] text-muted">
          <input type="date" aria-label="From" value={custom.from} max={custom.to || today} onChange={(e) => e.target.value && onCustom({ ...custom, from: e.target.value })} className={date} />
          to
          <input type="date" aria-label="To" value={custom.to} min={custom.from} max={today} onChange={(e) => e.target.value && onCustom({ ...custom, to: e.target.value })} className={date} />
        </span>
      )}
      <Combobox
        aria-label="How far back"
        value={period}
        onChange={(v) => onPeriod(v as Period)}
        options={PERIODS.map(([value, label]) => ({ value, label }))}
        searchable={false}
        size="sm"
        icon={<CalendarDays size={14} />}
        className="w-[150px]"
      />
    </div>
  )
}
