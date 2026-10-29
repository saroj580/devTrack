import { apiClient, fetchAllPages } from './client'
import type {
  CreateProjectData,
  InvitationDetails,
  InviteMemberPayload,
  InviteMemberResponse,
  Project,
  ProjectInvitation,
  ProjectMember,
  ResendInvitationResponse,
  UpdateProjectData,
} from './types'

export const projectsApi = {
  async getAll(): Promise<Project[]> {
    return fetchAllPages<Project>('/api/projects/')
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
   * If the user exists, they are added immediately.
   * If unregistered, a ProjectInvitation is dispatched via email.
   */
  async inviteMember(
    projectId: number,
    data: InviteMemberPayload
  ): Promise<InviteMemberResponse> {
    const response = await apiClient.post<InviteMemberResponse>(
      `/api/projects/${projectId}/members/`,
      data
    )
    return response.data
  },

  /**
   * Fetch active pending invitations for a project.
   */
  async getInvitations(projectId: number): Promise<ProjectInvitation[]> {
    const response = await apiClient.get<ProjectInvitation[]>(
      `/api/projects/${projectId}/invitations/`
    )
    return response.data
  },

  /**
   * Resend an invitation email.
   */
  async resendInvitation(
    projectId: number,
    invitationId: number
  ): Promise<ResendInvitationResponse> {
    const response = await apiClient.post<ResendInvitationResponse>(
      `/api/projects/${projectId}/invitations/${invitationId}/resend/`
    )
    return response.data
  },

  /**
   * Revoke a pending project invitation.
   */
  async revokeInvitation(projectId: number, invitationId: number): Promise<void> {
    await apiClient.delete(`/api/projects/${projectId}/invitations/${invitationId}/`)
  },

  /**
   * Validate an invitation token before accepting or signing up.
   */
  async validateInvitation(token: string): Promise<InvitationDetails> {
    const response = await apiClient.get<InvitationDetails>(
      '/api/projects/invitations/validate/',
      { params: { token } }
    )
    return response.data
  },

  /**
   * Accept an invitation using the token (for authenticated users).
   */
  async acceptInvitation(token: string): Promise<{
    detail: string
    project_id: number
    project_name: string
    role: string
  }> {
    const response = await apiClient.post<{
      detail: string
      project_id: number
      project_name: string
      role: string
    }>('/api/projects/invitations/accept/', { token })
    return response.data
  },

  /**
   * Remove a member from a project.
   */
  async removeMember(projectId: number, userId: number): Promise<void> {
    await apiClient.delete(`/api/projects/${projectId}/members/${userId}/`)
  },
}
