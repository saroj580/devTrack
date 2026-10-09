import { apiClient } from './client'
import type {
  CreateProjectData,
  Project,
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

  async create(data: CreateProjectData): Promise<Project> {
    const response = await apiClient.post<Project>('/api/projects/', data)
    return response.data
  },

  async update(id: number, data: UpdateProjectData): Promise<Project> {
    const response = await apiClient.patch<Project>(`/api/projects/${id}/`, data)
    return response.data
  },


  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/projects/${id}/`)
  },
}
