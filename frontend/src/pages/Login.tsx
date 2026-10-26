import React, { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { GitHubLoginButton } from '@/components/auth/GitHubLoginButton'
import { GoogleLoginButton } from '@/components/auth/GoogleLoginButton'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/hooks/useAuth'
import { getSafeRedirect, rememberPostLoginRedirect } from '@/utils/redirect'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()

  // Honour ?redirect= (e.g. from AcceptInvite) or the route ProtectedRoute bounced us from
  const fromState = (location.state as { from?: { pathname: string; search?: string } } | null)?.from
  const redirectTo =
    getSafeRedirect(searchParams.get('redirect')) ||
    (fromState ? `${fromState.pathname}${fromState.search || ''}` : null) ||
    '/dashboard'
  const { login, isAuthenticated } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Redirect once authenticated (covers both an existing session and a fresh login)
  React.useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true })
    }
  }, [isAuthenticated, navigate, redirectTo])

  // Keep the redirect across Google/GitHub OAuth round-trips
  React.useEffect(() => {
    rememberPostLoginRedirect(redirectTo === '/dashboard' ? null : redirectTo)
  }, [redirectTo])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setUnverifiedEmail(null)

    if (!username.trim()) {
      setError('Please enter your username.')
      return
    }

    if (!password) {
      setError('Please enter your password.')
      return
    }

    setIsSubmitting(true)
    try {
      // Navigation happens in the isAuthenticated effect above
      await login({ username: username.trim(), password })
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { needs_verification?: boolean; email?: string; detail?: string } } }
      if (axiosErr?.response?.data?.needs_verification) {
        setUnverifiedEmail(axiosErr.response.data.email || '')
        setError(axiosErr.response.data.detail || 'Please verify your email before logging in.')
      } else {
        const message = extractErrorMessage(err)
        setError(message)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 py-12 sm:px-6 lg:px-8">
      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-2xl font-bold tracking-tight text-slate-900 hover:opacity-90 transition-opacity"
        >
          <img
            src="/logo.png"
            alt="DevTrack Logo"
            className="h-11 w-11 object-contain rounded-xl shadow-xs"
          />
          <span>DevTrack</span>
        </Link>
        <h2 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Welcome back
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Sign in to your account to continue building and tracking
        </p>
      </div>

      {/* Login Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <Card className="rounded-2xl border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
          <CardContent className="p-0">
            {error && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                  <div className="flex-1 leading-snug">{error}</div>
                </div>
                {unverifiedEmail && (
                  <div className="mt-3 pt-3 border-t border-red-200 flex justify-end">
                    <Link
                      to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                      className="inline-flex items-center text-xs font-semibold text-red-700 hover:text-red-900 bg-white hover:bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      Verify Email Now &rarr;
                    </Link>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                label="Username"
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                required
                disabled={isSubmitting}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Password
                  </label>
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    disabled={isSubmitting}
                    className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 pr-10 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-sm shadow-blue-500/20"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </span>
                ) : (
                  'Sign in'
                )}
              </Button>
            </form>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-slate-500 font-medium">Or continue with</span>
              </div>
            </div>

            {/* OAuth Providers */}
            <div className="space-y-3">
              <GoogleLoginButton
                text="continue_with"
                onSuccess={() => navigate(redirectTo, { replace: true })}
              />
              <GitHubLoginButton text="continue_with" />
            </div>

            <div className="mt-6 border-t border-slate-100 pt-6 text-center text-sm text-slate-600">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-medium text-blue-600 hover:text-blue-700 underline-offset-4 hover:underline"
              >
                Create an account
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
