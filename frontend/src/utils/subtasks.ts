import type { Subtask } from '@/api/types'

export interface ChecklistProgress {
  completed: number
  total: number
  percent: number
  /** e.g. "3 of 5 completed - 60%" */
  label: string
}

/**
 * Computes checklist progress, rounding the percentage to a whole number.
 */
export function getChecklistProgress(completed: number, total: number): ChecklistProgress {
  const safeTotal = Math.max(0, total)
  const safeCompleted = Math.min(Math.max(0, completed), safeTotal)
  const percent = safeTotal === 0 ? 0 : Math.round((safeCompleted / safeTotal) * 100)
  return {
    completed: safeCompleted,
    total: safeTotal,
    percent,
    label: `${safeCompleted} of ${safeTotal} completed - ${percent}%`,
  }
}

/**
 * Progress for a loaded list of subtasks.
 */
export function getSubtaskListProgress(subtasks: Subtask[]): ChecklistProgress {
  return getChecklistProgress(subtasks.filter((s) => s.is_completed).length, subtasks.length)
}

/**
 * Returns a new list with the given subtask's completion flipped (for optimistic toggles).
 */
export function toggleSubtaskInList(subtasks: Subtask[], subtaskId: number): Subtask[] {
  return subtasks.map((s) => (s.id === subtaskId ? { ...s, is_completed: !s.is_completed } : s))
}
