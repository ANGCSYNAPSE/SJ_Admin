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
export function whenOf(s: Seva): { date: string | null; time: string | null; scheduled: boolean } {
  if (s.scheduleStatus === 'scheduled') return { date: day(s.scheduledDate), time: s.scheduledTime ?? null, scheduled: true }
  return { date: day(s.preferredDate), time: s.preferredTime ?? (s.preferredDate ? 'any' : null), scheduled: false }
}

/** A seva received with a day asked for, that the team has not scheduled yet. */
export const waitingToSchedule = (s: Seva) => s.status === 'paid' && Boolean(s.preferredDate) && s.scheduleStatus !== 'scheduled'

export const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
