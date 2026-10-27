import type { ActivityLogEntry } from '@/api/types'

function formatDueDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

/**
 * Name shown for the actor of an activity entry; deleted accounts appear as "Someone".
 */
export function activityActorName(entry: ActivityLogEntry): string {
  return entry.actor?.username ?? 'Someone'
}

/**
 * Human-readable sentence (without the actor) describing an activity entry,
 * e.g. "changed status from Backlog to In Progress".
 */
export function describeActivity(entry: ActivityLogEntry): string {
  const { action, old_value: oldValue, new_value: newValue } = entry

  switch (action) {
    case 'CREATED':
      return 'created this task'
    case 'STATUS_CHANGED':
      return `changed status from ${oldValue} to ${newValue}`
    case 'PRIORITY_CHANGED':
      return `changed priority from ${oldValue} to ${newValue}`
    case 'ASSIGNED':
      if (!newValue) return oldValue ? `unassigned ${oldValue}` : 'removed the assignee'
      return oldValue ? `reassigned from ${oldValue} to ${newValue}` : `assigned this task to ${newValue}`
    case 'DUE_DATE_CHANGED':
      if (!newValue) return 'removed the due date'
      return oldValue
        ? `changed the due date from ${formatDueDate(oldValue)} to ${formatDueDate(newValue)}`
        : `set the due date to ${formatDueDate(newValue)}`
    case 'COMMENTED':
      return 'commented'
    default:
      return 'updated this task'
  }
}
