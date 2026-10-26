import { describe, expect, it } from 'vitest'
import type { ActivityAction, ActivityLogEntry } from '@/api/types'
import { activityActorName, describeActivity } from './activity'

function entry(action: ActivityAction, oldValue = '', newValue = ''): ActivityLogEntry {
  return {
    id: 1,
    action,
    actor: { id: 1, username: 'alice', email: 'alice@example.com' },
    old_value: oldValue,
    new_value: newValue,
    created_at: '2026-10-26T10:00:00Z',
  }
}

describe('describeActivity', () => {
  it('describes task creation and comments', () => {
    expect(describeActivity(entry('CREATED', '', 'Build timeline'))).toBe('created this task')
    expect(describeActivity(entry('COMMENTED', '', 'Looks good'))).toBe('commented')
  })

  it('describes status and priority transitions', () => {
    expect(describeActivity(entry('STATUS_CHANGED', 'Backlog', 'In Progress'))).toBe(
      'changed status from Backlog to In Progress'
    )
    expect(describeActivity(entry('PRIORITY_CHANGED', 'Medium', 'High'))).toBe(
      'changed priority from Medium to High'
    )
  })

  it('distinguishes assign, reassign and unassign', () => {
    expect(describeActivity(entry('ASSIGNED', '', 'bob'))).toBe('assigned this task to bob')
    expect(describeActivity(entry('ASSIGNED', 'bob', 'carol'))).toBe('reassigned from bob to carol')
    expect(describeActivity(entry('ASSIGNED', 'bob', ''))).toBe('unassigned bob')
  })

  it('describes due date set, change and removal', () => {
    expect(describeActivity(entry('DUE_DATE_CHANGED', '', '2026-11-01T00:00:00Z'))).toMatch(/^set the due date to /)
    expect(
      describeActivity(entry('DUE_DATE_CHANGED', '2026-11-01T00:00:00Z', '2026-11-05T00:00:00Z'))
    ).toMatch(/^changed the due date from .+ to .+$/)
    expect(describeActivity(entry('DUE_DATE_CHANGED', '2026-11-01T00:00:00Z', ''))).toBe('removed the due date')
  })
})

describe('activityActorName', () => {
  it('falls back to "Someone" when the actor account was deleted', () => {
    expect(activityActorName(entry('CREATED'))).toBe('alice')
    expect(activityActorName({ ...entry('CREATED'), actor: null })).toBe('Someone')
  })
})
