import React, { useEffect, useState } from 'react'
import { authApi } from '@/api/auth'
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_KEY,
  clearAuthStorage,
} from '@/api/client'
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
import { AuthContext } from './auth-context-def'

function decodeTokenUserId(token: string): number | null {
  try {
    const base64Url = token.split('.')[1]
    if (!base64Url) return null
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    )
    const parsed = JSON.parse(jsonPayload)
    return parsed.user_id ?? parsed.sub ?? null
  } catch {
    return null
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem(ACCESS_TOKEN_KEY)
  })

  const [refreshToken, setRefreshToken] = useState<string | null>(() => {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  })

  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem(USER_KEY)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const [isLoading] = useState<boolean>(false)

  useEffect(() => {
    // Listen for auth-expired event dispatched by Axios interceptor
    const handleAuthExpired = () => {
      clearAuthStorage()
      setUser(null)
      setToken(null)
      setRefreshToken(null)
    }

    window.addEventListener('devtrack:auth-expired', handleAuthExpired)
    return () => {
      window.removeEventListener('devtrack:auth-expired', handleAuthExpired)
    }
  }, [])

  const login = async (credentials: LoginCredentials): Promise<void> => {
    const data = await authApi.login(credentials)
    localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh)

    const userId = decodeTokenUserId(data.access) || 1
    const userData: User = data.user || {
      id: userId,
      username: credentials.username,
      email: '',
    }

    localStorage.setItem(USER_KEY, JSON.stringify(userData))
    setToken(data.access)
    setRefreshToken(data.refresh)
    setUser(userData)
  }

  const register = async (registerData: RegisterData): Promise<RegisterResponse> => {
    const data = await authApi.register(registerData)
    if (data.access && data.refresh) {
      localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
      localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh)
      localStorage.setItem(USER_KEY, JSON.stringify(data.user))
      setToken(data.access)
      setRefreshToken(data.refresh)
      setUser(data.user)
    }
    return data
  }

  const verifyEmail = async (payload: VerifyEmailPayload): Promise<VerifyEmailResponse> => {
    const data = await authApi.verifyEmail(payload)
    localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))

    setToken(data.access)
    setRefreshToken(data.refresh)
    setUser(data.user)
    return data
  }

  const resendVerification = async (payload: ResendVerificationPayload): Promise<ResendVerificationResponse> => {
    return await authApi.resendVerification(payload)
  }

  const loginWithGoogle = async (payload: GoogleAuthPayload): Promise<GoogleAuthResponse> => {
    const data = await authApi.googleAuth(payload)
    localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))

    setToken(data.access)
    setRefreshToken(data.refresh)
    setUser(data.user)
    return data
  }

  const loginWithGitHub = async (payload: GitHubAuthPayload): Promise<GitHubAuthResponse> => {
    const data = await authApi.githubAuth(payload)
    localStorage.setItem(ACCESS_TOKEN_KEY, data.access)
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh)
    localStorage.setItem(USER_KEY, JSON.stringify(data.user))

    setToken(data.access)
    setRefreshToken(data.refresh)
    setUser(data.user)
    return data
  }

  const logout = (): void => {
    clearAuthStorage()
    setUser(null)
    setToken(null)
    setRefreshToken(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        refreshToken,
        isAuthenticated: Boolean(token),
        isLoading,
        login,
        register,
        verifyEmail,
        resendVerification,
        loginWithGoogle,
        loginWithGitHub,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
