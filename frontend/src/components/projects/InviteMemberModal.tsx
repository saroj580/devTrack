import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Mail,
  RefreshCw,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import type { Project, ProjectInvitation, ProjectMember } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { copyToClipboard } from '@/utils/branch'

interface InviteMemberModalProps {
  isOpen: boolean
  projects: Project[]
  selectedProjectId?: number
  onClose: () => void
  onMemberInvited: (projectId: number, member: ProjectMember) => void
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  isOpen,
  projects,
  selectedProjectId,
  onClose,
  onMemberInvited,
}) => {
  const [activeTab, setActiveTab] = useState<'invite' | 'pending'>('invite')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [role, setRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  // Shown when an invitation was saved but its email could not be delivered
  const [undelivered, setUndelivered] = useState<{ message: string; link: string } | null>(null)
  const [linkCopied, setLinkCopied] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Pending invitations state
  const [pendingInvitations, setPendingInvitations] = useState<ProjectInvitation[]>([])
  const [isLoadingPending, setIsLoadingPending] = useState(false)
  const [resendingId, setResendingId] = useState<number | null>(null)
  const [revokingId, setRevokingId] = useState<number | null>(null)

  // Derive active project ID cleanly
  const effectiveProjectId =
    (selectedId !== null && projects.some((p) => p.id === selectedId))
      ? selectedId
      : (selectedProjectId || (projects[0]?.id ?? 0))

  const selectedProject = projects.find((p) => p.id === effectiveProjectId)

  // Load pending invitations
  const refreshPendingInvitations = useCallback(async (projId: number) => {
    if (!projId) return
    setIsLoadingPending(true)
    try {
      const data = await projectsApi.getInvitations(projId)
      setPendingInvitations(data)
    } catch {
      setPendingInvitations([])
    } finally {
      setIsLoadingPending(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen || !effectiveProjectId) return
    let ignore = false
    const fetchInvites = async () => {
      try {
        const data = await projectsApi.getInvitations(effectiveProjectId)
        if (!ignore) {
          setPendingInvitations(data)
          setIsLoadingPending(false)
        }
      } catch {
        if (!ignore) {
          setPendingInvitations([])
          setIsLoadingPending(false)
        }
      }
    }

    fetchInvites()
    return () => {
      ignore = true
    }
  }, [isOpen, effectiveProjectId])

  if (!isOpen) return null

  const handleClose = () => {
    if (isSubmitting) return
    setError(null)
    setSuccess(null)
    setUsernameOrEmail('')
    setActiveTab('invite')
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setUndelivered(null)

    if (!effectiveProjectId) {
      setError('Please select a project. If you have not created one, create a project first.')
      return
    }

    const trimmed = usernameOrEmail.trim()
    if (!trimmed) {
      setError('Please provide a username or email.')
      return
    }

    setIsSubmitting(true)
    try {
      const res = await projectsApi.inviteMember(effectiveProjectId, {
        username_or_email: trimmed,
        role,
      })
      if (res.status === 'invited' && res.email_sent === false && res.invite_link) {
        setUndelivered({ message: res.message || 'The invitation email could not be sent.', link: res.invite_link })
        setLinkCopied(false)
        refreshPendingInvitations(effectiveProjectId)
      } else if (res.status === 'invited') {
        setSuccess(
          res.message ||
            `Invitation email sent to ${res.email}! A 7-day invite link has been dispatched.`
        )
        // Refresh pending invitations
        refreshPendingInvitations(effectiveProjectId)
      } else {
        const username = res.user?.username || res.member?.user?.username || trimmed
        setSuccess(res.message || `Successfully added ${username} as ${role.toLowerCase()}!`)
        if (res.user) {
          onMemberInvited(effectiveProjectId, res as unknown as ProjectMember)
        } else if (res.member) {
          onMemberInvited(effectiveProjectId, res.member)
        }
      }
      setUsernameOrEmail('')
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResend = async (invitationId: number, email: string) => {
    setResendingId(invitationId)
    setError(null)
    setSuccess(null)
    setUndelivered(null)
    try {
      const res = await projectsApi.resendInvitation(effectiveProjectId, invitationId)
      if (res.email_sent === false && res.invite_link) {
        setUndelivered({ message: res.detail, link: res.invite_link })
        setLinkCopied(false)
      } else {
        setSuccess(res.detail || `Invitation email resent to ${email}!`)
      }
      refreshPendingInvitations(effectiveProjectId)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setResendingId(null)
    }
  }

  const handleRevoke = async (invitationId: number, email: string) => {
    setRevokingId(invitationId)
    setError(null)
    try {
      await projectsApi.revokeInvitation(effectiveProjectId, invitationId)
      setPendingInvitations((prev) => prev.filter((i) => i.id !== invitationId))
      setSuccess(`Invitation for ${email} has been revoked.`)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl transition-all border border-slate-100 dark:border-slate-800">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Team Collaboration</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedProject ? selectedProject.name : 'Select a project to invite collaborators'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Project Selector (if multiple projects) */}
        {projects.length > 1 && (
          <div className="mt-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Target Project
            </label>
            <select
              value={effectiveProjectId}
              onChange={(e) => {
                const newId = Number(e.target.value)
                setSelectedId(newId)
                refreshPendingInvitations(newId)
              }}
              disabled={isSubmitting}
              className="flex h-9 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.is_owner ? '(Owner)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mt-4 flex border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveTab('invite')
              setError(null)
              setSuccess(null)
              setUndelivered(null)
            }}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'invite'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
            }`}
          >
            Invite Member
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('pending')
              setError(null)
              setSuccess(null)
              setUndelivered(null)
              if (effectiveProjectId) refreshPendingInvitations(effectiveProjectId)
            }}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'pending'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
            }`}
          >
            <span>Pending Invitations</span>
            {pendingInvitations.length > 0 && (
              <span className="rounded-full bg-amber-100 dark:bg-amber-900/60 px-1.5 py-0.2 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                {pendingInvitations.length}
              </span>
            )}
          </button>
        </div>

        {/* Feedback alerts */}
        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
            <div className="flex-1 leading-snug">{error}</div>
          </div>
        )}

        {undelivered && (
          <div role="alert" className="mt-4 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="flex-1 leading-snug">{undelivered.message}</div>
            </div>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={undelivered.link}
                aria-label="Invite link"
                onFocus={(e) => e.target.select()}
                className="flex-1 min-w-0 rounded-md border border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-[11px] text-slate-700 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={async () => setLinkCopied(await copyToClipboard(undelivered.link))}
                className="flex items-center gap-1 rounded-md bg-amber-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                {linkCopied ? 'Copied!' : 'Copy link'}
              </button>
            </div>
          </div>
        )}

        {success && (
          <div role="status" className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <div className="flex-1 leading-snug">{success}</div>
          </div>
        )}

        {/* TAB 1: INVITE MEMBER FORM */}
        {activeTab === 'invite' && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <Input
                label="Username or Email *"
                id="invite-username"
                placeholder="e.g. saroj or developer@example.com"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                disabled={isSubmitting}
                required
                autoFocus
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                If the email is unregistered, DevTrack will dispatch a 7-day invitation link allowing them to create an account and join automatically.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Role</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('MEMBER')}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all cursor-pointer ${
                    role === 'MEMBER'
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-500'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Member (View & edit tasks)
                </button>
                <button
                  type="button"
                  onClick={() => setRole('ADMIN')}
                  className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all cursor-pointer ${
                    role === 'ADMIN'
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-500'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Admin (Manage project & members)
                </button>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || !usernameOrEmail.trim()} className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
                  </span>
                ) : (
                  'Send Invitation'
                )}
              </Button>
            </div>
          </form>
        )}

        {/* TAB 2: PENDING INVITATIONS LIST */}
        {activeTab === 'pending' && (
          <div className="mt-4 space-y-3">
            {isLoadingPending ? (
              <div className="py-8 flex flex-col items-center justify-center space-y-2 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                <span className="text-xs">Loading pending invitations...</span>
              </div>
            ) : pendingInvitations.length === 0 ? (
              <div className="py-10 text-center space-y-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
                <Clock className="h-7 w-7 text-slate-400 mx-auto" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No pending invitations
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  All invited collaborators have joined or no invitations have been sent yet.
                </p>
                <div className="pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveTab('invite')}
                    className="text-xs"
                  >
                    Invite Someone Now
                  </Button>
                </div>
              </div>
            ) : (
              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {pendingInvitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 shrink-0 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate block">
                          {inv.email}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Role: <strong className="text-slate-700 dark:text-slate-300">{inv.role}</strong> • Expires:{' '}
                          {new Date(inv.expires_at).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <button
                        type="button"
                        onClick={() => handleResend(inv.id, inv.email)}
                        disabled={resendingId === inv.id}
                        title="Resend invitation email"
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        {resendingId === inv.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                        )}
                        Resend
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRevoke(inv.id, inv.email)}
                        disabled={revokingId === inv.id}
                        title="Revoke invitation"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <Button type="button" variant="outline" onClick={handleClose}>
                Done
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
