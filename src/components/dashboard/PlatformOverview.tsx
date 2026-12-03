import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, CalendarClock, CalendarDays, CalendarX, ClipboardCheck, Globe2, HandHeart, IndianRupee, Landmark, Mic2, Network, Repeat, Star, UserCheck, Users } from 'lucide-react'
import { api } from '../../api/client'
import type { ApiEnvelope } from '../../types/api'
import { formatCount, formatDateTime } from '../../lib/format'

interface Platform {
  users: number | null
  activeMemberships: number | null
  volunteers: number | null
  artists: number | null
  teams: { management: number | null; national: number | null; international: number | null }
  events: { live: number; upcoming: number; ended: number; registrationsWaiting: number } | null
  waiting: {
    teamApprovals: number | null
    teamPayments: number | null
    teamPaymentsDue: number | null
    changesOpen: number | null
    changesAwaitingPayment: number | null
    sevaToVerify: number | null
    certificatesToApprove: number | null
  }
  referralPoints: number | null
  sevaVerified: number | null
  certificatesIssued: number | null
  recent: { action: string; entity: string | null; at: string; actor: string | null }[]
}

type Tile = { label: string; value: number | null | undefined; to: string; icon: typeof Users; money?: boolean; alert?: boolean }

/** "event_registration.update" → "Event registration update" */
const actionLabel = (action: string) => {
  const words = action.replace(/[._]/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const shown = (tiles: Tile[]) => tiles.filter((t) => t.value !== null && t.value !== undefined)

function Row({ title, tiles }: { title: string; tiles: Tile[] }) {
  if (shown(tiles).length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{title}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7">
        {shown(tiles).map((t) => {
          const urgent = t.alert && (t.value ?? 0) > 0
          return (
            <Link
              key={t.label}
              to={t.to}
              className={`flex flex-col gap-1 rounded-xl border bg-white p-3.5 transition-shadow hover:shadow-md ${urgent ? 'border-orange/60' : 'border-card-border-alt'}`}
            >
              <t.icon size={16} className={urgent ? 'text-orange' : 'text-muted'} />
              <span className="text-xl font-bold text-heading">{t.money ? `₹${(t.value ?? 0).toLocaleString('en-IN')}` : formatCount(t.value ?? 0)}</span>
              <span className="text-[11.5px] leading-snug text-body">{t.label}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The platform at a glance, as the brief asks: members and teams, events, everything waiting for the team (approvals,
 * payments, seva, certificates), points, and what the team did last. Each number opens the page where it is handled.
 */
export function PlatformOverview() {
  const [data, setData] = useState<Platform | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get<ApiEnvelope<Platform>>('/admin/dashboard/platform')
      .then((res) => !cancelled && setData(res.data.data))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [])

  if (failed || !data) return null

  const people: Tile[] = [
    { label: 'Total users', value: data.users, to: '/users', icon: Users },
    { label: 'Active memberships', value: data.activeMemberships, to: '/payments', icon: UserCheck },
    { label: 'Volunteers', value: data.volunteers, to: '/volunteers', icon: HandHeart },
    { label: 'Artists', value: data.artists, to: '/artists', icon: Mic2 },
    { label: 'Management Team', value: data.teams.management, to: '/teams', icon: Landmark },
    { label: 'National Team', value: data.teams.national, to: '/teams', icon: Network },
    { label: 'International Team', value: data.teams.international, to: '/teams', icon: Globe2 },
  ]
  const events: Tile[] = [
    { label: 'Events on now', value: data.events?.live, to: '/events', icon: CalendarClock },
    { label: 'Upcoming events', value: data.events?.upcoming, to: '/events', icon: CalendarDays },
    { label: 'Past events', value: data.events?.ended, to: '/events', icon: CalendarX },
  ]
  const waiting: Tile[] = [
    { label: 'Event registrations to approve', value: data.events?.registrationsWaiting, to: '/events', icon: ClipboardCheck, alert: true },
    { label: 'Team applications to approve', value: data.waiting.teamApprovals, to: '/teams#applications', icon: ClipboardCheck, alert: true },
    { label: 'Team applications awaiting payment', value: data.waiting.teamPayments, to: '/teams#applications', icon: IndianRupee, alert: true },
    { label: 'Payment due on applications', value: data.waiting.teamPaymentsDue, to: '/teams#applications', icon: IndianRupee, money: true, alert: true },
    { label: 'Designation changes open', value: data.waiting.changesOpen, to: '/teams#changes', icon: Repeat, alert: true },
    { label: 'Seva to verify', value: data.waiting.sevaToVerify, to: '/seva-activities#verify', icon: HandHeart, alert: true },
    { label: 'Certificates to approve', value: data.waiting.certificatesToApprove, to: '/certificates#pending', icon: Award, alert: true },
  ]
  const rewards: Tile[] = [
    { label: 'Referral & seva points given', value: data.referralPoints, to: '/referrals', icon: Star },
    { label: 'Seva verified', value: data.sevaVerified, to: '/seva-activities#all', icon: HandHeart },
    { label: 'Certificates issued', value: data.certificatesIssued, to: '/certificates', icon: Award },
  ]
  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-card-border-alt bg-[#fffdf8] p-5">
      <p className="font-display text-lg font-bold text-maroon">Platform</p>
      <Row title="Members and teams" tiles={people} />
      <Row title="Events" tiles={events} />
      <Row title="Waiting for the team" tiles={waiting} />
      <Row title="Rewards and recognition" tiles={rewards} />
      {data.recent.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">What the team did last</p>
          <ul className="flex flex-col divide-y divide-card-border-alt rounded-xl border border-card-border-alt bg-white">
            {data.recent.map((r, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[12.5px]">
                <span className="text-heading">
                  {actionLabel(r.action)}
                  {r.actor ? <span className="text-muted"> · {r.actor}</span> : null}
                </span>
                <span className="text-[11px] text-muted">{formatDateTime(r.at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
