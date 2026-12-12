import { Navigate, Outlet } from'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Loader } from './ui/Loader'

export function ProtectedRoute() {
  const { user, isLoading, logout } = useAuth()

  if (isLoading) {
    return <Loader fullScreen label="Loading admin panel…" />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (user.role !== 'admin') {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-2 bg-page px-6 text-center">
        <p className="font-display text-2xl font-semibold text-maroon">Access restricted</p>
        <p className="max-w-sm text-sm text-body">
          This account doesn't have admin access. Sign in with an administrator account to continue.
        </p>
        <button type="button" onClick={() => void logout()} className="mt-3 rounded-lg bg-orange px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
          Sign in with another account
        </button>
      </div>
    )
  }

  return <Outlet />
}
