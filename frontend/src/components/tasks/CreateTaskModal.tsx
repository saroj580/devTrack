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
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'>('BACKLOG')
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM')
  const [assigneeId, setAssigneeId] = useState<number | ''>('')
  const [dueDate, setDueDate] = useState('')
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Derive active project ID dynamically from user selection, selected prop, or first available project
  const activeProjectId =
    (selectedId !== null && projects.some((p) => p.id === selectedId) ? selectedId : null) ??
    (selectedProjectId && projects.some((p) => p.id === selectedProjectId) ? selectedProjectId : null) ??
    projects[0]?.id ??
    0

  // Fetch project members when active project changes to populate assignee dropdown
  useEffect(() => {
    if (!activeProjectId) {
      return
    }

    let isMounted = true
    projectsApi.getMembers(activeProjectId)
      .then((data) => {
        if (isMounted) setMembers(data)
      })
      .catch(() => {
        if (isMounted) setMembers([])
      })

    return () => {
      isMounted = false
    }
  }, [activeProjectId])

  if (!isOpen) return null

  const handleClose = () => {
    if (isSubmitting) return
    setError(null)
    setTitle('')
    setDescription('')
    setAssigneeId('')
    setDueDate('')
    setSelectedId(null)
    setMembers([])
    onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!activeProjectId) {
      setError('Please select a project.')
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
        project_id: activeProjectId,
        status,
        priority,
        assignee_id: assigneeId === '' ? null : Number(assigneeId),
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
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

      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl transition-all">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Create New Task</h3>
              <p className="text-xs text-slate-500">Track and assign actionable items</p>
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Project *</label>
            <select
              value={activeProjectId}
              onChange={(e) => {
                setSelectedId(Number(e.target.value))
                setAssigneeId('')
              }}
              disabled={isSubmitting || projects.length === 0}
              className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {projects.length === 0 ? (
                <option value={0} disabled>
                  No projects available
                </option>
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
            <label className="block text-sm font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Task specifications, context, or acceptance criteria..."
              disabled={isSubmitting}
              className="flex w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE')}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="BACKLOG">Backlog</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="REVIEW">Review</option>
                <option value="DONE">Done</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Assignee</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value === '' ? '' : Number(e.target.value))}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.user.id}>
                    {m.user.username} ({m.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isSubmitting}
                className="flex h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || !title.trim()} className="bg-emerald-600 hover:bg-emerald-700 text-white">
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
