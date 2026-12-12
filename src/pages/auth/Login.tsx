import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import brandLogo from '../../assets/logo.png'
import { apiErrorMessage } from '../../api/client'
import { resendLoginCode } from '../../api/auth'
import { NotAnAdmin, useAuth } from '../../context/AuthContext'
import type { TwoStep } from '../../types/api'

export function Login() {
  const { user, isLoading, login, finishLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  // the code emailed after the password, for an admin with two-step sign-in on
  const [step, setStep] = useState<TwoStep | null>(null)
  const [code, setCode] = useState('')
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  if (!isLoading && user) {
    const redirectTo = (location.state as { from?: string } | null)?.from ?? '/'
    return <Navigate to={redirectTo} replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      const twoStep = await login(email, password)
      if (twoStep) {
        setStep(twoStep)
        setCode('')
        setWait(twoStep.resendAfterSeconds)
        return
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof NotAnAdmin ? err.message : apiErrorMessage(err, 'Invalid email or password.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCode(e: FormEvent) {
    e.preventDefault()
    if (!step) return
    setError(null)
    setIsSubmitting(true)
    try {
      await finishLogin(step.challenge, code)
      navigate('/', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err, 'That code is not right.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function sendAgain() {
    if (!step) return
    setError(null)
    try {
      const next = await resendLoginCode(step.challenge)
      setStep(next)
      setCode('')
      setWait(next.resendAfterSeconds)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not send the code. Please sign in again.'))
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-page px-4">
      <div className="w-full max-w-sm rounded-2xl border border-card-border bg-white p-8 shadow-[0_4px_6px_rgba(107,31,31,0.04)]">
        <div className="flex flex-col items-center gap-2 text-center">
          <img src={brandLogo} alt="Shyam Jagat Foundation" className="h-50 w-auto object-contain" />
          <p className="font-display text-xl font-bold text-maroon">Admin Panel</p>
          <p className="text-xs text-muted">Sign in to manage the devotional ecosystem</p>
        </div>

        {step ? (
        <form onSubmit={handleCode} className="mt-6 flex flex-col gap-4">
          <p className="text-center text-sm text-body">
            We have emailed a 6-digit code to <b>{step.email}</b>. It works for {step.minutes} minutes.
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="code" className="text-xs font-medium text-heading">
              Code
            </label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="rounded-lg border border-card-border bg-search-bg px-3 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-heading focus:border-orange focus:outline-none"
            />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={isSubmitting || code.length !== 6}
            className="rounded-lg bg-orange py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
          <div className="flex items-center justify-between text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setStep(null)
                setError(null)
              }}
              className="flex items-center gap-1 text-maroon hover:underline"
            >
              <ArrowLeft size={13} /> Back
            </button>
            <button type="button" onClick={sendAgain} disabled={wait > 0} className="text-orange hover:underline disabled:text-muted disabled:no-underline">
              {wait > 0 ? `Send again in ${wait}s` : 'Send the code again'}
            </button>
          </div>
        </form>
        ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-xs font-medium text-heading">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-card-border bg-search-bg px-3 py-2.5 text-sm text-heading focus:border-orange focus:outline-none"
              placeholder="admin@shyamjagat.org"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-medium text-heading">
                Password
              </label>
              {/* "Forgot password?" link: removed for now
              <Link to="/forgot-password" className="text-xs font-medium text-orange hover:underline">
                Forgot password?
              </Link>
              */}
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-card-border bg-search-bg px-3 py-2.5 pr-10 text-sm text-heading focus:border-orange focus:outline-none"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-heading"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 rounded-lg bg-orange py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        )}
      </div>
    </div>
  )
}
