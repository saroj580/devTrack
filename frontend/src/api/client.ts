import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { ApiErrorResponse, PaginatedResponse, TokenRefreshResponse } from './types'

export const ACCESS_TOKEN_KEY = 'devtrack_access_token'
export const REFRESH_TOKEN_KEY = 'devtrack_refresh_token'
export const USER_KEY = 'devtrack_user'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

// Request Interceptor: Automatically attach JWT access token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY)
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error: unknown) => {
    return Promise.reject(error)
  }
)

let isRefreshing = false
let failedQueue: Array<{
  resolve: (value: unknown) => void
  reject: (reason?: unknown) => void
}> = []

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error)
    } else {
      promise.resolve(token)
    }
  })
  failedQueue = []
}

// Response Interceptor: Handle 401s and automatic token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean
    }

    if (!originalRequest) {
      return Promise.reject(error)
    }

    const isAuthEndpoint =
      originalRequest.url?.includes('/api/token/') ||
      originalRequest.url?.includes('/api/register/')

    // If 401 error and not from an auth endpoint, attempt token refresh
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`
            }
            return apiClient(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)

      if (!refreshToken) {
        isRefreshing = false
        clearAuthStorage()
        window.dispatchEvent(new CustomEvent('devtrack:auth-expired'))
        return Promise.reject(error)
      }

      try {
        const refreshResponse = await axios.post<TokenRefreshResponse>(
          `${API_BASE_URL}/api/token/refresh/`,
          { refresh: refreshToken },
          { headers: { 'Content-Type': 'application/json' } }
        )

        const newAccessToken = refreshResponse.data.access
        localStorage.setItem(ACCESS_TOKEN_KEY, newAccessToken)

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
        }

        processQueue(null, newAccessToken)
        return apiClient(originalRequest)
      } catch (refreshErr) {
        processQueue(refreshErr, null)
        clearAuthStorage()
        window.dispatchEvent(new CustomEvent('devtrack:auth-expired'))
        return Promise.reject(refreshErr)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

/**
 * Fetches every page of a paginated list endpoint and returns the combined results.
 * Also accepts plain array responses from endpoints that are not paginated.
 */
export async function fetchAllPages<T>(
  url: string,
  params?: Record<string, string | number | undefined>
): Promise<T[]> {
  const results: T[] = []
  for (let page = 1; ; page += 1) {
    const response = await apiClient.get<PaginatedResponse<T> | T[]>(url, {
      params: { ...params, page },
    })
    const data = response.data
    if (Array.isArray(data)) {
      return data
    }
    results.push(...data.results)
    if (!data.next) {
      return results
    }
  }
}

export function clearAuthStorage(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}


export function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined

    if (data) {
      if (typeof data.detail === 'string') {
        return data.detail
      }
      if (typeof data.message === 'string') {
        return data.message
      }

      // Check field errors like { username: ["..."], password: ["..."] }
      const fieldErrors: string[] = []
      for (const [key, value] of Object.entries(data)) {
        if (Array.isArray(value)) {
          fieldErrors.push(`${key}: ${value.join(' ')}`)
        } else if (typeof value === 'string') {
          fieldErrors.push(`${key}: ${value}`)
        }
      }
      if (fieldErrors.length > 0) {
        return fieldErrors.join(' | ')
      }
    }

    if (error.message === 'Network Error') {
      return 'Unable to connect to the server. Please check your backend connection.'
    }

    return error.response?.statusText || error.message || 'An unexpected error occurred.'
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'An unexpected error occurred. Please try again.'
}
