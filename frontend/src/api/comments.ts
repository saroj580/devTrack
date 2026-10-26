import { apiClient, fetchAllPages } from './client'
import type { Comment } from './types'

export const commentsApi = {
  /**
   * Fetch comments for a specific task.
   */
  async getByTask(taskId: number): Promise<Comment[]> {
    return fetchAllPages<Comment>('/api/comments/', { task: taskId })
  },

  /**
   * Post a new comment to a task.
   */
  async create(data: { task_id: number; content: string }): Promise<Comment> {
    const response = await apiClient.post<Comment>('/api/comments/', data)
    return response.data
  },

  /**
   * Delete a comment by ID.
   */
  async delete(commentId: number): Promise<void> {
    await apiClient.delete(`/api/comments/${commentId}/`)
  },
}
