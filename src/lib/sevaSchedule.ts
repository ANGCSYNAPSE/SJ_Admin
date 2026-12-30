import type { Seva } from '../api/sevas'

/** The time ranges devotees choose from on the website (the team may set any range). */
export const SEVA_SLOTS = ['06:00-09:00', '09:00-12:00', '12:00-15:00', '15:00-18:00', '18:00-21:00']

const hour = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}

/** "12:00-15:00" → "12 pm – 3 pm". */
export const rangeWords = (range: string | null | undefined) => (!range || range === 'any' ? 'Any time' : `${hour(range.slice(0, 5))} – ${hour(range.slice(6))}`)

const day = (value: string | null | undefined) => (value ? value.slice(0, 10) : null)

/** When a seva is done: the team's day and time once it is scheduled, else what the devotee asked for. */
export function whenOf(s: Seva): { date: string | null; dates: string[]; time: string | null; scheduled: boolean } {
  if (s.scheduleStatus === 'scheduled') {
    const dates = (s.scheduledDates?.length ? s.scheduledDates : s.scheduledDate ? [s.scheduledDate] : []).map((value) => day(value)!)
    return { date: dates[0] ?? null, dates, time: s.scheduledTime ?? null, scheduled: true }
  }
  const dates = (s.preferredDates?.length ? s.preferredDates : s.preferredDate ? [s.preferredDate] : []).map((value) => day(value)!)
  return { date: dates[0] ?? null, dates, time: s.preferredTime ?? (dates.length ? 'any' : null), scheduled: false }
}

/** A seva received with a day asked for, that the team has not scheduled yet. */
export const waitingToSchedule = (s: Seva) => s.status === 'paid' && Boolean(s.preferredDate || s.preferredDates?.length) && s.scheduleStatus !== 'scheduled'

export const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })


export const indiaDay = (iso: string) => new Date(new Date(iso).getTime() + 330 * 60000).toISOString().slice(0, 10)
export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
export const countDays = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 86400000 + 1
