import type { PendingCounts } from '../../api/pending'
import {
  Award,
  Bell,
  CalendarDays,
  ClipboardCheck,
  Layers,
  LayoutDashboard,
  MapPin,
  Settings,
  IdCard,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  path: string
  /** The key of the number (in GET /admin/dashboard/pending) shown as a badge on this item while something waits. */
  pending?: keyof PendingCounts
  /** Shown to an admin with a role only if it has one of these permissions (a full admin sees everything). */
  needs?: string[]
}

/** A page that has its own line in the menu. */
export type NavPage = NavItem & { icon: LucideIcon }

/** A set of pages that open under one line of the menu. */
export interface NavGroup {
  label: string
  icon: LucideIcon
  /** The short names shown under the group while it is closed. */
  hint: string
  items: NavItem[]
}

export const navTop: NavPage = { label: 'Dashboard', path: '/', icon: LayoutDashboard }
export const navBottom: NavPage = { label: 'Settings', path: '/settings', icon: Settings }

/**
 * Grouped as the platform's modules: people and teams, events and seva, registrations, money, rewards and certificates,
 * the directory, the website's content, and messages.
 */
export const navGroups: NavGroup[] = [
  {
    label: 'Management',
    icon: User,
    hint: 'Users · Teams · Artists · Permissions',
    items: [
      { label: 'Users', path: '/users', needs: ['users.manage'] },
      { label: 'Teams & Membership', path: '/teams', pending: 'teams', needs: ['teams.structure', 'teams.approve', 'payments.record', 'payments.refund'] },
      { label: 'Volunteers', path: '/volunteers', pending: 'volunteers', needs: ['registrations.review'] },
      { label: 'Artists', path: '/artists', pending: 'artists', needs: ['registrations.review'] },
      { label: 'Admin Permissions', path: '/roles' },
    ],
  },
  {
    // the roles a person can upgrade their profile to, and the requests for them
    label: 'Roles & Upgrades',
    icon: IdCard,
    hint: 'Role Manager · Role requests',
    items: [
      { label: 'Role Manager', path: '/role-manager', needs: ['registrations.review'] },
      { label: 'Role Requests', path: '/verification', pending: 'verification', needs: ['registrations.review'] },
    ],
  },
  {
    label: 'Events & Seva',
    icon: CalendarDays,
    hint: 'Events · Seva activities',
    items: [
      { label: 'Events', path: '/events', pending: 'events', needs: ['events.manage', 'events.registrations'] },
      { label: 'Seva Activities', path: '/seva-activities', pending: 'seva', needs: ['seva.manage', 'seva.verify'] },
    ],
  },
  {
    label: 'Registration',
    icon: ClipboardCheck,
    hint: 'Registrations · Upgrades',
    items: [
      { label: 'Registrations', path: '/registrations', pending: 'registrations', needs: ['registrations.review'] },
      { label: 'Membership Upgrades', path: '/upgrades', pending: 'upgrades', needs: ['teams.approve', 'teams.structure', 'payments.record', 'payments.refund'] },
    ],
  },
  {
    label: 'Finance',
    icon: Wallet,
    hint: 'Payments · Sevas · Cards',
    items: [
      { label: 'Payments', path: '/payments', needs: ['payments.record', 'payments.refund'] },
      { label: 'Sevas & Donations', path: '/donations', needs: ['donations.manage'] },
      { label: 'Seva Cards', path: '/seva-cards', needs: ['donations.manage'] },
    ],
  },
  {
    label: 'Rewards & Certificates',
    icon: Award,
    hint: 'Referrals · Points · Certificates',
    items: [
      { label: 'Referrals & Points', path: '/referrals', needs: ['referrals.manage'] },
      { label: 'Certificates', path: '/certificates', pending: 'certificates', needs: ['certificates.issue', 'certificates.revoke', 'certificates.design'] },
    ],
  },
  {
    label: 'Directory',
    icon: MapPin,
    hint: 'Temples · Dharamshalas · Mandals',
    items: [
      { label: 'Temples', path: '/temples', pending: 'temples', needs: ['registrations.review'] },
      { label: 'Dharamshalas', path: '/dharamshalas', pending: 'dharamshalas', needs: ['registrations.review'] },
      { label: 'Organisations', path: '/organisations', pending: 'organisations', needs: ['registrations.review', 'content.manage'] },
      // Communities: mandals and groups are listed under Organisations
      // { label: 'Products', path: '/products' },
    ],
  },
  {
    label: 'Content',
    icon: Layers,
    hint: 'Blog · Gallery · Ads',
    items: [
      { label: 'Blog Posts', path: '/blog-posts', needs: ['content.manage'] },
      { label: 'Gallery', path: '/gallery', pending: 'gallery', needs: ['content.manage'] },
      { label: 'Advertisement', path: '/advertisement', needs: ['content.manage'] },
    ],
  },
  {
    label: 'Messages',
    icon: Bell,
    hint: 'Notifications · Enquiries · Bookings',
    items: [
      { label: 'Notifications', path: '/notifications', needs: ['notifications.send'] },
      { label: 'Contact Inquiries', path: '/contact-inquiries', pending: 'contactInquiries', needs: ['registrations.review'] },
      { label: 'Booking Enquiries', path: '/booking-enquiries', needs: ['registrations.review'] },
    ],
  },
]

/** Every page in the menu, in one list. */
export const navItems: NavPage[] = [navTop, ...navGroups.flatMap((group) => group.items.map((item) => ({ ...item, icon: group.icon }))), navBottom]

/** Whether this admin may see a menu item: a full admin sees all, an admin with a role what its permissions allow. */
export function canSee(access: { superAdmin: boolean; permissions: string[] } | undefined, item: NavItem) {
  if (!access || access.superAdmin || !item.needs) return true
  return item.needs.some((key) => access.permissions.includes(key))
}
