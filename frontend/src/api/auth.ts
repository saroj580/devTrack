import { apiClient } from './client'
import type {
  AuthTokens,
  GitHubAuthPayload,
  GitHubAuthResponse,
  GoogleAuthPayload,
  GoogleAuthResponse,
  LoginCredentials,
  RegisterData,
  RegisterResponse,
  ResendVerificationPayload,
  ResendVerificationResponse,
  TokenRefreshResponse,
  VerifyEmailPayload,
  VerifyEmailResponse,
} from './types'

export const authApi = {
  async login(credentials: LoginCredentials): Promise<AuthTokens> {
    const response = await apiClient.post<AuthTokens>('/api/token/', credentials)
    return response.data
  },

  async register(data: RegisterData): Promise<RegisterResponse> {
    const response = await apiClient.post<RegisterResponse>('/api/register/', data)
    return response.data
  },

  async verifyEmail(payload: VerifyEmailPayload): Promise<VerifyEmailResponse> {
    const response = await apiClient.post<VerifyEmailResponse>('/api/auth/verify-email/', payload)
    return response.data
  },

  async resendVerification(payload: ResendVerificationPayload): Promise<ResendVerificationResponse> {
    const response = await apiClient.post<ResendVerificationResponse>('/api/auth/resend-verification/', payload)
    return response.data
  },

  async refreshToken(refresh: string): Promise<TokenRefreshResponse> {
    const response = await apiClient.post<TokenRefreshResponse>('/api/token/refresh/', {
      refresh,
    })
    return response.data
  },

  async googleAuth(payload: GoogleAuthPayload): Promise<GoogleAuthResponse> {
    const response = await apiClient.post<GoogleAuthResponse>('/api/auth/google/', payload)
    return response.data
  },

  async getGoogleAuthUrl(redirectUri?: string): Promise<{ url: string; client_id: string; redirect_uri?: string }> {
    const url = '/api/auth/google/url/'
    const response = redirectUri
      ? await apiClient.get<{ url: string; client_id: string; redirect_uri?: string }>(url, { params: { redirect_uri: redirectUri } })
      : await apiClient.get<{ url: string; client_id: string; redirect_uri?: string }>(url)
    return response.data
  },

  async githubAuth(payload: GitHubAuthPayload): Promise<GitHubAuthResponse> {
    const response = await apiClient.post<GitHubAuthResponse>('/api/auth/github/', payload)
    return response.data
  },

  async getGitHubAuthUrl(redirectUri?: string): Promise<{ url: string; client_id: string; redirect_uri?: string }> {
    const url = '/api/auth/github/url/'
    const response = redirectUri
      ? await apiClient.get<{ url: string; client_id: string; redirect_uri?: string }>(url, { params: { redirect_uri: redirectUri } })
      : await apiClient.get<{ url: string; client_id: string; redirect_uri?: string }>(url)
    return response.data
  },
}

