import { eventStatusLabel, eventStatusStyles, type EventStatus } from '../../lib/eventStatus'

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-semibold ${eventStatusStyles[status]}`}>
      {eventStatusLabel[status]}
    </span>
  )
}
