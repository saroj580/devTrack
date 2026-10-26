import { describe, it, expect, vi, beforeEach } from 'vitest'
import { apiClient } from './client'
import { tasksApi } from './tasks'
import { commentsApi } from './comments'

describe('Tasks & Comments API Services', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('fetches tasks with filters', async () => {
    const mockTasks = [
      {
        id: 1,
        title: 'Task 1',
        description: 'Desc',
        status: 'BACKLOG',
        priority: 'MEDIUM',
        project: { id: 1, name: 'Proj 1' },
        assignee: null,
        creator: { id: 1, username: 'test', email: 'test@example.com' },
        due_date: null,
        created_at: '2026-10-12T10:00:00Z',
        updated_at: '2026-10-12T10:00:00Z',
      },
    ]

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: mockTasks,
    })

    const result = await tasksApi.getAll({ project: 1, status: 'BACKLOG' })

    expect(getSpy).toHaveBeenCalledWith('/api/tasks/', {
      params: { project: 1, status: 'BACKLOG', page: 1 },
    })
    expect(result).toEqual(mockTasks)
  })

  it('creates and deletes comments', async () => {
    const mockComment = {
      id: 1,
      author: { id: 1, username: 'test', email: 'test@example.com' },
      content: 'Hello comment',
      created_at: '2026-10-12T10:00:00Z',
      updated_at: '2026-10-12T10:00:00Z',
    }

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: mockComment,
    })

    const comment = await commentsApi.create({ task_id: 1, content: 'Hello comment' })
    expect(postSpy).toHaveBeenCalledWith('/api/comments/', {
      task_id: 1,
      content: 'Hello comment',
    })
    expect(comment).toEqual(mockComment)

    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValueOnce({ data: null })
    await commentsApi.delete(1)
    expect(deleteSpy).toHaveBeenCalledWith('/api/comments/1/')
  })
})
