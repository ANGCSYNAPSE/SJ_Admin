import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { fetchMe, login as loginRequest, logout as logoutRequest } from '../api/auth'
import { refreshAccessToken, SESSION_ENDED, setAccessToken } from '../api/client'
import type { AdminUser } from '../types/api'

interface AuthContextValue {
  user: AdminUser | null
  isLoading: boolean
  login: (email: string, password: string, remember?: boolean) => Promise<void>
  logout: () => Promise<void>
  /** Re-reads the signed-in admin (after their details changed). */
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      const token = await refreshAccessToken()
      if (!token) {
        if (!cancelled) setIsLoading(false)
        return
      }
      try {
        const me = await fetchMe()
        if (!cancelled) setUser(me)
      } catch {
        setAccessToken(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    bootstrap()
    return () => {
      cancelled = true
    }
  }, [])

  // A request found the session gone (the account was deleted or blocked, or signed out elsewhere): leave at once.
  useEffect(() => {
    const onEnded = () => {
      setAccessToken(null)
      setUser(null)
    }
    window.addEventListener(SESSION_ENDED, onEnded)
    return () => window.removeEventListener(SESSION_ENDED, onEnded)
  }, [])

  const login = useCallback(async (email: string, password: string, remember = true) => {
    const result = await loginRequest(email, password, remember)
    setAccessToken(result.accessToken)
    setUser(result.user)
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      setUser(await fetchMe())
    } catch {
      /* keep what we have */
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }, [])

  return <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
