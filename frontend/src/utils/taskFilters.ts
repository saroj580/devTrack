import type { Task } from '@/api/types'

export interface TaskFilterOptions {
  projectId?: number | 'ALL'
  status?: string
  search?: string
  /** When set, only tasks assigned to this user are kept ("My Tasks"). */
  assigneeId?: number | null
}

/**
 * Returns true if the task's title, description or key (e.g. "DT-12") contains the query.
 */
export function taskMatchesSearch(task: Task, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [task.title, task.description, task.task_key]
    .filter((value): value is string => Boolean(value))
    .some((value) => value.toLowerCase().includes(needle))
}

/**
 * Applies the dashboard's project, status, search and "My Tasks" filters client-side,
 * so results update instantly as the user types.
 */
export function filterTasks(tasks: Task[], options: TaskFilterOptions): Task[] {
  const { projectId = 'ALL', status = 'ALL', search = '', assigneeId } = options
  return tasks.filter(
    (t) =>
      (projectId === 'ALL' || t.project.id === projectId) &&
      (status === 'ALL' || t.status === status) &&
      (assigneeId == null || t.assignee?.id === assigneeId) &&
      taskMatchesSearch(t, search)
  )
}
