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
  UserPlus,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchDashboard } from '../../api/dashboard'
import { fetchSiteSettings } from '../../api/settings'
import { apiErrorMessage } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { KpiCard } from '../../components/dashboard/KpiCard'
import { MoneyChart, SignupsChart, TeamsRing } from '../../components/dashboard/DashboardCharts'
import { useMoneyDays } from '../../components/dashboard/useMoneyDays'
import { TempleArt } from '../../components/ui/TempleArt'
import { ActivityCard, AttentionList, PlatformTable, type Metric } from '../../components/dashboard/DashboardPanels'
import { fetchPlatform, type Platform } from '../../components/dashboard/PlatformOverview'
import { formatCount } from '../../lib/format'
import type { DashboardPayload } from '../../types/api'
import { Loader } from '../../components/ui/Loader'
import { usePendingCounts } from '../../components/layout/usePendingCounts'

const GROUPS = ['People', 'Events', 'Directory', 'Content', 'Rewards']

/**
 * The admin's first page: a welcome on the temple artwork, four headline numbers, the money received, sign-ups and team
 * members as charts, what is waiting for the team, every other count in one list with filters, and the latest activity.
 * Each number opens the page where it is handled.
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

  const moneyDays = useMoneyDays(!!data, data?.moneyDays)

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
  const signups = donationTrends.some((d) => d.signups !== undefined) ? donationTrends.slice(-6).map((d) => d.signups ?? 0) : undefined
  // new accounts today and on each of the last 7 days (this computer's days; the server counts India time)
  const signupDays = data.signupDays ? new Map(data.signupDays.map((d) => [d.date, d.count])) : null
  const dayKey = (back: number) => {
    const d = new Date()
    d.setDate(d.getDate() - back)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const joinedToday = signupDays?.get(dayKey(0)) ?? 0
  const joinedYesterday = signupDays?.get(dayKey(1)) ?? 0
  const week = signupDays ? Array.from({ length: 7 }, (_, i) => signupDays.get(dayKey(6 - i)) ?? 0) : undefined
  const firstOpen = waiting.find((m) => !m.money && (m.value ?? 0) > 0)
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="flex flex-col gap-6">
      {/* the welcome, on the temple artwork of the website's mandir banners */}
      <section className="sj-rise relative isolate overflow-hidden rounded-[24px] bg-[radial-gradient(120%_140%_at_75%_10%,#a8501f_0%,#6b1f1f_45%,#3d1010_100%)] px-7 py-7 text-white shadow-[0_18px_44px_rgba(61,16,16,0.28)]">
        <TempleArt variant="hero" className="absolute inset-0 -z-10" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-orange via-[#f4c77d] to-orange" />
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-[620px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f4c77d]">॥ जय श्री श्याम ॥ · {today}</p>
            <p className="mt-2 font-display text-[34px] font-bold leading-tight">Jai Shree Shyam, {user?.fullName?.split(' ')[0] ?? 'Admin'}</p>
            <p className="mt-1 text-[13.5px] text-white/80">
              {toDo > 0 ? (
                <>
                  <b className="text-white">{formatCount(toDo)}</b> {toDo === 1 ? 'thing is' : 'things are'} waiting for the team today.{' '}
                  {firstOpen && (
                    <Link to={firstOpen.to} className="font-semibold text-[#f4c77d] underline-offset-4 hover:underline">
                      Start with {firstOpen.label.toLowerCase()} →
                    </Link>
                  )}
                </>
              ) : (
                'Everything is up to date. Have a blessed day.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <LiveAartiButton />
            <Link to="/blog-posts/new" className="rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/20">
              Add Blog Post
            </Link>
            <Link to="/events/new" className="rounded-full bg-orange px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_18px_rgba(244,119,0,0.4)] transition-transform hover:-translate-y-0.5">
              + Create Event
            </Link>
          </div>
        </div>
      </section>

      <div className={`grid gap-4 sm:grid-cols-2 ${signupDays ? 'lg:grid-cols-3 2xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
        {signupDays && (
          <KpiCard
            label="Daily registrations"
            value={joinedToday}
            icon={UserPlus}
            color="#2f9e6a"
            to="/users"
            trend={week}
            chip={{ text: 'Today' }}
            note={`${formatCount(joinedYesterday)} yesterday · ${formatCount((week ?? []).reduce((n, v) => n + v, 0))} in the last 7 days`}
          />
        )}
        <KpiCard
          label="Registered users"
          value={platform?.users ?? stats.users.total}
          icon={Users}
          color="#f47700"
          to="/users"
          trend={signups}
          note={platform?.activeMemberships != null ? `${formatCount(platform.activeMemberships)} with an active membership` : undefined}
        />
        <KpiCard
          label="Events on now and coming up"
          value={upcoming + live}
          icon={CalendarDays}
          color="#7e3fbf"
          to="/events"
          delay={60}
          chip={live > 0 ? { text: `${live} live now`, alert: true } : undefined}
          note={platform?.events ? `${formatCount(platform.events.ended)} already held` : undefined}
        />
        <KpiCard
          label="Needs attention"
          value={toDo}
          icon={ClipboardCheck}
          color={toDo > 0 ? '#d63b3b' : '#2f9e6a'}
          to={firstOpen?.to ?? '/'}
          delay={120}
          chip={toDo > 0 ? { text: 'To do', alert: true } : { text: 'All clear' }}
          note="Approvals, verifications and payments"
        />
        <KpiCard
          label="Points given"
          value={Math.round(platform?.referralPoints ?? 0)}
          icon={Star}
          color="#c9971a"
          to="/referrals"
          delay={180}
          note={platform?.certificatesIssued != null ? `${formatCount(platform.certificatesIssued)} certificates issued` : 'Refer & earn and seva'}
        />
      </div>

      {/* two columns that stack on their own, so a long list on one side never leaves a gap on the other */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {moneyDays ? <MoneyChart days={moneyDays} partial={!data.moneyDays} /> : <div className="h-[400px] animate-pulse rounded-[20px] bg-white/60" />}
          <PlatformTable metrics={metrics} groups={GROUPS} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <AttentionList items={waiting} />
          <TeamsRing teams={platform?.teams ?? null} />
          <ActivityCard site={activity} team={platform?.recent ?? []} />
          <SignupsChart data={donationTrends} days={data.signupDays} />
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
  const className = 'flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-heading shadow-sm transition-transform hover:-translate-y-0.5'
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
