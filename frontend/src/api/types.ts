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
  invite_token?: string
}

export interface RegisterResponse {
  user: User
  access?: string
  refresh?: string
  needs_verification?: boolean
  message?: string
  dev_code?: string
  joined_project?: {
    id: number
    name: string
    role?: string
  }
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
  dev_code?: string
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

/** DRF page-number pagination envelope returned by list endpoints. */
export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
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
  can_manage: boolean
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

export interface ProjectInvitation {
  id: number
  project: number
  email: string
  role: 'ADMIN' | 'MEMBER'
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED'
  inviter: {
    id: number
    username: string
    email: string
  }
  is_valid: boolean
  created_at: string
  expires_at: string
}

export interface InviteMemberPayload {
  username_or_email: string
  role?: 'ADMIN' | 'MEMBER'
}

export interface InviteMemberResponse {
  status?: 'added' | 'invited'
  member?: ProjectMember
  invitation?: ProjectInvitation
  message?: string
  id?: number
  user?: User
  role?: 'ADMIN' | 'MEMBER'
  email?: string
  /** False when the invitation exists but the email could not be delivered */
  email_sent?: boolean
  /** Accept link to share manually; only present when email_sent is false */
  invite_link?: string
}

export interface ResendInvitationResponse {
  detail: string
  email_sent?: boolean
  invite_link?: string
}

export interface InvitationDetails {
  valid: boolean
  email: string
  project_id: number
  project_name: string
  project_description: string
  inviter_username: string
  role: 'ADMIN' | 'MEMBER'
  expires_at: string
}

export interface Task {
  id: number
  task_key?: string
  branch_name?: string
  is_overdue?: boolean
  urgency_status?: 'OVERDUE' | 'DUE_TODAY' | 'UPCOMING' | null
  subtasks_total?: number
  subtasks_completed?: number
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

/** A checklist item (subtask / acceptance criterion) on a task. */
export interface Subtask {
  id: number
  title: string
  is_completed: boolean
  position: number
  created_at: string
  updated_at: string
}

export type ActivityAction =
  | 'CREATED'
  | 'STATUS_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'ASSIGNED'
  | 'DUE_DATE_CHANGED'
  | 'COMMENTED'

/** One entry in a task's activity / audit timeline. */
export interface ActivityLogEntry {
  id: number
  action: ActivityAction
  /** null when the acting user's account has since been deleted */
  actor: User | null
  old_value: string
  new_value: string
  created_at: string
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
