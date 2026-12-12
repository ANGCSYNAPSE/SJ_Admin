import { useEffect, useState } from 'react'
import {
  Award,
  Building,
  CalendarClock,
  CalendarDays,
  CalendarX,
  ClipboardCheck,
  FileText,
  Globe2,
  HandHeart,
  Hotel,
  ImageIcon,
  Mail,
  ShieldCheck,
  TrendingUp,
  IndianRupee,
  Landmark,
  Megaphone,
  Mic2,
  MonitorPlay,
  Network,
  Repeat,
  SquarePen,
  Star,
  UserCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchDashboard } from '../../api/dashboard'
import { fetchSiteSettings } from '../../api/settings'
import { apiErrorMessage } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { KpiCard } from '../../components/dashboard/KpiCard'
import { DonationTrendChart } from '../../components/dashboard/DonationTrendChart'
import { ActivityCard, AttentionList, PlatformTable, type Metric } from '../../components/dashboard/DashboardPanels'
import { fetchPlatform, type Platform } from '../../components/dashboard/PlatformOverview'
import { formatCount } from '../../lib/format'
import type { DashboardPayload } from '../../types/api'
import { Loader } from '../../components/ui/Loader'
import { usePendingCounts } from '../../components/layout/usePendingCounts'

const GROUPS = ['People', 'Events', 'Directory', 'Content', 'Rewards']

/**
 * The admin's first page, kept calm: four headline numbers, seva over time next to what is waiting for the team, and then
 * every other count in one list with filters, beside the latest activity. Each number opens the page where it is handled.
 */
