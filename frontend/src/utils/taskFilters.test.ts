import { describe, expect, it } from 'vitest'
import type { Task } from '@/api/types'
import { filterTasks, taskMatchesSearch } from './taskFilters'

const alice = { id: 1, username: 'alice', email: 'alice@example.com' }
const bob = { id: 2, username: 'bob', email: 'bob@example.com' }

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: 1,
    task_key: 'DT-1',
    title: 'Task',
    description: '',
    status: 'BACKLOG',
    priority: 'MEDIUM',
    project: { id: 10, name: 'DevTrack' },
    assignee: null,
    creator: alice,
    due_date: null,
    created_at: '2026-10-26T10:00:00Z',
    updated_at: '2026-10-26T10:00:00Z',
    ...overrides,
  }
}

const tasks: Task[] = [
  makeTask({ id: 1, task_key: 'DT-1', title: 'Fix login redirect', assignee: alice, status: 'IN_PROGRESS' }),
  makeTask({ id: 2, task_key: 'DT-2', title: 'Write docs', description: 'Document the LOGIN flow', assignee: bob }),
  makeTask({ id: 3, task_key: 'MA-3', title: 'Mobile build', project: { id: 20, name: 'Mobile App' } }),
]

describe('taskMatchesSearch', () => {
  it('matches title, description and task key case-insensitively', () => {
    expect(taskMatchesSearch(tasks[0], 'LOGIN')).toBe(true)
    expect(taskMatchesSearch(tasks[1], 'login')).toBe(true)
    expect(taskMatchesSearch(tasks[2], 'ma-3')).toBe(true)
    expect(taskMatchesSearch(tasks[2], 'login')).toBe(false)
  })

  it('treats blank queries as matching everything', () => {
    expect(taskMatchesSearch(tasks[2], '   ')).toBe(true)
  })
})

describe('filterTasks', () => {
  it('returns all tasks with default options', () => {
    expect(filterTasks(tasks, {})).toHaveLength(3)
  })

  it('filters by search text', () => {
    expect(filterTasks(tasks, { search: 'login' }).map((t) => t.id)).toEqual([1, 2])
  })

  it('filters to tasks assigned to the given user ("My Tasks")', () => {
    expect(filterTasks(tasks, { assigneeId: alice.id }).map((t) => t.id)).toEqual([1])
  })

  it('combines project, status, search and assignee filters', () => {
    const result = filterTasks(tasks, {
      projectId: 10,
      status: 'IN_PROGRESS',
      search: 'login',
      assigneeId: alice.id,
    })
    expect(result.map((t) => t.id)).toEqual([1])
    expect(filterTasks(tasks, { projectId: 20, search: 'login' })).toEqual([])
  })
})
