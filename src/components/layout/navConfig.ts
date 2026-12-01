import type { PendingCounts } from '../../api/pending'
import {
  Bell,
  ClipboardCheck,
  Layers,
  LayoutDashboard,
  MapPin,
  Settings,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  path: string
  /** The key of the number (in GET /admin/dashboard/pending) shown as a badge on this item while something waits. */
  pending?: keyof PendingCounts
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

export const navGroups: NavGroup[] = [
  {
    label: 'Content',
    icon: Layers,
    hint: 'Blog · Events · Gallery · Ads',
    items: [
      { label: 'Blog Posts', path: '/blog-posts' },
      { label: 'Events', path: '/events' },
      { label: 'Gallery', path: '/gallery', pending: 'gallery' },
      { label: 'Advertisement', path: '/advertisement' },
    ],
  },
  {
    label: 'Community',
    icon: Users,
    hint: 'Mandals · Communities',
    items: [
      { label: 'Organisations', path: '/organisations', pending: 'organisations' },
      { label: 'Communities', path: '/communities' },
      // { label: 'Products', path: '/products' },
    ],
  },
  {
    label: 'Places',
    icon: MapPin,
    hint: 'Temples · Dharamshalas',
    items: [
      { label: 'Temples', path: '/temples', pending: 'temples' },
      { label: 'Dharamshalas', path: '/dharamshalas', pending: 'dharamshalas' },
    ],
  },
  {
    label: 'People',
    icon: User,
    hint: 'Artists · Team · Users',
    items: [
      { label: 'Artists', path: '/artists', pending: 'artists' },
      { label: 'Volunteers', path: '/volunteers', pending: 'volunteers' },
      { label: 'Team & Leadership', path: '/team-leadership' },
      { label: 'Users', path: '/users' },
    ],
  },
  {
    label: 'Finance',
    icon: Wallet,
    hint: 'Sevas · Cards · Payments',
    items: [
      { label: 'Sevas & Donations', path: '/donations' },
      { label: 'Seva Cards', path: '/seva-cards' },
      { label: 'Payments', path: '/payments' },
    ],
  },
  {
    label: 'Requests',
    icon: ClipboardCheck,
    hint: 'Forms · Checks · Enquiries',
    items: [
      { label: 'Registrations', path: '/registrations', pending: 'registrations' },
      { label: 'Verification', path: '/verification', pending: 'verification' },
      { label: 'Contact Inquiries', path: '/contact-inquiries', pending: 'contactInquiries' },
    ],
  },
  {
    label: 'Engagement',
    icon: Bell,
    hint: 'Referrals · Notifications',
    items: [
      { label: 'Referrals', path: '/referrals' },
      { label: 'Notifications', path: '/notifications' },
    ],
  },
]

/** Every page in the menu, in one list. */
export const navItems: NavPage[] = [navTop, ...navGroups.flatMap((group) => group.items.map((item) => ({ ...item, icon: group.icon }))), navBottom]
