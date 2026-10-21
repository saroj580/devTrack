import { createContext } from 'react'
import type {
  GitHubAuthPayload,
  GitHubAuthResponse,
  GoogleAuthPayload,
  GoogleAuthResponse,
  LoginCredentials,
  RegisterData,
  RegisterResponse,
  ResendVerificationPayload,
  ResendVerificationResponse,
  User,
  VerifyEmailPayload,
  VerifyEmailResponse,
} from '@/api/types'

export interface AuthContextType {
  user: User | null
  token: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<RegisterResponse>
  verifyEmail: (payload: VerifyEmailPayload) => Promise<VerifyEmailResponse>
  resendVerification: (payload: ResendVerificationPayload) => Promise<ResendVerificationResponse>
  loginWithGoogle: (payload: GoogleAuthPayload) => Promise<GoogleAuthResponse>
  loginWithGitHub: (payload: GitHubAuthPayload) => Promise<GitHubAuthResponse>
  logout: () => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
