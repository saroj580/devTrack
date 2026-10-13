import React, { useState } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'
import { authApi } from '@/api/auth'
import { extractErrorMessage } from '@/api/client'

interface GitHubLoginButtonProps {
  text?: 'signin_with' | 'signup_with' | 'continue_with'
  className?: string
  onError?: (err: string) => void
}

export const GitHubLoginButton: React.FC<GitHubLoginButtonProps> = ({
  text = 'continue_with',
  className = '',
  onError,
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleGitHubClick = async () => {
    setIsLoading(true)
    setErrorMessage(null)

    try {
      // Check if client-side public client ID is configured
      const clientEnvId = import.meta.env.VITE_GITHUB_CLIENT_ID
      const origin =
        window.location.hostname === '127.0.0.1'
          ? `http://localhost:${window.location.port || '5173'}`
          : window.location.origin
      const redirectUri =
        import.meta.env.VITE_GITHUB_CALLBACK_URL || `${origin}/auth/callback`

      if (clientEnvId) {
        const authUrl =
          'https://github.com/login/oauth/authorize?' +
          `client_id=${encodeURIComponent(clientEnvId)}&` +
          `redirect_uri=${encodeURIComponent(redirectUri)}&` +
          'scope=read%3Auser%20user%3Aemail&' +
          'allow_signup=true'
        window.location.href = authUrl
        return
      }

      // Fallback: Fetch authorization URL from backend
      const response = await authApi.getGitHubAuthUrl()
      if (response?.url && response.client_id) {
        window.location.href = response.url
      } else {
        const msg =
          'GitHub OAuth is not configured on the server yet. Please add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to your environment.'
        setErrorMessage(msg)
        onError?.(msg)
      }
    } catch (err) {
      const msg = extractErrorMessage(err)
      setErrorMessage(msg)
      onError?.(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const getLabel = () => {
    if (text === 'signup_with') return 'Sign up with GitHub'
    if (text === 'signin_with') return 'Sign in with GitHub'
    return 'Continue with GitHub'
  }

  return (
    <div className={`w-full flex flex-col items-center gap-2 ${className}`}>
      {errorMessage && (
        <div className="w-full flex items-center gap-2 p-2.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGitHubClick}
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700/80 focus:outline-hidden focus:ring-2 focus:ring-slate-500/20 transition-all disabled:opacity-60 cursor-pointer"
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-slate-600 dark:text-slate-300" />
        ) : (
          <svg
            className="h-4 w-4 fill-current text-slate-900 dark:text-white"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
            />
          </svg>
        )}
        <span>{getLabel()}</span>
      </button>
    </div>
  )
}
