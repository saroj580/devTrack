import React, { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  Mail,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import type { Project, ProjectInvitation, ProjectMember, User } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { copyToClipboard } from '@/utils/branch'

interface ProjectTeamCardProps {
  project: Project
  currentUser: User | null
  onInviteClick: (projectId: number) => void
  onMemberCountChange?: (projectId: number, newCount: number) => void
  onOpenConfirmDialog: (config: {
    title: string
    message: React.ReactNode
    confirmText?: string
    cancelText?: string
    onConfirm: () => Promise<void> | void
  }) => void
}

export const ProjectTeamCard: React.FC<ProjectTeamCardProps> = ({
  project,
  currentUser,
  onInviteClick,
  onMemberCountChange,
  onOpenConfirmDialog,
}) => {
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [invitations, setInvitations] = useState<ProjectInvitation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [resendingId, setResendingId] = useState<number | null>(null)
  const [revokingId, setRevokingId] = useState<number | null>(null)

  const isOwner = project.is_owner || project.owner.id === currentUser?.id
  // Owners and ADMIN members share full management rights
  const canManage = isOwner || Boolean(project.can_manage)

  // Load members and invitations
  const refreshData = useCallback(async () => {
    setIsLoading(true)
    try {
      const [membersData, invitesData] = await Promise.all([
        projectsApi.getMembers(project.id).catch(() => []),
        canManage ? projectsApi.getInvitations(project.id).catch(() => []) : Promise.resolve([]),
      ])
      setMembers(membersData)
      setInvitations(invitesData)
      if (onMemberCountChange && membersData.length > 0) {
        onMemberCountChange(project.id, membersData.length)
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: extractErrorMessage(err),
      })
    } finally {
      setIsLoading(false)
    }
  }, [project.id, canManage, onMemberCountChange])

  useEffect(() => {
    let ignore = false
    const fetchData = async () => {
      try {
        const [membersData, invitesData] = await Promise.all([
          projectsApi.getMembers(project.id).catch(() => []),
          canManage ? projectsApi.getInvitations(project.id).catch(() => []) : Promise.resolve([]),
        ])
        if (!ignore) {
          setMembers(membersData)
          setInvitations(invitesData)
          setIsLoading(false)
          if (onMemberCountChange && membersData.length > 0) {
            onMemberCountChange(project.id, membersData.length)
          }
        }
      } catch (err) {
        if (!ignore) {
          setActionFeedback({
            type: 'error',
            text: extractErrorMessage(err),
          })
          setIsLoading(false)
        }
      }
    }

    fetchData()
    return () => {
      ignore = true
    }
  }, [project.id, canManage, onMemberCountChange])

  // Clear feedback after 4 seconds
  useEffect(() => {
    if (!actionFeedback) return
    const timer = setTimeout(() => setActionFeedback(null), 4000)
    return () => clearTimeout(timer)
  }, [actionFeedback])

  // Resend invitation email
  const handleResend = async (invitation: ProjectInvitation) => {
    setResendingId(invitation.id)
    setActionFeedback(null)
    try {
      const res = await projectsApi.resendInvitation(project.id, invitation.id)
      if (res.email_sent === false && res.invite_link) {
        // Email delivery failed: hand the inviter the link to share themselves
        const copied = await copyToClipboard(res.invite_link)
        setActionFeedback({
          type: 'error',
          text: `${res.detail}${copied ? ' The invite link was copied to your clipboard.' : ` Link: ${res.invite_link}`}`,
        })
      } else {
        setActionFeedback({
          type: 'success',
          text: res.detail || `Invitation resent to ${invitation.email}`,
        })
      }
      await refreshData()
    } catch (err) {
      setActionFeedback({
        type: 'error',
        text: extractErrorMessage(err),
      })
    } finally {
      setResendingId(null)
    }
  }

  // Revoke invitation
  const handleRevoke = (invitation: ProjectInvitation) => {
    onOpenConfirmDialog({
      title: 'Revoke Invitation',
      message: (
        <span>
          Are you sure you want to revoke the invitation sent to{' '}
          <strong className="font-semibold text-slate-900 dark:text-white">{invitation.email}</strong>?
          They will no longer be able to use the link to join.
        </span>
      ),
      confirmText: 'Yes, Revoke',
      cancelText: 'Cancel',
      onConfirm: async () => {
        setRevokingId(invitation.id)
        try {
          await projectsApi.revokeInvitation(project.id, invitation.id)
          setInvitations((prev) => prev.filter((i) => i.id !== invitation.id))
          setActionFeedback({
            type: 'success',
            text: `Invitation for ${invitation.email} has been revoked.`,
          })
        } catch (err) {
          setActionFeedback({
            type: 'error',
            text: extractErrorMessage(err),
          })
        } finally {
          setRevokingId(null)
        }
      },
    })
  }

  // Remove member
  const handleRemoveMember = (member: ProjectMember) => {
    onOpenConfirmDialog({
      title: 'Remove Team Member',
      message: (
        <span>
          Are you sure you want to remove{' '}
          <strong className="font-semibold text-slate-900 dark:text-white">{member.user.username}</strong>{' '}
          from <strong className="font-semibold text-slate-900 dark:text-white">{project.name}</strong>?
          They will lose access to all tasks in this project.
        </span>
      ),
      confirmText: 'Yes, Remove',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await projectsApi.removeMember(project.id, member.user.id)
          setMembers((prev) => prev.filter((m) => m.id !== member.id))
          if (onMemberCountChange) {
            onMemberCountChange(project.id, Math.max(members.length - 1, 1))
          }
          setActionFeedback({
            type: 'success',
            text: `Removed ${member.user.username} from ${project.name}.`,
          })
        } catch (err) {
          setActionFeedback({
            type: 'error',
            text: extractErrorMessage(err),
          })
        }
      },
    })
  }

  return (
    <Card className="p-6 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col justify-between shadow-xs">
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-base text-slate-900 dark:text-white">{project.name}</h4>
              {isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/50">
                  <Crown className="h-2.5 w-2.5" />
                  You Own This
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Created by {project.owner.username} • {members.length || project.members_count} active member(s)
            </p>
          </div>

          {canManage && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onInviteClick(project.id)}
              className="text-xs gap-1.5 border-slate-200 dark:border-slate-700 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Invite Member
            </Button>
          )}
        </div>

        {/* Feedback alert */}
        {actionFeedback && (
          <div
            role="alert"
            className={`mt-4 flex items-center gap-2 rounded-xl p-3 text-xs ${
              actionFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                : 'bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
            }`}
          >
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span className="font-medium flex-1">{actionFeedback.text}</span>
          </div>
        )}

        {/* Members List */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
            <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <Users className="h-3.5 w-3.5" />
              Team Members ({members.length || 1})
            </span>
            {isLoading && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
          </div>

          {/* Fallback if members haven't loaded yet */}
          {members.length === 0 && !isLoading ? (
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-[10px]">
                  {project.owner.username.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{project.owner.username}</span>
                  <span className="block text-[10px] text-slate-400">{project.owner.email}</span>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                OWNER
              </span>
            </div>
          ) : (
            members.map((m) => {
              const isProjectOwner = m.user.id === project.owner.id
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800/80 text-xs transition-colors hover:bg-slate-100/60 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-7 w-7 shrink-0 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold flex items-center justify-center text-[10px] shadow-2xs">
                      {m.user.username.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {m.user.username}
                        </span>
                        {m.user.id === currentUser?.id && (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">(You)</span>
                        )}
                      </div>
                      <span className="block text-[11px] text-slate-400 dark:text-slate-500 truncate">
                        {m.user.email}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isProjectOwner
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                          : m.role === 'ADMIN'
                          ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {isProjectOwner ? 'OWNER' : m.role}
                    </span>

                    {canManage && !isProjectOwner && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m)}
                        title="Remove member from project"
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Pending Invitations Section (Owners / Admins) */}
        {canManage && invitations.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
              <span className="flex items-center gap-1.5 uppercase tracking-wider text-[11px] text-amber-600 dark:text-amber-400 font-bold">
                <Clock className="h-3.5 w-3.5" />
                Pending Invitations ({invitations.length})
              </span>
            </div>

            <div className="space-y-2">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-7 w-7 shrink-0 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                      <Mail className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                        {inv.email}
                      </span>
                      <span className="text-[10px] text-amber-700 dark:text-amber-400 flex items-center gap-1">
                        Role: {inv.role.toLowerCase()} • 7-day invite
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    <button
                      type="button"
                      onClick={() => handleResend(inv)}
                      disabled={resendingId === inv.id}
                      title="Resend invitation email"
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {resendingId === inv.id ? (
                        <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                      ) : (
                        <RefreshCw className="h-3 w-3 text-slate-500" />
                      )}
                      Resend
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRevoke(inv)}
                      disabled={revokingId === inv.id}
                      title="Revoke invitation"
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
