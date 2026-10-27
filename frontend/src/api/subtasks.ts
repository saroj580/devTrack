import { apiClient, fetchAllPages } from './client'
import type { Subtask } from './types'

export const subtasksApi = {
  /**
   * Fetch a task's checklist items in display order.
   */
  async getByTask(taskId: number): Promise<Subtask[]> {
    return fetchAllPages<Subtask>('/api/subtasks/', { task: taskId })
  },

  /**
   * Add a checklist item to the end of a task's checklist.
   */
  async create(data: { task_id: number; title: string }): Promise<Subtask> {
    const response = await apiClient.post<Subtask>('/api/subtasks/', data)
    return response.data
  },

  /**
   * Toggle completion or rename a checklist item.
   */
  async update(id: number, data: Partial<Pick<Subtask, 'title' | 'is_completed'>>): Promise<Subtask> {
    const response = await apiClient.patch<Subtask>(`/api/subtasks/${id}/`, data)
    return response.data
  },

  /**
   * Delete a checklist item.
   */
  async delete(id: number): Promise<void> {
    await apiClient.delete(`/api/subtasks/${id}/`)
  },
}
