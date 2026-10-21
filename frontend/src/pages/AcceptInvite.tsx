import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FolderGit2,
  Loader2,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import type { InvitationDetails } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/hooks/useAuth'

export const AcceptInvite: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuth()

  const token = searchParams.get('token') || ''

  const missingTokenError = !token
    ? 'No invitation token provided. Please check the link from your invitation email.'
    : null

  const [isLoading, setIsLoading] = useState(Boolean(token))
  const [invitation, setInvitation] = useState<InvitationDetails | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [isAccepting, setIsAccepting] = useState(false)
  const [acceptSuccess, setAcceptSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return

    let isMounted = true
    const validateToken = async () => {
      try {
        const details = await projectsApi.validateInvitation(token)
        if (isMounted) {
          setInvitation(details)
          setError(null)
        }
      } catch (err) {
        if (isMounted) {
          setError(extractErrorMessage(err))
          setInvitation(null)
        }
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    validateToken()
    return () => {
      isMounted = false
    }
  }, [token])

  const displayError = error || missingTokenError

  const handleAccept = async () => {
    if (!token) return
    setIsAccepting(true)
    setError(null)

    try {
      const res = await projectsApi.acceptInvitation(token)
      setAcceptSuccess(res.detail || 'Successfully joined project!')
      setTimeout(() => {
        navigate('/dashboard')
      }, 1500)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setIsAccepting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4 transition-colors">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 shadow-xl">
        {/* Header Icon */}
        <div className="flex items-center justify-center mb-6">
          <div className="h-16 w-16 rounded-2xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner">
            <FolderGit2 className="h-8 w-8" />
          </div>
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Project Invitation
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Collaborate on software development tasks with DevTrack
          </p>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-12 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600 dark:text-blue-400" />
            <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
              Validating invitation...
            </p>
          </div>
        )}

        {/* Error Banner */}
        {displayError && (
          <div role="alert" className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-300">
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Unable to accept invitation</p>
              <p className="mt-1 leading-snug text-xs text-red-700 dark:text-red-400">{displayError}</p>
            </div>
          </div>
        )}

        {/* Success Banner */}
        {acceptSuccess && (
          <div role="status" className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">Invitation accepted!</p>
              <p className="mt-1 leading-snug text-xs text-emerald-700 dark:text-emerald-400">
                {acceptSuccess} Redirecting to your dashboard...
              </p>
            </div>
          </div>
        )}

        {/* Loaded Valid Invitation Card */}
        {!isLoading && invitation && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Project
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-900/40 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {invitation.role}
                </span>
              </div>

              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {invitation.project_name}
                </h2>
                {invitation.project_description && (
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {invitation.project_description}
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Invited by <strong className="text-slate-700 dark:text-slate-200">{invitation.inviter_username}</strong></span>
                <span>Sent to: <strong className="text-slate-700 dark:text-slate-200">{invitation.email}</strong></span>
              </div>
            </div>

            {/* Actions based on Authentication Status */}
            {isAuthenticated ? (
              <div className="space-y-3">
                <div className="rounded-lg bg-blue-50/50 dark:bg-blue-950/20 p-3 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>
                    Logged in as <strong>{user?.username}</strong> ({user?.email})
                  </span>
                </div>

                <Button
                  onClick={handleAccept}
                  disabled={isAccepting || Boolean(acceptSuccess)}
                  className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium flex items-center justify-center gap-2"
                >
                  {isAccepting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Joining Project...
                    </>
                  ) : (
                    <>
                      Accept Invitation & Join Project
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                  To join this project, create your DevTrack account or log in.
                </p>

                <Link
                  to={`/register?invite_token=${encodeURIComponent(token)}&email=${encodeURIComponent(invitation.email)}`}
                  className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <UserPlus className="h-4 w-4" />
                  Create Account with {invitation.email}
                </Link>

                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200 dark:border-slate-800" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white dark:bg-slate-900 px-2 text-slate-400">Or</span>
                  </div>
                </div>

                <Link
                  to={`/login?redirect=${encodeURIComponent(`/accept-invite?token=${token}`)}`}
                  className="w-full h-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-750 font-medium text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <LogIn className="h-4 w-4" />
                  Log in to existing account
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Back Link */}
        <div className="mt-8 text-center border-t border-slate-100 dark:border-slate-800 pt-4">
          <Link
            to="/"
            className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
          >
            ← Back to DevTrack Home
          </Link>
        </div>
      </div>
    </div>
  )
}
