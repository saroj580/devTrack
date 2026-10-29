import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { clearOAuthState, readOAuthState } from '@/utils/oauthState'
import { extractErrorMessage } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { Card, CardContent } from '@/components/ui/Card'
import { useAuth } from '@/hooks/useAuth'
import { consumePostLoginRedirect } from '@/utils/redirect'

export default function OAuthCallback() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { loginWithGoogle, loginWithGitHub, isAuthenticated } = useAuth()

  const code = searchParams.get('code')
  const error = searchParams.get('error')
  const errorDescription = searchParams.get('error_description')
  // The provider comes from the state this browser issued; a mismatch means the
  // callback was not started here (login CSRF), so the code is never exchanged.
  // Captured once so clearing the stored state later does not change it.
  const [provider] = useState(() => readOAuthState(searchParams.get('state')))
  const isGoogle = provider === 'google'

  const providerName = provider === 'github' ? 'GitHub' : provider === 'google' ? 'Google' : 'the provider'

  const initialError = error
    ? errorDescription || (error === 'access_denied'
        ? `${providerName} authorization was denied or cancelled.`
        : `Authentication failed: ${error}`)
    : !code
    ? 'No authorization code provided in callback.'
    : !provider
    ? 'This sign-in link is invalid or has expired. Please start the sign-in again.'
    : null

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(() =>
    initialError ? 'error' : 'loading'
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(() => initialError)
  const hasRequested = useRef(false)
  const isMountedRef = useRef(true)

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!code || initialError || hasRequested.current) {
      return
    }
    hasRequested.current = true
    // One-time use: the same callback URL cannot be replayed
    clearOAuthState()

    const exchangeCode = async () => {
      try {
        const redirectUri = `${window.location.origin}/auth/callback`
        if (isGoogle) {
          await loginWithGoogle({ code, redirect_uri: redirectUri })
        } else {
          await loginWithGitHub({ code, redirect_uri: redirectUri })
        }
        if (isMountedRef.current) {
          setStatus('success')
          const redirectTo = consumePostLoginRedirect() || '/dashboard'
          setTimeout(() => {
            navigate(redirectTo, { replace: true })
          }, 800)
        }
      } catch (err) {
        if (isMountedRef.current) {
          setStatus('error')
          setErrorMessage(extractErrorMessage(err))
        }
      }
    }

    exchangeCode()
  }, [code, initialError, isGoogle, loginWithGitHub, loginWithGoogle, navigate])


  if (status === 'error' && isAuthenticated) {
    return <Navigate to={consumePostLoginRedirect() || '/dashboard'} replace />
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
      <Card className="w-full max-w-md p-8 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-center">
        <CardContent className="p-0 space-y-6">
          <div className="flex justify-center">
            <img
              src="/logo.png"
              alt="DevTrack Logo"
              className="h-12 w-12 object-contain rounded-xl shadow-xs"
            />
          </div>

          {status === 'loading' && (
            <div className="space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Authenticating with {providerName}...
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Establishing your secure DevTrack session. Please wait.
              </p>
            </div>
          )}

          {status === 'success' && (
            <div className="space-y-3">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Authentication Successful!
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Redirecting you to your workspace dashboard...
              </p>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <div className="flex justify-center text-red-500">
                <AlertCircle className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Authentication Failed
              </h2>
              <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-3 rounded-lg border border-red-200 dark:border-red-900">
                {errorMessage}
              </p>
              <div className="pt-2 flex justify-center">
                <Link to="/login">
                  <Button variant="default">Back to Sign In</Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
