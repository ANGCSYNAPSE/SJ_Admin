import { Outlet, useLocation } from 'react-router-dom'
import { Header, type BreadcrumbItem } from './Header'
import { Sidebar } from './Sidebar'
import { useSidebarWidth } from './SidebarResizer'
import { navItems } from './navConfig'
import { TempleArt } from '../ui/TempleArt'

const titleOverrides: Record<string, string> = {
  '/': 'Dashboard',
  '/blog-posts': 'Blog',
  '/events': 'Events',
  '/users': 'Users',
  '/advertisement': 'Ads',
  '/registrations': 'Registrations',
  '/payments': 'Payments',
  '/notifications': 'Notifications',
  '/verification': 'Role Requests',
  '/volunteers': 'Volunteers',
  '/gallery': 'Gallery',
  '/temples': 'Temples',
  '/artists': 'Artists',
  '/dharamshalas': 'Dharamshalas',
  '/organisations': 'Mandals & Organisations',
  '/contact-inquiries': 'Contact Inquiries',
  '/referrals': 'Refer & Earn',
  '/teams': 'Teams',
  '/certificates': 'Certificates',
  '/seva-activities': 'Seva Activities',
  '/roles': 'Admin Permissions',
  '/role-manager': 'Role Manager',
  '/donations': 'Sevas',
  '/seva-cards': 'Seva Cards',
  '/profile': 'My Profile',
}

const blogBreadcrumbBase: BreadcrumbItem[] = [{ label: 'Dashboard', to: '/' }, { label: 'Blog Posts', to: '/blog-posts' }]
const eventsBreadcrumbBase: BreadcrumbItem[] = [{ label: 'Dashboard', to: '/' }, { label: 'Events', to: '/events' }]

const adsBreadcrumbBase: BreadcrumbItem[] = [{ label: 'Dashboard', to: '/' }, { label: 'Advertisements', to: '/advertisement' }]
const usersBreadcrumbBase: BreadcrumbItem[] = [{ label: 'Dashboard', to: '/' }, { label: 'Users', to: '/users' }]

function headerForPath(pathname: string): { title: string; breadcrumb?: BreadcrumbItem[] } {
  if (pathname === '/advertisement') {
    return { title: titleOverrides[pathname], breadcrumb: [{ label: 'Dashboard', to: '/' }, { label: 'Advertisements' }] }
  }
  if (pathname === '/advertisement/new') {
    return { title: 'Add New Advertisement', breadcrumb: [...adsBreadcrumbBase, { label: 'Add New' }] }
  }
  if (/^\/advertisement\/[^/]+\/edit$/.test(pathname)) {
    return { title: 'Edit Advertisement', breadcrumb: [...adsBreadcrumbBase, { label: 'Edit' }] }
  }
  if (pathname === '/blog-posts/new') {
    return { title: 'Add New Blog Post', breadcrumb: [...blogBreadcrumbBase, { label: 'Add New' }] }
  }
  if (/^\/blog-posts\/[^/]+\/edit$/.test(pathname)) {
    return { title: 'Edit Blog Post', breadcrumb: [...blogBreadcrumbBase, { label: 'Edit' }] }
  }
  if (/^\/users\/[^/]+$/.test(pathname) && pathname !== '/users/new') {
    return { title: 'User Profile', breadcrumb: [...usersBreadcrumbBase, { label: 'Profile' }] }
  }
  if (pathname === '/users/new') {
    return { title: 'Add New User', breadcrumb: [...usersBreadcrumbBase, { label: 'Add New' }] }
  }
  if (/^\/users\/[^/]+\/edit$/.test(pathname)) {
    return { title: 'Edit User', breadcrumb: [...usersBreadcrumbBase, { label: 'Edit User' }] }
  }
  if (pathname === '/events/new') {
    return { title: 'Create New Event', breadcrumb: [...eventsBreadcrumbBase, { label: 'Create New' }] }
  }
  if (/^\/events\/[^/]+\/edit$/.test(pathname)) {
    return { title: 'Edit Event', breadcrumb: [...eventsBreadcrumbBase, { label: 'Edit' }] }
  }
  if (titleOverrides[pathname]) return { title: titleOverrides[pathname] }
  const match = navItems.find((item) => item.path === pathname)
  return { title: match?.label ?? 'Admin Panel' }
}

export function AdminLayout() {
  const location = useLocation()
  const { title, breadcrumb } = headerForPath(location.pathname)
  // the side menu can be dragged wider or narrower; the page moves with it
  const [menuWidth, setMenuWidth] = useSidebarWidth()

  return (
    <div className="relative isolate min-h-svh bg-page">
      {/* the temple artwork, faint and gently moving, behind every page */}
      <TempleArt className="fixed inset-y-0 right-0 -z-10" style={{ left: menuWidth }} />
      <Sidebar width={menuWidth} onWidth={setMenuWidth} />
      <div className="flex min-h-svh min-w-0 flex-col" style={{ paddingLeft: menuWidth }}>
        <Header title={title} breadcrumb={breadcrumb} />
        <main className="flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
