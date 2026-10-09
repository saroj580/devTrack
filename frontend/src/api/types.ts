export interface User {
  id: number
  username: string
  email: string
}

export interface AuthTokens {
  access: string
  refresh: string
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
  access: string
  refresh: string
  message?: string
}

export interface TokenRefreshResponse {
  access: string
}

export interface ApiErrorResponse {
  detail?: string
  message?: string
  username?: string[]
  email?: string[]
  password?: string[]
  non_field_errors?: string[]
  [key: string]: unknown
}
