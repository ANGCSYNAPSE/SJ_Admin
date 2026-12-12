import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, CircleCheck, type LucideIcon } from 'lucide-react'
import { formatCount, formatDateTime, formatRelativeTime } from '../../lib/format'
import type { ActivityItem, ActivityKind } from '../../types/api'
import { actionLabel, type Platform } from './PlatformOverview'

/** One number on the dashboard that opens its own page. */
export type Metric = { label: string; value: number | null | undefined; to: string; icon: LucideIcon; money?: boolean; group?: string }

const known = (m: Metric) => m.value !== null && m.value !== undefined
const valueOf = (m: Metric) => (m.money ? `₹${(m.value ?? 0).toLocaleString('en-IN')}` : formatCount(m.value ?? 0))

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="sj-rise flex min-w-0 flex-col gap-4 rounded-[20px] border border-card-border-alt bg-white/90 p-5 shadow-[0_1px_1px_rgba(0,0,0,0.04),0_10px_30px_rgba(107,31,31,0.06)] backdrop-blur-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] font-bold text-heading">{title}</p>
        {action}
      </div>
      {children}
    </section>
  )
}

function MoreButton({ open, rest, onClick }: { open: boolean; rest: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="self-center rounded-full border border-card-border-alt px-4 py-1.5 text-[12px] font-semibold text-body transition-colors hover:border-orange hover:text-orange">
      {open ? 'Show less' : `Show all (${rest} more)`}
    </button>
  )
}

/**
 * Everything waiting for the team, biggest first. Only what has something in it shows; "Show all" adds the ones that are
 * clear, so the team can see nothing was missed.
 */
export function AttentionList({ items }: { items: Metric[] }) {
  const [all, setAll] = useState(false)
  const list = items.filter(known)
  // counts of jobs first, biggest first; a sum of money goes after them
  const open = list
    .filter((m) => (m.value ?? 0) > 0)
    .sort((a, b) => Number(Boolean(a.money)) - Number(Boolean(b.money)) || (b.value ?? 0) - (a.value ?? 0))
  const jobs = open.filter((m) => !m.money).reduce((n, m) => n + (m.value ?? 0), 0)
  const clear = list.filter((m) => (m.value ?? 0) === 0)
  const shown = all ? [...open, ...clear] : open
  return (
    <Card
      title="Needs attention"
      action={jobs > 0 ? <span className="rounded-full bg-orange/10 px-2.5 py-0.5 text-[12px] font-semibold text-orange">{formatCount(jobs)} to do</span> : undefined}
    >
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <CircleCheck size={32} className="text-success" />
          <p className="text-sm font-semibold text-heading">All caught up</p>
          <p className="text-[12px] text-muted">Nothing is waiting for the team right now.</p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-card-border-alt">
          {shown.map((m) => {
            const urgent = (m.value ?? 0) > 0
            return (
              <li key={m.label}>
                <Link to={m.to} className="group flex items-center gap-3 py-2.5">
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${urgent ? 'bg-orange/10 text-orange' : 'bg-[#f1f5f1] text-success'}`}>
                    <m.icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1 text-[13px] text-heading">{m.label}</span>
                  <span className={`text-[15px] font-bold ${urgent ? 'text-heading' : 'text-muted'}`}>{valueOf(m)}</span>
                  <ChevronRight size={16} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-orange" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {clear.length > 0 && <MoreButton open={all} rest={clear.length} onClick={() => setAll((v) => !v)} />}
    </Card>
  )
}

const FIRST = 8

/**
 * Every other count on the platform, sorted into groups the admin can pick from (All, People, Events…). The first few
 * show; "Show all" opens the rest.
 */
export function PlatformTable({ metrics, groups }: { metrics: Metric[]; groups: string[] }) {
  const [group, setGroup] = useState('All')
  const [all, setAll] = useState(false)
  const list = metrics.filter(known).filter((m) => group === 'All' || m.group === group)
  const shown = all ? list : list.slice(0, FIRST)
  return (
    <Card title="Platform at a glance">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Which numbers">
        {['All', ...groups].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              setGroup(g)
              setAll(false)
            }}
            aria-pressed={group === g}
            className={`rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors ${group === g ? 'bg-orange/10 text-orange' : 'text-body hover:bg-[#f6f1ea]'}`}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="grid gap-x-6 sm:grid-cols-2">
        {shown.map((m) => (
          <Link key={m.label} to={m.to} className="group flex items-center gap-3 border-b border-card-border-alt py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-icon-tint text-orange">
              <m.icon size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium text-heading">{m.label}</span>
              {group === 'All' && m.group && <span className="block text-[11px] text-muted">{m.group}</span>}
            </span>
            <span className="text-[16px] font-bold text-heading">{valueOf(m)}</span>
            <ChevronRight size={15} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-orange" />
          </Link>
        ))}
      </div>
      {list.length === 0 && <p className="py-4 text-center text-sm text-muted">Nothing here yet.</p>}
      {list.length > FIRST && <MoreButton open={all} rest={list.length - FIRST} onClick={() => setAll((v) => !v)} />}
    </Card>
  )
}

const dotColor: Record<ActivityKind, string> = {
  temple_listed: 'bg-orange',
  donation_received: 'bg-success',
  blog_submitted: 'bg-blue-500',
  artist_approval_requested: 'bg-orange',
}

const FIRST_ACTIVITY = 6

/** What happened lately: on the website (new listings, seva, posts) or by the team (approvals, changes). */
export function ActivityCard({ site, team }: { site: ActivityItem[]; team: Platform['recent'] }) {
  const [tab, setTab] = useState<'site' | 'team'>('site')
  const [all, setAll] = useState(false)
  const rows =
    tab === 'site'
      ? site.map((a) => ({ text: a.message, sub: null as string | null, at: formatRelativeTime(a.createdAt), dot: dotColor[a.kind] }))
      : team.map((r) => ({ text: actionLabel(r.action), sub: r.actor, at: formatDateTime(r.at), dot: 'bg-maroon' }))
  const shown = all ? rows : rows.slice(0, FIRST_ACTIVITY)
  return (
    <Card
      title="Latest activity"
      action={
        <div className="flex rounded-full bg-[#f6f1ea] p-1" role="group" aria-label="Whose activity">
          {(
            [
              ['site', 'Website'],
              ['team', 'Team'],
            ] as const
          ).map(([key, text]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key)
                setAll(false)
              }}
              aria-pressed={tab === key}
              className={`rounded-full px-3.5 py-1 text-[12px] font-semibold ${tab === key ? 'bg-white text-heading shadow-sm' : 'text-muted hover:text-heading'}`}
            >
              {text}
            </button>
          ))}
        </div>
      }
    >
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">Nothing yet.</p>
      ) : (
        <ul className="flex flex-col">
          {shown.map((r, i) => (
            <li key={i} className="flex items-start gap-3 border-b border-card-border-alt py-2.5 last:border-0">
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${r.dot}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] text-heading">{r.text}</span>
                {r.sub && <span className="block text-[11px] text-muted">{r.sub}</span>}
              </span>
              <span className="shrink-0 text-[11px] text-muted">{r.at}</span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > FIRST_ACTIVITY && <MoreButton open={all} rest={rows.length - FIRST_ACTIVITY} onClick={() => setAll((v) => !v)} />}
    </Card>
  )
}
