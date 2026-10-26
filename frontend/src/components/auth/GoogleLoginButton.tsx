import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Loader2 } from 'lucide-react'
import { authApi } from '@/api/auth'
import { extractErrorMessage } from '@/api/client'
import { useAuth } from '@/hooks/useAuth'
import { createOAuthState, withOAuthState } from '@/utils/oauthState'

interface GoogleLoginButtonProps {
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  onSuccess?: () => void
  onError?: (err: string) => void
  className?: string
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            callback: (response: { credential?: string }) => void
            auto_select?: boolean
            cancel_on_tap_outside?: boolean
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black'
              size?: 'large' | 'medium' | 'small'
              text?: string
              shape?: 'rectangular' | 'pill'
              width?: number
            }
          ) => void
          prompt: () => void
        }
      }
    }
  }
}

export const GoogleLoginButton: React.FC<GoogleLoginButtonProps> = ({
  text = 'continue_with',
  onSuccess,
  onError,
  className = '',
}) => {
  const navigate = useNavigate()
  const { loginWithGoogle } = useAuth()
  const googleBtnRef = useRef<HTMLDivElement>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [iframeMounted, setIframeMounted] = useState(false)
  const [gsiReady, setGsiReady] = useState(() => {
    return Boolean(typeof window !== 'undefined' && window.google?.accounts?.id)
  })

  // Configured per environment; when unset the redirect flow asks the backend for the URL
  const clientId: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

  const handleCredentialResponse = React.useCallback(
    async (response: { credential?: string }) => {
      if (!response.credential) {
        const err = 'No credentials returned from Google.'
        setErrorMessage(err)
        onError?.(err)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      try {
        await loginWithGoogle({ credential: response.credential })
        if (onSuccess) {
          onSuccess()
        } else {
          navigate('/dashboard', { replace: true })
        }
      } catch (err) {
        const msg = extractErrorMessage(err)
        setErrorMessage(msg)
        onError?.(msg)
      } finally {
        setIsLoading(false)
      }
    },
    [loginWithGoogle, navigate, onError, onSuccess]
  )

  // Load Google Identity Services script
  useEffect(() => {
    if (typeof window === 'undefined' || window.google?.accounts?.id) {
      return
    }

    const existingScript = document.getElementById('google-gsi-client')
    if (!existingScript) {
      const script = document.createElement('script')
      script.id = 'google-gsi-client'
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.onload = () => {
        setGsiReady(true)
      }
      script.onerror = () => {
        setGsiReady(false)
      }
      document.head.appendChild(script)
    } else {
      existingScript.addEventListener('load', () => setGsiReady(true))
    }
  }, [])

  // Initialize and optionally render Google button
  useEffect(() => {
    if (!gsiReady || !window.google?.accounts?.id || !clientId) return

    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredentialResponse,
        cancel_on_tap_outside: true,
      })

      if (googleBtnRef.current) {
        googleBtnRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          width: 380,
        })

        const timer = setTimeout(() => {
          const iframe = googleBtnRef.current?.querySelector('iframe')
          if (iframe && iframe.offsetHeight > 20) {
            setIframeMounted(true)
          } else {
            setIframeMounted(false)
          }
        }, 500)
        return () => clearTimeout(timer)
      }
    } catch {
      // Fallback custom button will remain visible if renderButton is prevented
    }
  }, [gsiReady, clientId, text, handleCredentialResponse])

  // Custom trigger for standard Google OAuth redirect flow
  const handleCustomClick = async () => {
    setIsLoading(true)
    setErrorMessage(null)
    const redirectUri = `${window.location.origin}/auth/callback`
    const state = createOAuthState('google')

    try {
      if (clientId) {
        const authUrl =
          'https://accounts.google.com/o/oauth2/v2/auth?' +
          `client_id=${encodeURIComponent(clientId)}&` +
          `redirect_uri=${encodeURIComponent(redirectUri)}&` +
          'response_type=code&' +
          'scope=openid%20email%20profile&' +
          `state=${encodeURIComponent(state)}&` +
          'prompt=select_account'
        window.location.href = authUrl
        return
      }

      // Fallback: Fetch authorization URL from backend
      const response = await authApi.getGoogleAuthUrl(redirectUri)
      if (response?.url && response.client_id) {
        window.location.href = withOAuthState(response.url, state)
        return
      }

      const msg =
        'Google OAuth is not configured yet. Please set VITE_GOOGLE_CLIENT_ID or GOOGLE_CLIENT_ID in your environment.'
      setErrorMessage(msg)
      onError?.(msg)
    } catch (err) {
      const msg = extractErrorMessage(err)
      setErrorMessage(msg)
      onError?.(msg)
    }
    setIsLoading(false)
  }

  const getLabel = () => {
    if (text === 'signup_with') return 'Sign up with Google'
    if (text === 'signin_with') return 'Sign in with Google'
    return 'Continue with Google'
  }

  return (
    <div className={`w-full flex flex-col items-center gap-2 ${className}`}>
      {errorMessage && (
        <div className="w-full flex items-center gap-2 p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Render Google-rendered button if GSI initialized and successfully mounted */}
      <div
        ref={googleBtnRef}
        className={iframeMounted ? 'w-full flex justify-center [&>div]:w-full [&>div]:max-w-full' : 'hidden'}
      />

      {/* Fallback Custom Google Button (shows if GSI iframe not mounted or origin is rejected) */}
      {!iframeMounted && (
        <button
          type="button"
          onClick={handleCustomClick}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700/80 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 transition-all disabled:opacity-60 cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          )}
          <span>{getLabel()}</span>
        </button>
      )}
    </div>
  )
}
