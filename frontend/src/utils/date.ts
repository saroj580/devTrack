/**
 * Date and urgency helpers for tasks and project milestones.
 */

export type UrgencyStatus = 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING' | 'COMPLETED' | null

export interface UrgencyInfo {
  status: UrgencyStatus
  label: string
  badgeClass: string
  dotClass: string
  daysDiff: number
}

/**
 * Calculates the urgency classification and display styles for a task due date.
 */
export function getTaskUrgency(
  dueDate: string | null | undefined,
  taskStatus?: string
): UrgencyInfo | null {
  if (!dueDate) return null

  const due = new Date(dueDate)
  if (isNaN(due.getTime())) return null

  if (taskStatus === 'DONE') {
    return {
      status: 'COMPLETED',
      label: 'Completed',
      badgeClass:
        'text-slate-500 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700',
      dotClass: 'bg-slate-400',
      daysDiff: 0,
    }
  }

  const now = new Date()
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const diffDays = Math.round((dueDay - today) / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    const daysAgo = Math.abs(diffDays)
    const label = daysAgo === 1 ? 'Overdue by 1d' : `Overdue (${daysAgo}d)`
    return {
      status: 'OVERDUE',
      label,
      badgeClass:
        'text-red-700 bg-red-50 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-900',
      dotClass: 'bg-red-500',
      daysDiff: diffDays,
    }
  }

  if (diffDays === 0) {
    return {
      status: 'DUE_TODAY',
      label: 'Due Today',
      badgeClass:
        'text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900',
      dotClass: 'bg-amber-500 animate-pulse',
      daysDiff: diffDays,
    }
  }

  if (diffDays === 1) {
    return {
      status: 'UPCOMING',
      label: 'Due Tomorrow',
      badgeClass:
        'text-blue-700 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900',
      dotClass: 'bg-blue-500',
      daysDiff: diffDays,
    }
  }

  const formatted = due.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
  return {
    status: 'UPCOMING',
    label: `Due ${formatted}`,
    badgeClass:
      'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700',
    dotClass: 'bg-slate-400',
    daysDiff: diffDays,
  }
}

/**
 * Formats a date string for input[type="date"] (YYYY-MM-DD).
 */
export function toDateInputValue(dateStr: string | null | undefined): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return ''
    return d.toISOString().slice(0, 10)
  } catch {
    return ''
  }
}
