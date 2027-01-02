import { RoleManager } from './pages/roles/RoleManager'
import { ArtistDirectoryManager } from './components/verification/ArtistDirectoryManager'
import { RoleRequests } from './components/verification/RoleRequests'
import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from './components/layout/AdminLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Dashboard } from './pages/dashboard/Dashboard'
import { Login } from './pages/auth/Login'
// import { ForgotPassword } from './pages/auth/ForgotPassword' // removed for now
import { ResetPassword } from './pages/auth/ResetPassword'
import { BlogPosts } from './pages/blog/BlogPosts'
import { BlogPostForm } from './pages/blog/BlogPostForm'
import { Events } from './pages/events/Events'
import { EventForm } from './pages/events/EventForm'
import { EventManage } from './pages/events/EventManage'
import { Users } from './pages/users/Users'
import { UserForm } from './pages/users/UserForm'
import { Ads } from './pages/ads/Ads'
import { AdForm } from './pages/ads/AdForm'
import { Registrations } from './pages/registrations/Registrations'
import { Profile } from './pages/profile/Profile'
import { Payments } from './pages/payments/Payments'
import { Notifications } from './pages/notifications/Notifications'
import { Verification } from './pages/verification/Verification'
import { Volunteers } from './pages/volunteers/Volunteers'
import { Gallery } from './pages/gallery/Gallery'
import { UserDetail } from './pages/users/UserDetail'
import { ContactInquiries } from './pages/contact/ContactInquiries'
import { ArtistEnquiries } from './pages/enquiries/ArtistEnquiries'
import { Referrals } from './pages/referrals/Referrals'
import { ReferralPerson } from './pages/referrals/ReferralPerson'
import { Upgrades } from './pages/upgrades/Upgrades'
import { Teams } from './pages/teams/Teams'
import { Certificates } from './pages/certificates/Certificates'
import { SevaActivities } from './pages/seva/SevaActivities'
import { AdminRoles } from './pages/roles/AdminRoles'
import { Sevas } from './pages/sevas/Sevas'
import { SevaCards } from './pages/sevas/SevaCards'
import { ComingSoon } from './pages/ComingSoon'
import { Settings } from './pages/settings/Settings'
import { navItems } from './components/layout/navConfig'
import type { RegistrationType } from './types/api'

/** Menu items that show one kind of registration. */
const categoryPages: { path: string; types: RegistrationType[] }[] = [
  { path: '/temples', types: ['temple'] },
  { path: '/artists', types: ['artist', 'dancer', 'musician'] },
  { path: '/dharamshalas', types: ['dharamshala'] },
  { path: '/organisations', types: ['mandal'] },
]

const builtPaths = new Set([
  '/', '/blog-posts', '/events', '/users', '/advertisement', '/registrations', '/payments', '/notifications', '/verification',
  '/volunteers', '/gallery', '/contact-inquiries', '/booking-enquiries', '/referrals', '/upgrades', '/teams', '/certificates', '/seva-activities', '/roles', '/role-manager', '/donations', '/seva-cards', '/settings', ...categoryPages.map((page) => page.path),
])
const placeholderPaths = navItems.map((item) => item.path).filter((path) => !builtPaths.has(path))

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* <Route path="/forgot-password" element={<ForgotPassword />} /> */}
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/blog-posts" element={<BlogPosts />} />
          <Route path="/blog-posts/new" element={<BlogPostForm />} />
          <Route path="/blog-posts/:id/edit" element={<BlogPostForm />} />
          <Route path="/users" element={<Users />} />
          <Route path="/advertisement" element={<Ads />} />
          <Route path="/advertisement/new" element={<AdForm />} />
          <Route path="/advertisement/:id/edit" element={<AdForm />} />
          <Route path="/users/new" element={<UserForm />} />
          <Route path="/users/:id" element={<UserDetail />} />
          <Route path="/users/:id/edit" element={<UserForm />} />
          <Route path="/registrations" element={<Registrations key="all" />} />
          {categoryPages.map(({ path, types }) => (
            <Route key={path} path={path} element={path === '/artists' ? (
              <div className="flex flex-col gap-5">
                <p className="flex flex-wrap items-center gap-2 rounded-xl border border-card-border-alt bg-white px-5 py-3 text-[13px] text-body">
                  The artist roles, their kinds, forms and public pages are set in the Role Manager.
                  <Link to="/role-manager" className="ml-auto rounded-lg bg-orange px-3 py-1.5 text-[12px] font-semibold text-white">Open Role Manager</Link>
                </p>
                <ArtistDirectoryManager />
                <h2 className="font-semibold">Artist applications and custom role requests</h2>
                <RoleRequests artistsOnly view="all" />
                <Registrations key={path} types={types} />
              </div>
            ) : <Registrations key={path} types={types} />} />
          ))}
          <Route path="/contact-inquiries" element={<ContactInquiries />} />
          <Route path="/booking-enquiries" element={<ArtistEnquiries />} />
          <Route path="/referrals" element={<Referrals />} />
          <Route path="/referrals/:userId" element={<ReferralPerson />} />
          <Route path="/upgrades" element={<Upgrades />} />
          <Route path="/teams" element={<Teams />} />
          <Route path="/certificates" element={<Certificates />} />
          <Route path="/seva-activities" element={<SevaActivities />} />
          <Route path="/roles" element={<AdminRoles />} />
          <Route path="/role-manager" element={<RoleManager />} />
          <Route path="/team-leadership" element={<Navigate to="/teams" replace />} />
          <Route path="/donations" element={<Sevas />} />
          <Route path="/seva-cards" element={<SevaCards />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/verification" element={<Verification />} />
          <Route path="/volunteers" element={<Volunteers />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/new" element={<EventForm />} />
          <Route path="/events/:id/edit" element={<EventForm />} />
          <Route path="/events/:id/manage" element={<EventManage />} />
          {placeholderPaths.map((path) => (
            <Route key={path} path={path} element={<ComingSoon />} />
          ))}
        </Route>
      </Route>
    </Routes>
  )
}

export default App
