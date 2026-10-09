import { describe, it, expect, vi, beforeEach } from 'vitest'
import { apiClient } from './client'
import { projectsApi } from './projects'

describe('Projects API Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('fetches all accessible projects', async () => {
    const mockProjects = [
      {
        id: 1,
        name: 'DevTrack Web',
        description: 'Web dashboard',
        owner: { id: 1, username: 'testuser', email: 'test@example.com' },
        members_count: 1,
        is_owner: true,
        created_at: '2026-10-09T10:00:00Z',
        updated_at: '2026-10-09T10:00:00Z',
      },
    ]

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: mockProjects,
    })

    const result = await projectsApi.getAll()

    expect(getSpy).toHaveBeenCalledWith('/api/projects/')
    expect(result).toEqual(mockProjects)
  })

  it('creates a project with payload', async () => {
    const newProject = {
      id: 2,
      name: 'Mobile App',
      description: 'React Native app',
      owner: { id: 1, username: 'testuser', email: 'test@example.com' },
      members_count: 1,
      is_owner: true,
      created_at: '2026-10-09T10:00:00Z',
      updated_at: '2026-10-09T10:00:00Z',
    }

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: newProject,
    })

    const result = await projectsApi.create({
      name: 'Mobile App',
      description: 'React Native app',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/projects/', {
      name: 'Mobile App',
      description: 'React Native app',
    })
    expect(result.name).toBe('Mobile App')
  })

  it('updates a project with partial payload', async () => {
    const updated = {
      id: 2,
      name: 'Mobile App Revamped',
      description: 'React Native app',
      owner: { id: 1, username: 'testuser', email: 'test@example.com' },
      members_count: 1,
      is_owner: true,
      created_at: '2026-10-09T10:00:00Z',
      updated_at: '2026-10-09T10:05:00Z',
    }

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: updated,
    })

    const result = await projectsApi.update(2, { name: 'Mobile App Revamped' })

    expect(patchSpy).toHaveBeenCalledWith('/api/projects/2/', {
      name: 'Mobile App Revamped',
    })
    expect(result.name).toBe('Mobile App Revamped')
  })

  it('deletes a project by id', async () => {
    const deleteSpy = vi.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      data: null,
    })

    await projectsApi.delete(2)

    expect(deleteSpy).toHaveBeenCalledWith('/api/projects/2/')
  })
})
