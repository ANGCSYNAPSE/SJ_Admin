import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { fetchMe, login as loginRequest, loginWithCode, logout as logoutRequest } from '../api/auth'
import { refreshAccessToken, SESSION_ENDED, setAccessToken } from '../api/client'
import type { AdminUser, TwoStep } from '../types/api'

interface AuthContextValue {
  user: AdminUser | null
  isLoading: boolean
  /** Signs in, or (the admin has two-step sign-in on) answers with the code that is now waited for. */
  login: (email: string, password: string, remember?: boolean) => Promise<TwoStep | null>
  /** The second step: the emailed code. */
  finishLogin: (challenge: string, code: string) => Promise<void>
  logout: () => Promise<void>
  /** Re-reads the signed-in admin (after their details changed). */
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Signing in to the admin panel with an account that is not an admin's. */
export class NotAnAdmin extends Error {
  constructor() {
    super("This account doesn't have admin access. Sign in with an administrator account.")
  }
}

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
        // someone who is not an admin is treated as signed out here: the login page shows, not a dead end
        if (me.role !== 'admin') setAccessToken(null)
        else if (!cancelled) setUser(me)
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
    if ('twoStep' in result) return result.twoStep
    setAccessToken(result.accessToken)
    if (result.user.role !== 'admin') {
      await logoutRequest().catch(() => {})
      setAccessToken(null)
      throw new NotAnAdmin()
    }
    setUser(result.user)
    return null
  }, [])

  const finishLogin = useCallback(async (challenge: string, code: string) => {
    const result = await loginWithCode(challenge, code)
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

  return <AuthContext.Provider value={{ user, isLoading, login, finishLogin, logout, refreshUser }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
