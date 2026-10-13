import { createContext } from 'react'
import type {
  GoogleAuthPayload,
  GoogleAuthResponse,
  LoginCredentials,
  RegisterData,
  User,
} from '@/api/types'

export interface AuthContextType {
  user: User | null
  token: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginCredentials) => Promise<void>
  register: (data: RegisterData) => Promise<void>
  loginWithGoogle: (payload: GoogleAuthPayload) => Promise<GoogleAuthResponse>
  logout: () => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
