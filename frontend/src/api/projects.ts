import { apiClient } from './client'
import type {
  CreateProjectData,
  Project,
  ProjectMember,
  UpdateProjectData,
} from './types'

export const projectsApi = {
  async getAll(): Promise<Project[]> {
    const response = await apiClient.get<Project[]>('/api/projects/')
    return response.data
  },

  async getById(id: number): Promise<Project> {
    const response = await apiClient.get<Project>(`/api/projects/${id}/`)
    return response.data
  },

  /**
   * Create a new project.
   */
  async create(data: CreateProjectData): Promise<Project> {
    const response = await apiClient.post<Project>('/api/projects/', data)
    return response.data
  },

  /**
   * Update an existing project (owner only).
   */
  async update(id: number, data: UpdateProjectData): Promise<Project> {
    const response = await apiClient.patch<Project>(`/api/projects/${id}/`, data)
    return response.data
  },

  /**
   * Delete an existing project (owner only).
   */
  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/projects/${id}/`)
  },

  /**
   * Fetch all members of a project.
   */
  async getMembers(projectId: number): Promise<ProjectMember[]> {
    const response = await apiClient.get<ProjectMember[]>(`/api/projects/${projectId}/members/`)
    return response.data
  },

  /**
   * Invite or add a member to a project.
   */
  async inviteMember(
    projectId: number,
    data: { username_or_email: string; role?: 'ADMIN' | 'MEMBER' }
  ): Promise<ProjectMember> {
    const response = await apiClient.post<ProjectMember>(
      `/api/projects/${projectId}/members/`,
      data
    )
    return response.data
  },

  /**
   * Remove a member from a project.
   */
  async removeMember(projectId: number, userId: number): Promise<void> {
    await apiClient.delete(`/api/projects/${projectId}/members/${userId}/`)
  },
}
