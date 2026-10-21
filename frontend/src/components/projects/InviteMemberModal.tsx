import React, { useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2, UserPlus, X } from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import type { Project, ProjectMember } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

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
  // User manual selection override (null means use prop or default to first project)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [role, setRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Derive active project ID cleanly without useEffect
  const effectiveProjectId =
    (selectedId !== null && projects.some((p) => p.id === selectedId))
      ? selectedId
      : (selectedProjectId || (projects[0]?.id ?? 0))

  if (!isOpen) return null

  const handleClose = () => {
    if (isSubmitting) return
    setError(null)
    setSuccess(null)
    setUsernameOrEmail('')
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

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
      if (res.status === 'invited') {
        setSuccess(res.message || `Invitation email sent to ${res.email}! They can join via the link.`)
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
      setTimeout(() => {
        handleClose()
      }, 1500)
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setIsSubmitting(false)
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

      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl transition-all">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Invite Team Member</h3>
              <p className="text-xs text-slate-500">Collaborate with other developers on projects</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
            <div className="flex-1 leading-snug">{error}</div>
          </div>
        )}

        {success && (
          <div role="status" className="mt-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <div className="flex-1 leading-snug">{success}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Project</label>
            <select
              value={effectiveProjectId}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              disabled={isSubmitting}
              className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.is_owner ? '(Owner)' : ''}
                </option>
              ))}
            </select>
          </div>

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
            <p className="mt-1 text-xs text-slate-500">
              Enter an existing username or any email address. If they don&apos;t have an account yet, an invitation link will be sent to their email.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Role</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('MEMBER')}
                className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                  role === 'MEMBER'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Member (Can view & take tasks)
              </button>
              <button
                type="button"
                onClick={() => setRole('ADMIN')}
                className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                  role === 'ADMIN'
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Admin (Can manage project)
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !usernameOrEmail.trim()} className="bg-blue-600 hover:bg-blue-700 text-white">
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </span>
              ) : (
                'Invite / Add Member'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
