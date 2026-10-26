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

    expect(getSpy).toHaveBeenCalledWith('/api/projects/', { params: { page: 1 } })
    expect(result).toEqual(mockProjects)
  })

  it('collects every page of a paginated project list', async () => {
    const owner = { id: 1, username: 'testuser', email: 'test@example.com' }
    const makeProject = (id: number) => ({
      id,
      name: `Project ${id}`,
      description: '',
      owner,
      members_count: 1,
      is_owner: true,
      can_manage: true,
      created_at: '2026-10-09T10:00:00Z',
      updated_at: '2026-10-09T10:00:00Z',
    })

    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: { count: 3, next: 'http://api/projects/?page=2', previous: null, results: [makeProject(1), makeProject(2)] },
      })
      .mockResolvedValueOnce({
        data: { count: 3, next: null, previous: 'http://api/projects/?page=1', results: [makeProject(3)] },
      })

    const result = await projectsApi.getAll()

    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/projects/', { params: { page: 1 } })
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/projects/', { params: { page: 2 } })
    expect(result.map((p) => p.id)).toEqual([1, 2, 3])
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

  it('invites a new or existing member to a project', async () => {
    const mockInviteResponse = {
      status: 'invited' as const,
      email: 'colleague@example.com',
      message: 'Invitation email sent',
    }

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: mockInviteResponse,
    })

    const result = await projectsApi.inviteMember(1, {
      username_or_email: 'colleague@example.com',
      role: 'MEMBER',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/projects/1/members/', {
      username_or_email: 'colleague@example.com',
      role: 'MEMBER',
    })
    expect(result.status).toBe('invited')
  })

  it('validates an invitation token', async () => {
    const mockDetails = {
      valid: true,
      email: 'invitee@domain.com',
      project_id: 1,
      project_name: 'Alpha Project',
      project_description: 'Test',
      inviter_username: 'owner',
      role: 'ADMIN' as const,
      expires_at: '2026-10-28T00:00:00Z',
    }

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: mockDetails,
    })

    const result = await projectsApi.validateInvitation('secure_token_123')

    expect(getSpy).toHaveBeenCalledWith('/api/projects/invitations/validate/', {
      params: { token: 'secure_token_123' },
    })
    expect(result.valid).toBe(true)
    expect(result.project_name).toBe('Alpha Project')
  })

  it('accepts an invitation with token', async () => {
    const mockAcceptResponse = {
      detail: 'Successfully joined Alpha Project!',
      project_id: 1,
      project_name: 'Alpha Project',
      role: 'ADMIN',
    }

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: mockAcceptResponse,
    })

    const result = await projectsApi.acceptInvitation('secure_token_123')

    expect(postSpy).toHaveBeenCalledWith('/api/projects/invitations/accept/', {
      token: 'secure_token_123',
    })
    expect(result.project_name).toBe('Alpha Project')
  })
})
