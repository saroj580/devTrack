import { apiClient } from './client'
import type { CreateTaskData, Task, UpdateTaskData } from './types'

export const tasksApi = {
  /**
   * Fetch tasks with optional filters (project, status, priority).
   */
  async getAll(params?: {
    project?: number
    status?: string
    priority?: string
  }): Promise<Task[]> {
    const response = await apiClient.get<Task[]>('/api/tasks/', { params })
    return response.data
  },

  /**
   * Fetch a single task by ID.
   */
  async getById(id: number): Promise<Task> {
    const response = await apiClient.get<Task>(`/api/tasks/${id}/`)
    return response.data
  },

  /**
   * Create a new task.
   */
  async create(data: CreateTaskData): Promise<Task> {
    const response = await apiClient.post<Task>('/api/tasks/', data)
    return response.data
  },

  /**
   * Update an existing task.
   */
  async update(id: number, data: UpdateTaskData): Promise<Task> {
    const response = await apiClient.patch<Task>(`/api/tasks/${id}/`, data)
    return response.data
  },

  /**
   * Delete a task.
   */
  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/tasks/${id}/`)
  },
}
