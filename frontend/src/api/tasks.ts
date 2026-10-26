import { apiClient, fetchAllPages } from './client'
import type { ActivityLogEntry, CreateTaskData, Task, UpdateTaskData } from './types'

export const tasksApi = {
  /**
   * Fetch tasks with optional filters (project, status, priority).
   */
  async getAll(params?: {
    project?: number
    status?: string
    priority?: string
  }): Promise<Task[]> {
    return fetchAllPages<Task>('/api/tasks/', params)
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
   * Fetch a task's activity / audit timeline (newest first).
   */
  async getActivity(id: number): Promise<ActivityLogEntry[]> {
    return fetchAllPages<ActivityLogEntry>(`/api/tasks/${id}/activity/`)
  },

  /**
   * Delete a task.
   */
  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/tasks/${id}/`)
  },
}
