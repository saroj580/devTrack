export interface User {
  id: number
  username: string
  email: string
  is_email_verified?: boolean
}

export interface AuthTokens {
  access: string
  refresh: string
  user?: User
}

export interface LoginCredentials {
  username: string
  password: string
}

export interface RegisterData {
  username: string
  email: string
  password: string
}

export interface RegisterResponse {
  user: User
  access?: string
  refresh?: string
  needs_verification?: boolean
  message?: string
}

export interface VerifyEmailPayload {
  email: string
  code: string
}

export interface VerifyEmailResponse {
  user: User
  access: string
  refresh: string
  message: string
}

export interface ResendVerificationPayload {
  email: string
}

export interface ResendVerificationResponse {
  message: string
}

export interface TokenRefreshResponse {
  access: string
}

export interface GoogleAuthPayload {
  id_token?: string
  credential?: string
  code?: string
  redirect_uri?: string
}

export interface GoogleAuthResponse {
  user: User
  access: string
  refresh: string
  is_new_user: boolean
  message: string
}

export interface GitHubAuthPayload {
  code: string
  redirect_uri?: string
}

export interface GitHubAuthResponse {
  user: User
  access: string
  refresh: string
  is_new_user: boolean
  message: string
}

export interface ApiErrorResponse {
  detail?: string
  message?: string
  name?: string[]
  title?: string[]
  description?: string[]
  username?: string[]
  email?: string[]
  password?: string[]
  assignee?: string[]
  non_field_errors?: string[]
  [key: string]: unknown
}

export interface Project {
  id: number
  name: string
  description: string
  owner: User
  members_count: number
  is_owner: boolean
  created_at: string
  updated_at: string
}

export interface CreateProjectData {
  name: string
  description?: string
}

export interface UpdateProjectData {
  name?: string
  description?: string
}

export interface ProjectMember {
  id: number
  user: User
  role: 'ADMIN' | 'MEMBER'
  joined_at: string
}

export interface Task {
  id: number
  task_key?: string
  branch_name?: string
  is_overdue?: boolean
  urgency_status?: 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING' | null
  title: string
  description: string
  status: 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  project: { id: number; name: string }
  assignee: User | null
  creator: User
  due_date: string | null
  created_at: string
  updated_at: string
}

export interface CreateTaskData {
  title: string
  description?: string
  project_id: number
  assignee_id?: number | null
  status?: 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'
  priority?: 'LOW' | 'MEDIUM' | 'HIGH'
  due_date?: string | null
}

export interface UpdateTaskData {
  title?: string
  description?: string
  assignee_id?: number | null
  status?: 'BACKLOG' | 'IN_PROGRESS' | 'REVIEW' | 'DONE'
  priority?: 'LOW' | 'MEDIUM' | 'HIGH'
  due_date?: string | null
}

export interface Comment {
  id: number
  task_id?: number
  author: User
  content: string
  created_at: string
  updated_at: string
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  time: string
  read: boolean
  type: 'project' | 'task' | 'member' | 'system'
}
