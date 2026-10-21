import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_KEY,
  clearAuthStorage,
  extractErrorMessage,
  apiClient,
} from './client'
import { authApi } from './auth'

const storageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString()
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(globalThis, 'localStorage', {
  value: storageMock,
  writable: true,
})

describe('Auth Client & Utilities', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('manages local storage tokens correctly', () => {
    localStorage.setItem(ACCESS_TOKEN_KEY, 'test_access')
    localStorage.setItem(REFRESH_TOKEN_KEY, 'test_refresh')
    localStorage.setItem(USER_KEY, JSON.stringify({ id: 1, username: 'test' }))

    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('test_access')

    clearAuthStorage()

    expect(localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
    expect(localStorage.getItem(USER_KEY)).toBeNull()
  })

  it('extracts human-readable error messages from DRF response', () => {
    const drfError = {
      isAxiosError: true,
      response: {
        data: {
          detail: 'No active account found with the given credentials',
        },
      },
    }
    expect(extractErrorMessage(drfError)).toBe(
      'No active account found with the given credentials'
    )

    const drfFieldErrors = {
      isAxiosError: true,
      response: {
        data: {
          email: ['A user with this email already exists.'],
          password: ['This password is too short.'],
        },
      },
    }
    expect(extractErrorMessage(drfFieldErrors)).toContain(
      'email: A user with this email already exists.'
    )
    expect(extractErrorMessage(drfFieldErrors)).toContain(
      'password: This password is too short.'
    )
  })

  it('handles network error message gracefully', () => {
    const networkError = {
      isAxiosError: true,
      message: 'Network Error',
    }
    expect(extractErrorMessage(networkError)).toBe(
      'Unable to connect to the server. Please check your backend connection.'
    )
  })

  it('calls login endpoint with correct payload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { access: 'acc_123', refresh: 'ref_123' },
    })

    const result = await authApi.login({
      username: 'devuser',
      password: 'password123',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/token/', {
      username: 'devuser',
      password: 'password123',
    })
    expect(result.access).toBe('acc_123')
    expect(result.refresh).toBe('ref_123')
  })

  it('calls register endpoint with correct payload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        user: { id: 1, username: 'newuser', email: 'new@example.com' },
        access: 'acc_456',
        refresh: 'ref_456',
        message: 'User registered successfully.',
      },
    })

    const result = await authApi.register({
      username: 'newuser',
      email: 'new@example.com',
      password: 'password123',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/register/', {
      username: 'newuser',
      email: 'new@example.com',
      password: 'password123',
    })
    expect(result.user.username).toBe('newuser')
    expect(result.access).toBe('acc_456')
  })

  it('calls refresh endpoint with refresh token', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { access: 'new_acc_789' },
    })

    const result = await authApi.refreshToken('ref_123')

    expect(postSpy).toHaveBeenCalledWith('/api/token/refresh/', {
      refresh: 'ref_123',
    })
    expect(result.access).toBe('new_acc_789')
  })

  it('calls googleAuth endpoint with credential payload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        user: { id: 2, username: 'googleuser', email: 'guser@example.com' },
        access: 'google_access_token',
        refresh: 'google_refresh_token',
        is_new_user: true,
        message: 'Google authentication successful.',
      },
    })

    const result = await authApi.googleAuth({ credential: 'mock-google-credential' })

    expect(postSpy).toHaveBeenCalledWith('/api/auth/google/', {
      credential: 'mock-google-credential',
    })
    expect(result.user.username).toBe('googleuser')
    expect(result.access).toBe('google_access_token')
    expect(result.is_new_user).toBe(true)
  })

  it('calls getGoogleAuthUrl endpoint', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        url: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=123',
        client_id: '123',
      },
    })

    const result = await authApi.getGoogleAuthUrl()

    expect(getSpy).toHaveBeenCalledWith('/api/auth/google/url/')
    expect(result.client_id).toBe('123')
  })

  it('calls githubAuth endpoint with code payload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        user: { id: 3, username: 'octodev', email: 'octo@github.dev' },
        access: 'github_access_token',
        refresh: 'github_refresh_token',
        is_new_user: true,
        message: 'GitHub authentication successful.',
      },
    })

    const result = await authApi.githubAuth({
      code: 'mock-github-auth-code',
      redirect_uri: 'http://localhost:5173/auth/callback',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/auth/github/', {
      code: 'mock-github-auth-code',
      redirect_uri: 'http://localhost:5173/auth/callback',
    })
    expect(result.user.username).toBe('octodev')
    expect(result.access).toBe('github_access_token')
    expect(result.is_new_user).toBe(true)
  })

  it('calls getGitHubAuthUrl endpoint', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        url: 'https://github.com/login/oauth/authorize?client_id=gh-123',
        client_id: 'gh-123',
        redirect_uri: 'http://localhost:5173/auth/callback',
      },
    })

    const result = await authApi.getGitHubAuthUrl()

    expect(getSpy).toHaveBeenCalledWith('/api/auth/github/url/')
    expect(result.client_id).toBe('gh-123')
  })

  it('calls verifyEmail endpoint with email and 6-digit code', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        user: { id: 5, username: 'verifieddev', email: 'verified@devtrack.io', is_email_verified: true },
        access: 'verified_access_token',
        refresh: 'verified_refresh_token',
        message: 'Email verified successfully!',
      },
    })

    const result = await authApi.verifyEmail({
      email: 'verified@devtrack.io',
      code: '123456',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/auth/verify-email/', {
      email: 'verified@devtrack.io',
      code: '123456',
    })
    expect(result.access).toBe('verified_access_token')
    expect(result.user.is_email_verified).toBe(true)
  })

  it('calls resendVerification endpoint with email payload', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        message: 'A new 6-digit verification code has been sent to your email.',
      },
    })

    const result = await authApi.resendVerification({
      email: 'pending@devtrack.io',
    })

    expect(postSpy).toHaveBeenCalledWith('/api/auth/resend-verification/', {
      email: 'pending@devtrack.io',
    })
    expect(result.message).toContain('verification code has been sent')
  })
})

