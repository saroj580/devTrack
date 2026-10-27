import React, { useEffect, useState } from 'react'
import { AlertCircle, CheckSquare, Loader2, Plus, Square, Trash2 } from 'lucide-react'
import { extractErrorMessage } from '@/api/client'
import { subtasksApi } from '@/api/subtasks'
import type { Subtask } from '@/api/types'
import { getSubtaskListProgress, toggleSubtaskInList } from '@/utils/subtasks'

interface SubtaskChecklistProps {
  taskId: number
  /** Called whenever the checklist changes so the board can update its counters */
  onProgressChange?: (completed: number, total: number) => void
}

export const SubtaskChecklist: React.FC<SubtaskChecklistProps> = ({ taskId, onProgressChange }) => {
  const [subtasks, setSubtasks] = useState<Subtask[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [newTitle, setNewTitle] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [pendingIds, setPendingIds] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    const fetchSubtasks = async () => {
      setIsLoading(true)
      try {
        const data = await subtasksApi.getByTask(taskId)
        if (isMounted) setSubtasks(data)
      } catch (err) {
        if (isMounted) setError(extractErrorMessage(err))
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    fetchSubtasks()
    return () => {
      isMounted = false
    }
  }, [taskId])

  const applyChange = (next: Subtask[]) => {
    setSubtasks(next)
    const progress = getSubtaskListProgress(next)
    onProgressChange?.(progress.completed, progress.total)
  }

  const handleToggle = async (subtask: Subtask) => {
    const previous = subtasks
    setError(null)
    // Optimistic update; rolled back if the request fails
    applyChange(toggleSubtaskInList(previous, subtask.id))
    setPendingIds((ids) => [...ids, subtask.id])
    try {
      await subtasksApi.update(subtask.id, { is_completed: !subtask.is_completed })
    } catch (err) {
      applyChange(previous)
      setError(extractErrorMessage(err))
    } finally {
      setPendingIds((ids) => ids.filter((id) => id !== subtask.id))
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const title = newTitle.trim()
    if (!title) return

    setIsAdding(true)
    setError(null)
    try {
      const created = await subtasksApi.create({ task_id: taskId, title })
      applyChange([...subtasks, created])
      setNewTitle('')
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setIsAdding(false)
    }
  }

  const handleDelete = async (subtask: Subtask) => {
    const previous = subtasks
    setError(null)
    applyChange(previous.filter((s) => s.id !== subtask.id))
    try {
      await subtasksApi.delete(subtask.id)
    } catch (err) {
      applyChange(previous)
      setError(extractErrorMessage(err))
    }
  }

  const progress = getSubtaskListProgress(subtasks)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <CheckSquare className="h-4 w-4" />
          Checklist
        </h4>
        {progress.total > 0 && (
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{progress.label}</span>
        )}
      </div>

      {progress.total > 0 && (
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
          aria-label="Checklist progress"
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              progress.percent === 100 ? 'bg-emerald-500' : 'bg-blue-600'
            }`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-2.5 text-xs text-red-700 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-3 text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
          <span className="text-xs">Loading checklist...</span>
        </div>
      ) : (
        <ul className="space-y-1">
          {subtasks.map((s) => (
            <li
              key={s.id}
              className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={s.is_completed}
                aria-label={`Mark "${s.title}" as ${s.is_completed ? 'not done' : 'done'}`}
                onClick={() => handleToggle(s)}
                disabled={pendingIds.includes(s.id)}
                className="shrink-0 text-slate-400 hover:text-blue-600 disabled:opacity-60 cursor-pointer"
              >
                {s.is_completed ? (
                  <CheckSquare className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Square className="h-4 w-4" />
                )}
              </button>
              <span
                className={`flex-1 text-xs leading-snug ${
                  s.is_completed
                    ? 'text-slate-400 line-through'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {s.title}
              </span>
              <button
                type="button"
                onClick={() => handleDelete(s)}
                aria-label={`Delete "${s.title}"`}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-red-600 transition-opacity p-0.5 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add a subtask or acceptance criterion..."
          maxLength={200}
          disabled={isAdding}
          aria-label="New checklist item"
          className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
        />
        <button
          type="submit"
          disabled={isAdding || !newTitle.trim()}
          className="flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-white px-2.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 disabled:opacity-50 cursor-pointer"
        >
          {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Add
        </button>
      </form>
    </div>
  )
}
