/** The two roles an account can have (the backend's roles table). */
export type UserRole = 'devotee' | 'admin'

export interface AdminUser {
  id: string
  fullName: string
  email: string
  mobile: string
  role: UserRole
  /** An admin has checked this account. */
  isVerified: boolean
  emailVerified?: boolean
  mobileVerified?: boolean
  isBlocked?: boolean
  location?: string | null
  avatarUrl?: string | null
  lastLoginAt?: string | null
  createdAt: string
  /** As on their card: "SJ-2026-00042" (SJ-0001 for the main account). Missing from an older server. */
  membershipId?: string | null
  /** The registration fee is paid: a Devotee in full. Missing from an older server. */
  isDevotee?: boolean
  /** Their posts in the teams, their art, and the like: not roles. */
  tags?: { kind: 'post' | 'art' | 'place' | 'volunteer'; label: string }[]
  /** For the signed-in admin: their admin role and what it allows. No role = a full admin. */
  admin?: AdminAccess
}

export interface AdminAccess {
  superAdmin: boolean
  role: { id: string; key: string; name: string } | null
  permissions: string[]
  /** Signs in with an emailed code after the password. Missing from an older server. */
  twoStep?: boolean
}

/** A code has been emailed: the second step of signing in. */
export interface TwoStep {
  challenge: string
  /** the address, mostly hidden */
  email: string
  minutes: number
  resendAfterSeconds: number
}

export interface ApiEnvelope<T> {
  success: boolean
  message: string
  data: T
  errors?: unknown
}

export interface AuthResult {
  user: AdminUser
  accessToken: string
}

export interface DashboardStats {
  temples: { total: number; newThisWeek: number }
  artists: { total: number; pendingApproval: number }
  dharamshalas: { total: number }
  donations: { totalRupees: number; thisMonthRupees: number; lastMonthRupees: number }
  communities: { total: number; members: number; dailyDiscussions: number }
  events: { activeOrUpcoming: number }
  blogPosts: { published: number }
  users: { total: number }
  registrations: { pending: number }
  organisations: { total: number; newThisMonth: number }
  ads: { active: number; newThisWeek: number }
  volunteers: { total: number; newThisQuarter: number }
}

export interface DonationTrendPoint {
  month: string
  /** Seva received that month (₹). */
  totalRupees: number
  /** Missing from an older server. */
  year?: number
  /** Membership received that month: paid upgrades and designation fees (₹). Missing from an older server. */
  membershipRupees?: number
  /** Registration fees received that month (₹). Missing from an older server. */
  registrationRupees?: number
  /** New accounts that month. Missing from an older server. */
  signups?: number
}

export type ActivityKind =
  | 'temple_listed'
  | 'donation_received'
  | 'blog_submitted'
  | 'artist_approval_requested'

export interface ActivityItem {
  kind: ActivityKind
  message: string
  createdAt: string
}

export interface DashboardPayload {
  stats: DashboardStats
  donationTrends: DonationTrendPoint[]
  activity: ActivityItem[]
  /** Money received day by day (India time) by kind, last 24 months. Missing from an older server. */
  moneyDays?: { date: string; seva: number; membership: number; registration: number }[] | null
  /** New accounts day by day (India time), last 24 months; only days with sign-ups. Missing from an older server. */
  signupDays?: { date: string; count: number }[] | null
}

export interface BlogCategory {
  id: string
  title: string
  slug: string
  createdAt: string
  updatedAt: string
}

