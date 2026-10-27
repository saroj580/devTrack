import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Copy,
  Folder,
  GitBranch,
  History,
  Loader2,
  MessageSquare,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { commentsApi } from '@/api/comments'
import { tasksApi } from '@/api/tasks'
import type { Comment, Task } from '@/api/types'
import { ActivityTimeline } from '@/components/tasks/ActivityTimeline'
import { SubtaskChecklist } from '@/components/tasks/SubtaskChecklist'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useAuth } from '@/hooks/useAuth'
import {
  copyToClipboard,
  generateBranchName,
  generateCheckoutCommand,
} from '@/utils/branch'
import { getTaskUrgency, toDateInputValue } from '@/utils/date'

interface TaskDetailModalProps {
  isOpen: boolean
  task: Task | null
  onClose: () => void
  onTaskUpdated: (updatedTask: Task) => void
  onTaskDeleted: (taskId: number) => void
  /** Checklist progress changed; lets the board refresh its counters */
  onChecklistChange?: (taskId: number, completed: number, total: number) => void
}

const STATUS_OPTIONS: Array<{ value: Task['status']; label: string; color: string }> = [
  { value: 'BACKLOG', label: 'Backlog', color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  { value: 'IN_PROGRESS', label: 'In Progress', color: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300' },
  { value: 'REVIEW', label: 'Review', color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' },
  { value: 'DONE', label: 'Done', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
]

const PRIORITY_OPTIONS: Array<{ value: Task['priority']; label: string; color: string }> = [
  { value: 'LOW', label: 'Low', color: 'text-slate-600 bg-slate-50 dark:bg-slate-800 dark:text-slate-300' },
  { value: 'MEDIUM', label: 'Medium', color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300' },
  { value: 'HIGH', label: 'High', color: 'text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-300' },
]

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  isOpen,
  task,
  onClose,
  onTaskUpdated,
  onTaskDeleted,
  onChecklistChange,
}) => {
  const { user: currentUser } = useAuth()

  // Comments state
  const [comments, setComments] = useState<Comment[]>([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [isPostingComment, setIsPostingComment] = useState(false)
  const [commentError, setCommentError] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'comments' | 'activity'>('comments')

  // Task edit state - derived without cascading effects
  const [selectedStatus, setSelectedStatus] = useState<Task['status'] | null>(null)
  const [selectedPriority, setSelectedPriority] = useState<Task['priority'] | null>(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [isUpdatingDueDate, setIsUpdatingDueDate] = useState(false)
  const [isDeletingTask, setIsDeletingTask] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [commentToDelete, setCommentToDelete] = useState<number | null>(null)
  const [isDeletingComment, setIsDeletingComment] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [copiedBranch, setCopiedBranch] = useState(false)

  const activeStatus = selectedStatus ?? task?.status ?? 'BACKLOG'
  const activePriority = selectedPriority ?? task?.priority ?? 'MEDIUM'

  // Fetch comments when modal opens for task
  useEffect(() => {
    if (!isOpen || !task) return

    let isMounted = true
    const fetchComments = async () => {
      setCommentsLoading(true)
      try {
        const data = await commentsApi.getByTask(task.id)
        if (isMounted) {
          setComments(data)
        }
      } catch {
        // Soft fail on comments retrieval
      } finally {
        if (isMounted) {
          setCommentsLoading(false)
        }
      }
    }

    fetchComments()
    return () => {
      isMounted = false
    }
  }, [isOpen, task])

  if (!isOpen || !task) return null

  const taskKey = task.task_key || `DT-${task.id}`
  const branchName =
    task.branch_name || generateBranchName(taskKey, task.title)
  const checkoutCmd = generateCheckoutCommand(branchName)

  const handleCopyBranch = async () => {
    if (!checkoutCmd) return
    const success = await copyToClipboard(checkoutCmd)
    if (success) {
      setCopiedBranch(true)
      setTimeout(() => setCopiedBranch(false), 2500)
    }
  }

  const handleStatusChange = async (newStatus: Task['status']) => {
    setSelectedStatus(newStatus)
    setIsUpdatingStatus(true)
    setErrorMessage(null)

    try {
      const updated = await tasksApi.update(task.id, { status: newStatus })
      onTaskUpdated(updated)
    } catch (err) {
      setSelectedStatus(task.status)
      setErrorMessage(extractErrorMessage(err))
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const handlePriorityChange = async (newPriority: Task['priority']) => {
    setSelectedPriority(newPriority)
    setErrorMessage(null)

    try {
      const updated = await tasksApi.update(task.id, { priority: newPriority })
      onTaskUpdated(updated)
    } catch (err) {
      setSelectedPriority(task.priority)
      setErrorMessage(extractErrorMessage(err))
    }
  }

  const handleDueDateChange = async (dateValue: string) => {
    setIsUpdatingDueDate(true)
    setErrorMessage(null)
    const isoValue = dateValue ? new Date(dateValue).toISOString() : null
    try {
      const updated = await tasksApi.update(task.id, { due_date: isoValue })
      onTaskUpdated(updated)
    } catch (err) {
      setErrorMessage(extractErrorMessage(err))
    } finally {
      setIsUpdatingDueDate(false)
    }
  }

  const handleConfirmDeleteTask = async () => {
    if (!task) return
    setIsDeletingTask(true)
    setErrorMessage(null)

    try {
      await tasksApi.delete(task.id)
      setShowDeleteConfirm(false)
      onTaskDeleted(task.id)
      onClose()
    } catch (err) {
      setErrorMessage(extractErrorMessage(err))
    } finally {
      setIsDeletingTask(false)
    }
  }

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault()
    const content = newComment.trim()
    if (!content) return

    setIsPostingComment(true)
    setCommentError(null)

    try {
      const created = await commentsApi.create({
        task_id: task.id,
        content,
      })
      setComments((prev) => [...prev, created])
      setNewComment('')
    } catch (err) {
      setCommentError(extractErrorMessage(err))
    } finally {
      setIsPostingComment(false)
    }
  }

  const handleConfirmDeleteComment = async () => {
    if (!commentToDelete) return
    setIsDeletingComment(true)
    try {
      await commentsApi.delete(commentToDelete)
      setComments((prev) => prev.filter((c) => c.id !== commentToDelete))
      setCommentToDelete(null)
    } catch (err) {
      setCommentError(extractErrorMessage(err))
    } finally {
      setIsDeletingComment(false)
    }
  }

  const formatTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-100 dark:border-slate-800 transition-all my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1.5 flex-1 pr-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 shadow-2xs">
                {taskKey}
              </span>
              <span className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Folder className="h-3.5 w-3.5" />
                {task.project.name}
              </span>
              <span>•</span>
              {/* Quick Status Selector */}
              <select
                value={activeStatus}
                onChange={(e) => handleStatusChange(e.target.value as Task['status'])}
                disabled={isUpdatingStatus}
                className="text-xs font-bold uppercase rounded-md px-2 py-0.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-hidden"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Priority Selector */}
              <select
                value={activePriority}
                onChange={(e) => handlePriorityChange(e.target.value as Task['priority'])}
                className="text-xs font-bold rounded-md px-2 py-0.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-hidden"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} Priority
                  </option>
                ))}
              </select>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1">
              {task.title}
            </h3>

            {/* Git Branch Action Bar */}
            <div className="flex items-center gap-2 mt-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 text-xs">
              <GitBranch className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span
                className="text-slate-600 dark:text-slate-300 font-mono text-[11px] truncate flex-1 select-all"
                title={`Git Branch: ${branchName}`}
              >
                {branchName}
              </span>
              <button
                type="button"
                onClick={handleCopyBranch}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium text-xs transition-all cursor-pointer shadow-2xs shrink-0 ${
                  copiedBranch
                    ? 'bg-emerald-600 text-white dark:bg-emerald-600 dark:text-white ring-2 ring-emerald-500/30'
                    : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-600 border border-slate-200 dark:border-slate-600'
                }`}
                title={`Copy command: ${checkoutCmd}`}
              >
                {copiedBranch ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-white" />
                    <span>Copied command!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Branch</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isDeletingTask}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
              title="Delete Task"
            >
              {isDeletingTask ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Global Error Banner */}
        {errorMessage && (
          <div role="alert" className="mt-3 flex items-center gap-2 p-3 text-xs text-red-700 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto space-y-6 pt-4 pr-1">
          {/* Description */}
          <div className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Description</h4>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 p-4 border border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {task.description || <span className="italic text-slate-400">No description provided for this task.</span>}
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <span className="text-slate-400 block font-medium">Assignee</span>
              <div className="flex items-center gap-1.5 mt-1 font-semibold text-slate-800 dark:text-slate-200">
                <User className="h-3.5 w-3.5 text-blue-600" />
                <span>{task.assignee ? task.assignee.username : 'Unassigned'}</span>
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium">Created By</span>
              <div className="flex items-center gap-1.5 mt-1 font-semibold text-slate-800 dark:text-slate-200">
                <span>{task.creator ? task.creator.username : 'Admin'}</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400 flex items-center gap-1 font-medium">
                  <Calendar className="h-3.5 w-3.5" />
                  Due Date
                </span>
                {task.due_date &&
                  (() => {
                    const urgency = getTaskUrgency(task.due_date, task.status)
                    if (!urgency) return null
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${urgency.badgeClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${urgency.dotClass}`} />
                        <span>{urgency.label}</span>
                      </span>
                    )
                  })()}
              </div>
              <div className="mt-1">
                <input
                  type="date"
                  value={toDateInputValue(task.due_date)}
                  onChange={(e) => handleDueDateChange(e.target.value)}
                  disabled={isUpdatingDueDate}
                  className="w-full text-xs font-semibold rounded-md px-2 py-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-hidden"
                  title="Update Task Due Date"
                />
              </div>
            </div>

            <div>
              <span className="text-slate-400 block font-medium">Created</span>
              <div className="flex items-center gap-1.5 mt-1 font-semibold text-slate-800 dark:text-slate-200">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <span>{new Date(task.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Subtasks & Acceptance Criteria Checklist (Issue #24) */}
          <SubtaskChecklist
            taskId={task.id}
            onProgressChange={(completed, total) => onChecklistChange?.(task.id, completed, total)}
          />

          {/* Comment Thread (Issue #9) & Activity Timeline (Issue #26) */}
          <div className="space-y-3 pt-2">
            <div role="tablist" className="flex items-center gap-1 border-b border-slate-100 dark:border-slate-800">
              {([
                { id: 'comments', label: `Discussion (${comments.length})`, Icon: MessageSquare },
                { id: 'activity', label: 'Activity', Icon: History },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={detailTab === id}
                  onClick={() => setDetailTab(id)}
                  className={`-mb-px flex items-center gap-1.5 border-b-2 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    detailTab === id
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            {detailTab === 'activity' ? (
              <ActivityTimeline
                taskId={task.id}
                refreshKey={`${task.updated_at}:${comments.length}`}
              />
            ) : (
            <>
            {commentError && (
              <div className="flex items-center gap-2 p-2.5 text-xs text-red-700 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{commentError}</span>
              </div>
            )}

            {/* List of comments */}
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {commentsLoading ? (
                <div className="flex items-center justify-center py-6 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" />
                  <span className="text-xs">Loading comments...</span>
                </div>
              ) : comments.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No comments yet. Start the conversation below!
                </div>
              ) : (
                comments.map((c) => {
                  const isAuthor = currentUser?.id === c.author.id
                  return (
                    <div
                      key={c.id}
                      className="group p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200 flex items-center justify-center text-[10px] font-bold">
                            {c.author.username.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {c.author.username}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatTime(c.created_at)}
                          </span>
                        </div>

                        {isAuthor && (
                          <button
                            type="button"
                            onClick={() => setCommentToDelete(c.id)}
                            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 transition-opacity p-1 cursor-pointer"
                            title="Delete comment"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {c.content}
                      </p>
                    </div>
                  )
                })
              )}
            </div>

            {/* Comment Post Form */}
            <form onSubmit={handlePostComment} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                placeholder="Write a comment or status update..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                disabled={isPostingComment}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              />
              <Button
                type="submit"
                size="sm"
                disabled={isPostingComment || !newComment.trim()}
                className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-3.5"
              >
                {isPostingComment ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Post
              </Button>
            </form>
            </>
            )}
          </div>
        </div>
      </div>

      {/* Task Deletion Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Task"
        message={
          <span>
            Are you sure you want to delete task{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              "{task.title}"
            </strong>
            ? This action cannot be undone.
          </span>
        }
        confirmText="Yes, Delete"
        cancelText="No, Cancel"
        error={errorMessage}
        isLoading={isDeletingTask}
        onConfirm={handleConfirmDeleteTask}
        onClose={() => {
          if (!isDeletingTask) {
            setShowDeleteConfirm(false)
            setErrorMessage(null)
          }
        }}
      />

      {/* Comment Deletion Confirmation Dialog */}
      <ConfirmDialog
        isOpen={commentToDelete !== null}
        title="Delete Comment"
        message="Are you sure you want to delete this comment? This action cannot be undone."
        confirmText="Yes, Delete"
        cancelText="No, Cancel"
        error={commentError}
        isLoading={isDeletingComment}
        onConfirm={handleConfirmDeleteComment}
        onClose={() => {
          if (!isDeletingComment) {
            setCommentToDelete(null)
            setCommentError(null)
          }
        }}
      />
    </div>
  )
}
