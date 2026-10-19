import React, { useState, useEffect } from 'react'
import { AlertCircle, CheckSquare, Loader2, X } from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { projectsApi } from '@/api/projects'
import { tasksApi } from '@/api/tasks'
import type { Project, ProjectMember, Task } from '@/api/types'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

interface CreateTaskModalProps {
  isOpen: boolean
  projects: Project[]
  selectedProjectId?: number
  onClose: () => void
  onTaskCreated: (task: Task) => void
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  projects,
  selectedProjectId,
  onClose,
  onTaskCreated,
}) => {
  // User manual selection override (null means use prop or default to first project)
  const [selectedId, setSelectedId] = useState<number | null>(null)

  // Derive active project ID cleanly
  const effectiveProjectId =
    (selectedId !== null && projects.some((p) => p.id === selectedId))
      ? selectedId
      : (selectedProjectId && projects.some((p) => p.id === selectedProjectId))
      ? selectedProjectId
      : (projects[0]?.id ?? 0)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'>('BACKLOG')
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM')
  const [assigneeId, setAssigneeId] = useState<number | ''>('')
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Fetch project members when project changes to populate assignee dropdown
  useEffect(() => {
    if (!effectiveProjectId) return

    let isMounted = true
    projectsApi.getMembers(effectiveProjectId)
      .then((data) => {
        if (isMounted) setMembers(data)
      })
      .catch(() => {
        if (isMounted) setMembers([])
      })

    return () => {
      isMounted = false
    }
  }, [effectiveProjectId])

  if (!isOpen) return null

  const handleClose = () => {
    if (isSubmitting) return
    setError(null)
    setTitle('')
    setDescription('')
    setAssigneeId('')
    setSelectedId(null)
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!effectiveProjectId) {
      setError('Please select a project. If you have not created one yet, create a project first.')
      return
    }

    const trimmed = title.trim()
    if (!trimmed) {
      setError('Please enter a task title.')
      return
    }

    setIsSubmitting(true)
    try {
      const task = await tasksApi.create({
        title: trimmed,
        description: description.trim(),
        project_id: effectiveProjectId,
        status,
        priority,
        assignee_id: assigneeId === '' ? null : Number(assigneeId),
      })
      onTaskCreated(task)
      handleClose()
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

      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl transition-all border border-slate-100 dark:border-slate-800">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Create New Task</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Track and assign actionable items</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-800 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
            <div className="flex-1 leading-snug">{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="task-project-select" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Project *</label>
            <select
              id="task-project-select"
              value={effectiveProjectId || ''}
              onChange={(e) => {
                setSelectedId(Number(e.target.value))
                setAssigneeId('')
              }}
              disabled={isSubmitting || projects.length === 0}
              className="flex h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60 cursor-pointer"
            >
              {projects.length === 0 ? (
                <option value="">No projects available (Create a project first)</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <Input
            label="Task Title *"
            id="task-title"
            placeholder="e.g. Implement OAuth Flow, Fix CSS grid on mobile"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isSubmitting}
            required
            autoFocus
          />

          <div className="space-y-1.5">
            <label htmlFor="task-description" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Description</label>
            <textarea
              id="task-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Task specifications, context, or acceptance criteria..."
              disabled={isSubmitting}
              className="flex w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="task-status-select" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Status</label>
              <select
                id="task-status-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE')}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="BACKLOG">Backlog</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="REVIEW">Review</option>
                <option value="DONE">Done</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="task-priority-select" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Priority</label>
              <select
                id="task-priority-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="task-assignee-select" className="block text-sm font-medium text-slate-700 dark:text-slate-300">Assignee</label>
              <select
                id="task-assignee-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value === '' ? '' : Number(e.target.value))}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.user.id}>
                    {m.user.username} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !title.trim()} className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer">
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating...
                </span>
              ) : (
                'Create Task'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
