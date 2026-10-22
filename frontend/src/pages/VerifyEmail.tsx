import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2, Mail, RefreshCw, Sparkles } from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/hooks/useAuth'

export default function VerifyEmail() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { verifyEmail, resendVerification, isAuthenticated } = useAuth()

  // Extract email from query param or router state
  const initialEmail =
    searchParams.get('email') ||
    (location.state as { email?: string })?.email ||
    ''

  const initialDevCode = (location.state as { dev_code?: string })?.dev_code || null
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState(initialDevCode || '')
  const [devCode, setDevCode] = useState<string | null>(initialDevCode)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true })
    }
  }, [isAuthenticated, navigate])

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(prev - 1, 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    const trimmedEmail = email.trim().toLowerCase()
    const trimmedCode = code.trim()

    if (!trimmedEmail) {
      setError('Please provide your email address.')
      return
    }

    if (!trimmedCode || trimmedCode.length !== 6) {
      setError('Please enter the 6-digit verification code.')
      return
    }

    setIsSubmitting(true)
    try {
      await verifyEmail({
        email: trimmedEmail,
        code: trimmedCode,
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResend = async () => {
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) {
      setError('Please enter your email to resend verification code.')
      return
    }

    if (resendCooldown > 0 || isResending) return

    setIsResending(true)
    setError(null)
    setSuccessMessage(null)

    try {
      const response = await resendVerification({ email: trimmedEmail })
      setSuccessMessage(response.message || 'Verification code resent! Please check your inbox.')
      if (response?.dev_code) {
        setDevCode(response.dev_code)
      }
      setResendCooldown(60)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setIsResending(false)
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
      </div>

      {/* Verification Card */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <Card className="rounded-2xl border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm">
          <CardContent className="p-0">
            {/* Header Icon & Title */}
            <div className="text-center mb-6">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 mb-4 border border-blue-100">
                <Mail className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Verify your email
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {email ? (
                  <>
                    We sent a 6-digit verification code to{' '}
                    <strong className="font-semibold text-slate-900">{email}</strong>.
                  </>
                ) : (
                  'Please enter your email address and the 6-digit code sent to your inbox.'
                )}
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
              >
                <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                <div className="flex-1 leading-snug">{error}</div>
              </div>
            )}

            {/* Success Message */}
            {successMessage && (
              <div
                role="status"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5" />
                <div className="flex-1 leading-snug">{successMessage}</div>
              </div>
            )}

            {/* Dev Mode Code Helper (When console backend is active) */}
            {devCode && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold text-amber-800 mb-1">
                  <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
                  <span>Development Mode (Console Email Active)</span>
                </div>
                <p className="text-amber-700 leading-relaxed mb-2.5">
                  SMTP credentials are not configured in backend .env. The verification code was printed to your terminal:
                </p>
                <div className="flex items-center justify-between bg-white rounded-lg px-3 py-2 border border-amber-200">
                  <span className="font-mono font-bold text-amber-900 tracking-widest text-sm">{devCode}</span>
                  <button
                    type="button"
                    onClick={() => setCode(devCode)}
                    className="text-xs font-semibold text-amber-700 hover:text-amber-900 hover:underline cursor-pointer"
                  >
                    Auto-fill Code &rarr;
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              {!initialEmail && (
                <Input
                  label="Email Address"
                  type="email"
                  id="verify-email-input"
                  placeholder="developer@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  disabled={isSubmitting}
                  autoFocus
                  required
                  className="flex h-12 w-full text-center text-2xl font-mono tracking-[0.35em] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all"
                />
                <p className="text-xs text-slate-400 text-center mt-1">
                  Codes expire in 15 minutes
                </p>
              </div>

              <Button
                type="submit"
                disabled={isSubmitting || code.length !== 6}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Verify Email & Activate Account'
                )}
              </Button>
            </form>

            {/* Resend Code Section */}
            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col items-center gap-3 text-center">
              <p className="text-xs text-slate-500">
                Didn't receive the email? Check spam or resend a code.
              </p>
              <button
                type="button"
                onClick={handleResend}
                disabled={resendCooldown > 0 || isResending}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {isResending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Sending...
                  </>
                ) : resendCooldown > 0 ? (
                  `Resend code in ${resendCooldown}s`
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Resend verification code
                  </>
                )}
              </button>
            </div>

            {/* Footer Navigation */}
            <div className="mt-6 text-center text-xs text-slate-500">
              <Link
                to="/login"
                className="font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 transition-colors"
              >
                Back to Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