export function Dashboard() {
  const { user } = useAuth()
  const [data, setData] = useState<DashboardPayload | null>(null)
  const [platform, setPlatform] = useState<Platform | null>(null)
  // what is waiting in each queue, as the menu's badges show it (verification, upgrades, places to approve ...)
  const pending = usePendingCounts()
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchDashboard()
      .then((payload) => !cancelled && setData(payload))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Failed to load dashboard data.')))
      .finally(() => !cancelled && setIsLoading(false))
    // the platform numbers come separately; without them the page still works
    fetchPlatform()
      .then((p) => !cancelled && setPlatform(p))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  if (isLoading) return <Loader label="Loading dashboard…" />
  if (error || !data) return <p className="text-sm text-red-600">{error ?? 'Failed to load dashboard data.'}</p>

  const { stats, donationTrends, activity } = data
  const waiting: Metric[] = [
    { label: 'Registrations to verify', value: stats.registrations.pending, to: '/registrations', icon: FileText },
    { label: 'Artists waiting for approval', value: stats.artists.pendingApproval, to: '/artists', icon: Mic2 },
    { label: 'Event registrations to approve', value: platform?.events?.registrationsWaiting, to: '/events', icon: ClipboardCheck },
    { label: 'Team applications to approve', value: platform?.waiting.teamApprovals, to: '/teams#applications', icon: ClipboardCheck },
    { label: 'Team applications awaiting payment', value: platform?.waiting.teamPayments, to: '/teams#applications', icon: IndianRupee },
    { label: 'Payment due on applications', value: platform?.waiting.teamPaymentsDue, to: '/teams#applications', icon: IndianRupee, money: true },
    { label: 'Designation changes open', value: platform?.waiting.changesOpen, to: '/teams#changes', icon: Repeat },
    { label: 'Seva to verify', value: platform?.waiting.sevaToVerify, to: '/seva-activities#verify', icon: HandHeart },
    { label: 'Certificates to approve', value: platform?.waiting.certificatesToApprove, to: '/certificates#pending', icon: Award },
    // the same queues the menu's badges count
    { label: 'Accounts to verify', value: pending?.verification, to: '/verification', icon: ShieldCheck },
    { label: 'Membership upgrade requests', value: pending?.upgrades, to: '/upgrades', icon: TrendingUp },
    { label: 'Volunteers to approve', value: pending?.volunteers, to: '/volunteers', icon: UserCheck },
    { label: 'Temples to approve', value: pending?.temples, to: '/temples', icon: Landmark },
    { label: 'Dharamshalas to approve', value: pending?.dharamshalas, to: '/dharamshalas', icon: Hotel },
    { label: 'Organisations to approve', value: pending?.organisations, to: '/organisations', icon: Building },
    { label: 'Gallery photos to review', value: pending?.gallery, to: '/gallery', icon: ImageIcon },
    { label: 'Contact enquiries to answer', value: pending?.contactInquiries, to: '/contact-inquiries', icon: Mail },
  ]
  // the money line is a sum, not a count of jobs
  const toDo = waiting.filter((m) => !m.money).reduce((n, m) => n + (m.value ?? 0), 0)

  const metrics: Metric[] = [
    { label: 'Active memberships', value: platform?.activeMemberships, to: '/payments', icon: UserCheck, group: 'People' },
    { label: 'Volunteers', value: platform?.volunteers ?? stats.volunteers.total, to: '/volunteers', icon: HandHeart, group: 'People' },
    { label: 'Artists', value: platform?.artists ?? stats.artists.total, to: '/artists', icon: Mic2, group: 'People' },
    { label: 'Management Team', value: platform?.teams.management, to: '/teams', icon: Landmark, group: 'People' },
    { label: 'National Team', value: platform?.teams.national, to: '/teams', icon: Network, group: 'People' },
    { label: 'International Team', value: platform?.teams.international, to: '/teams', icon: Globe2, group: 'People' },
    { label: 'Events on now', value: platform?.events?.live, to: '/events', icon: CalendarClock, group: 'Events' },
    { label: 'Upcoming events', value: platform?.events?.upcoming, to: '/events', icon: CalendarDays, group: 'Events' },
    { label: 'Past events', value: platform?.events?.ended, to: '/events', icon: CalendarX, group: 'Events' },
    { label: 'Temples', value: stats.temples.total, to: '/temples', icon: Building, group: 'Directory' },
    { label: 'Dharamshalas', value: stats.dharamshalas.total, to: '/dharamshalas', icon: Hotel, group: 'Directory' },
    { label: 'Organisations', value: stats.organisations.total, to: '/organisations', icon: Landmark, group: 'Directory' },
    { label: 'Blog posts published', value: stats.blogPosts.published, to: '/blog-posts', icon: SquarePen, group: 'Content' },
    { label: 'Ads running', value: stats.ads.active, to: '/advertisement', icon: Megaphone, group: 'Content' },
    { label: 'Referral & seva points given', value: platform?.referralPoints, to: '/referrals', icon: Star, group: 'Rewards' },
    { label: 'Seva verified', value: platform?.sevaVerified, to: '/seva-activities#all', icon: HandHeart, group: 'Rewards' },
    { label: 'Certificates issued', value: platform?.certificatesIssued, to: '/certificates', icon: Award, group: 'Rewards' },
  ]
  const live = platform?.events?.live ?? 0
  const upcoming = platform?.events?.upcoming ?? stats.events.activeOrUpcoming

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-display text-[28px] font-bold text-maroon">Jai Shree Shyam, {user?.fullName?.split(' ')[0] ?? 'Admin'}</p>
          <p className="text-[13px] text-body">
            {toDo > 0 ? `${formatCount(toDo)} things are waiting for the team today.` : 'Everything is up to date.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <LiveAartiButton />
          <Link to="/blog-posts/new" className="rounded-full border border-header-border bg-white px-4 py-2.5 text-xs font-semibold text-heading transition-colors hover:bg-search-bg">
            Add Blog Post
          </Link>
          <Link to="/events/new" className="rounded-full bg-orange px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(244,119,0,0.3)] transition-opacity hover:opacity-90">
            + Create Event
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Registered users"
          value={formatCount(platform?.users ?? stats.users.total)}
          icon={Users}
          tone="bg-[#fde9c8] text-orange"
          to="/users"
          note={platform?.activeMemberships != null ? `${formatCount(platform.activeMemberships)} with an active membership` : undefined}
        />
        <KpiCard
          label="Events"
          value={formatCount(upcoming + live)}
          icon={CalendarDays}
          tone="bg-[#f3e8ff] text-[#7e22ce]"
          to="/events"
          chip={live > 0 ? { text: `${live} live now`, alert: true } : undefined}
          note="On now and coming up"
        />
        <KpiCard
          label="Needs attention"
          value={formatCount(toDo)}
          icon={ClipboardCheck}
          tone={toDo > 0 ? 'bg-[#fdecec] text-red-600' : 'bg-[#e7f5ec] text-success'}
          to={toDo > 0 ? (waiting.find((m) => !m.money && (m.value ?? 0) > 0)?.to ?? '/') : '/'}
          chip={toDo > 0 ? { text: 'To do', alert: true } : undefined}
          note="Approvals, verifications and payments"
        />
      </div>

      {/* two columns that stack on their own, so a long list on one side never leaves a gap on the other */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <DonationTrendChart data={donationTrends} />
          <PlatformTable metrics={metrics} groups={GROUPS} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <AttentionList items={waiting} />
          <ActivityCard site={activity} team={platform?.recent ?? []} />
        </div>
      </div>
    </div>
  )
}

/** Opens the temple's live aarti on YouTube (the address is set in Settings → Live darshan). */
function LiveAartiButton() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    fetchSiteSettings()
      .then((s) => !cancelled && setUrl(s.darshan.liveUrl || null))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])
  const className = 'flex items-center gap-1.5 rounded-lg border border-header-border bg-white px-4 py-2.5 text-xs font-semibold text-heading transition-colors hover:bg-search-bg'
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className={className} title="Opens the temple's live aarti on YouTube">
      <MonitorPlay size={14} className="text-orange" />
      Watch Live Aarti
    </a>
  ) : (
    <Link to="/settings#darshan" className={className} title="Set the live darshan address in Settings">
      <MonitorPlay size={14} className="text-orange" />
      Set up Live Aarti
    </Link>
  )
}