export interface BlogPost {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  coverImage: string | null
  categoryId: string | null
  author: string
  tags: string[]
  metaDescription: string | null
  isPublished: boolean
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface EventItem {
  id: string
  title: string
  description: string
  image: string | null
  location: string
  venueAddress: string | null
  startDate: string
  endDate: string | null
  type: string
  registrationLimit: number | null
  organizerName: string | null
  contactNumber: string | null
  slug: string | null
  metaTitle: string | null
  metaDescription: string | null
  focusKeywords: string[]
  isIndexed: boolean
  isPublished: boolean
  createdAt: string
  updatedAt: string
  // Added by the events upgrade (absent until the backend's migration 058 has run)
  status?: EventPublishStatus
  phase?: EventPhase
  publishAt?: string | null
  state?: string | null
  city?: string | null
  area?: string | null
  registrationOpensAt?: string | null
  registrationClosesAt?: string | null
  instructions?: string | null
  eligibility?: string | null
  volunteersNeeded?: number
  artistsNeeded?: number
  allowAttendees?: boolean
  audience?: EventAudience[]
  audienceUsers?: string[]
  audienceTeam?: EventTeamAudience | null
  approvalMode?: 'manual' | 'auto'
  gallery?: string[]
  customFields?: { label: string; value: string }[]
  certificateRule?: CertificateRule
  reviewsEnabled?: boolean
  cancelReason?: string | null
  cancelledAt?: string | null
  announcedAt?: string | null
  /** "role:status" → how many, e.g. { "attendee:approved": 12 } (admin list only) */
  counts?: Record<string, number>
  reviewsWaiting?: number
}

export type EventPublishStatus = 'draft' | 'published' | 'cancelled'
export type EventPhase = 'draft' | 'scheduled' | 'upcoming' | 'live' | 'ended' | 'cancelled'
export type EventAudience = 'all' | 'paid_devotees' | 'volunteers' | 'artists' | 'team'
/** Team members to tell about an event: by team, designation and body (with everything below it). */
export interface EventTeamAudience {
  teams: ('management' | 'national' | 'international' | 'patrons')[]
  designationIds: string[]
  bodyId: string | null
}
export type CertificateRule = 'none' | 'enrolled' | 'participated' | 'attended' | 'completed'
export type EventRole = 'attendee' | 'volunteer' | 'artist'
export type EventRegistrationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type Attendance = 'unknown' | 'present' | 'absent'

/** One person's registration for an event, as the team sees it. */
export interface EventRegistration {
  id: string
  eventId: string
  userId: string
  role: EventRole
  status: EventRegistrationStatus
  attendance: Attendance
  note: string | null
  performanceType: string | null
  adminNote: string | null
  decidedAt: string | null
  cancelledBy: 'user' | 'admin' | null
  cancelledAt: string | null
  history: { at: string; by: string; action: string }[]
  createdAt: string
  fullName: string
  email: string | null
  mobile: string | null
  location: string | null
  avatarUrl: string | null
  devoteeNo: string | null
  volunteerSkills: string[] | null
  volunteerCity: string | null
  volunteerState: string | null
  artistType: string | null
  primarySpecialty: string | null
  experience: string | null
}

export interface EventReview {
  id: string
  eventId: string
  rating: number
  body: string | null
  images: string[]
  status: 'pending' | 'published' | 'hidden'
  createdAt: string
  fullName: string
  email: string | null
  eventTitle?: string
}

export interface Certificate {
  id: string
  number: string
  userId: string
  kind: string
  title: string
  status: 'issued' | 'revoked'
  issuedAt: string
  revokedAt: string | null
  revokeReason: string | null
  fullName: string
  email: string | null
}

export type AdSlot = 'leaderboard' | 'banner' | 'rectangle'
/** image = the picture is the whole ad; split = coloured panel with headline, text and button beside a picture. */
export type AdTemplate = 'image' | 'split'
export type AdTheme = 'maroon' | 'navy' | 'charcoal' | 'forest' | 'royal' | 'teal' | 'custom'

/** How the ad slots on the site rotate (one set of rules for the whole site). */
export interface AdRotation {
  seconds: number
  /** tiles = current ad in the middle with the next and previous behind it at the sides; fade = one ad at a time. */
  transition: 'tiles' | 'fade'
  pauseOnHover: boolean
  /** Top up a page with few ads of its own with ads from other pages. Missing from an older backend (means yes). */
  fill?: boolean
}

export interface AdItem {
  id: string
  title: string | null
  advertiser: string | null
  adType: string | null
  placement: AdSlot
  page: string | null
  imageUrl: string | null
  linkUrl: string | null
  ctaLabel: string | null
  template: AdTemplate
  headline: string | null
  subline: string | null
  theme: AdTheme
  bgFrom: string | null
  bgTo: string | null
  ctaColor: string | null
  /** The 1st, 2nd... spot of its size on the page (top to bottom); null = any spot. */
  slotPosition: number | null
  isActive: boolean
  startsAt: string | null
  endsAt: string | null
  impressions: number
  clicks: number
  revenueRupees: string | number
  priority: 'low' | 'medium' | 'high'
  description: string | null
  isDraft: boolean
  createdAt: string
  updatedAt: string
}

export type RegistrationType = 'artist' | 'dancer' | 'musician' | 'temple' | 'dharamshala' | 'mandal'
export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'blocked'

/** One line of the admin registrations table, across every category. */
export interface RegistrationRow {
  id: string
  userId: string
  type: RegistrationType
  status: RegistrationStatus
  displayName: string
  fullName: string
  email: string
  phone: string
  createdAt: string
  /** False when the person submitted with required details still blank. */
  isComplete: boolean
  /** Keys of the required details still missing. */
  missing: string[]
}

/** A registration's full profile plus its owner's account, as the detail panel shows it. */
export interface RegistrationDetail {
  id: string
  userId: string
  status: RegistrationStatus
  adminNote: string | null
  missingFields: string[]
  createdAt: string
  updatedAt: string
  account: { id: string; fullName: string; email: string; mobile: string } | null
  [field: string]: unknown
}

export type NotificationKind = 'info' | 'success' | 'warning'

export interface SentNotification {
  id: string
  userId: string
  kind: NotificationKind
  title: string | null
  message: string
  link: string | null
  createdAt: string
  readAt: string | null
}

/** A message sent through the website's Contact page (GET /admin/contact). */
export interface ContactInquiry {
  id: string
  name: string
  email: string
  phone: string | null
  subject: string | null
  message: string
  isHandled: boolean
  createdAt: string
}

/** One account's referral standing, as the admin list shows it. */
export interface ReferralPersonRow {
  userId: string
  name: string
  email: string
  mobile: string
  avatarUrl: string | null
  code: string
  points: number
  count: number
  /** Everyone below them, at any depth (after migration 059). */
  network?: number
  /** The highest milestone level reached. */
  milestone?: number | null
  /** Their rank (Bronze 3 … Arc 1). */
  rank?: { name: string; tier: string; division: number | null } | null
  invitedBy: { id: string; name: string } | null
  /** Where the points came from (after the backend update). */
  breakdown?: PointsBreakdown
  /** The main account at the top of the tree. */
  isMain?: boolean
}

/** One source of points: how many entries and how many points. */
export interface PointsPart {
  points: number
  count: number
}

/**
 * Where a balance came from. welcome = joining with someone's code; direct = people who used their own code; chain = people
 * further down their network; main = the main account's share of every new person; milestone, seva, adjustment (by the team).
 */
export interface PointsBreakdown {
  total: number
  parts: Record<'welcome' | 'direct' | 'chain' | 'main' | 'milestone' | 'seva' | 'adjustment', PointsPart> &
    Partial<Record<'bonus' | 'promotion' | 'redeemed' | 'refund', PointsPart>>
}

/**
 * The referral rules, whole points. levelPoints[0] = what whoever owns the code earns; levelPoints[1], [2] ... what the people above
 * them (in their own line) earn from the same join, nearest first; deeperPoints = what everyone further up, to the top, earns.
 * Each level earns the same or less than the one below it.
 */
export interface ReferralRules {
  /** Every new person, with or without a code. */
  welcomePoints: number
  /** Extra for a new person who joined with a referral code. */
  referralBonusPoints: number
  /** Worked out by the server: welcomePoints + referralBonusPoints (never sent back). */
  joinerPoints?: number
  levelPoints: number[]
  deeperPoints: number
  /** Older saved rules had percentages here; the server turns them into points. */
  uplinePercents?: number[]
  deeperPercent?: number
  milestoneBasis: 'network' | 'direct'
  /** The main account at the top of the tree (an admin); null = the first full admin. */
  rootUserId?: string | null
  /** No longer used: the main account earns through the chain. Older saved rules may still have it. */
  masterPercent?: number
  /**
   * Offer numbers a member may end their code with (at most 3). Whoever joins with ROHIT300 gets 300 points as their referral
   * bonus (instead of referralBonusPoints).
   */
  codeOffers?: number[]
}

/** One latest referral (before the ledger) … */
export interface LegacyReferralRow {
  id: string
  points: number
  referredPoints?: number
  code: string
  createdAt: string
  referrer: { id: string; name: string }
  referred: { id: string; name: string }
}

/** … or one ledger row (after migration 059). */
export interface LedgerRecentRow {
  id: string
  kind: LedgerKind
  level: number | null
  points: number
  reason: string
  status: 'credited' | 'reversed' | 'reserved' | 'released'
  createdAt: string
  user: { id: string; name: string }
  relatedName: string | null
  adminName: string | null
}

export type LedgerKind = 'welcome' | 'bonus' | 'referral' | 'milestone' | 'adjustment' | 'seva' | 'network' | 'promotion' | 'redemption' | 'refund'

export type ReferralOverview = {
  pointsPerReferral: number
  welcomePoints?: number
  rules?: ReferralRules
  totals: { referrals: number; points: number; referrers: number }
  people: ReferralPersonRow[]
  /** Everyone's points added up, by where they came from. */
  breakdown?: PointsBreakdown
  mainAccount?: { id: string; name: string | null } | null
} & ({ ledger: true; recent: LedgerRecentRow[] } | { ledger?: false; recent: LegacyReferralRow[] })

/** A person in the tree, with how many they referred and their whole network. */
export interface ReferralNode {
  id: string
  name: string
  photoUrl: string | null
  location: string | null
  verified: boolean
  joinedAt: string
  direct: number
  network: number
  /** Their points (after the backend update). */
  points?: number
  /** false = joined without a code (placed under the main account). */
  viaCode?: boolean
  role?: UserRole
  isMain?: boolean
}

export interface ReferralMilestone {
  id?: string
  level: number
  name: string
  /** A rank ("gold"); the earlier ladder's ranks also had a step (3, 2, 1). None for a plain milestone. */
  tier?: string | null
  division?: number | null
  target: number
  points: number
  benefits: string | null
  isActive: boolean
  /** How many people have reached it. */
  achieved?: number
  /** A step of the earlier ladder (Bronze 3 … Arc 1), kept only as history now that the twenty ranks are in place. */
  retired?: boolean
}

export interface LedgerEntry {
  id: string
  kind: LedgerKind
  level: number | null
  points: number
  reason: string
  status: 'credited' | 'reversed' | 'reserved' | 'released'
  counts: boolean
  createdAt: string
  /** A redemption or refund: the payment it belongs to. */
  orderService?: 'seva' | 'registration' | null
  orderId?: string | null
  discountRupees?: number | null
  relatedUserId: string | null
  relatedName: string | null
  sourceUserId: string | null
  sourceName: string | null
  adminName: string | null
  milestone: string | null
  reversedAt: string | null
  reversedReason: string | null
}

export interface ReferralPersonDetail extends ReferralSummary {
  name: string
  ledger: boolean
  network: number
  levels: number[]
  milestonePoints?: number
  adjustments?: number
  breakdown?: PointsBreakdown
  isMain?: boolean
  milestones: (ReferralMilestone & { achievedAt: string | null; progress: number })[]
  upline: { id: string; level: number; name: string; left: boolean }[]
  entries: LedgerEntry[]
}

/** A person who registered with someone's code. */
export interface ReferredPerson {
  id: string
  name: string
  photoUrl: string | null
  location: string | null
  verified: boolean
  isVolunteer: boolean
  types: RegistrationType[]
  cardCode: string | null
  points: number
  joinedAt: string
}

export interface ReferralSummary {
  code: string
  link: string
  pointsPerReferral: number
  welcomePoints?: number
  points: number
  /** Of the points: what their own code earned, and what they got for joining with someone else's. */
  referralPoints?: number
  welcomeEarned?: number
  count: number
  invitedBy: { id: string; name: string; joinedAt: string } | null
  people: ReferredPerson[]
}
