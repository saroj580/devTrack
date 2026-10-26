import { beforeEach, describe, expect, it } from 'vitest'
import { clearOAuthState, createOAuthState, readOAuthState, withOAuthState } from './oauthState'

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

Object.defineProperty(globalThis, 'sessionStorage', {
  value: storageMock,
  writable: true,
})

describe('OAuth state', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('accepts the state this browser issued and reports its provider', () => {
    const state = createOAuthState('github')
    expect(state).toMatch(/^github\.[0-9a-f]{32}$/)
    expect(readOAuthState(state)).toBe('github')
  })

  it('generates a different state for every sign-in attempt', () => {
    const first = createOAuthState('google')
    const second = createOAuthState('google')
    expect(first).not.toBe(second)
    expect(readOAuthState(first)).toBeNull()
    expect(readOAuthState(second)).toBe('google')
  })

  it('rejects forged, missing, or legacy fixed states', () => {
    createOAuthState('google')
    expect(readOAuthState('google')).toBeNull()
    expect(readOAuthState('google.deadbeef')).toBeNull()
    expect(readOAuthState(null)).toBeNull()
  })

  it('rejects any state once it has been cleared', () => {
    const state = createOAuthState('google')
    clearOAuthState()
    expect(readOAuthState(state)).toBeNull()
  })

  it('sets or replaces the state parameter on an authorization URL', () => {
    const url = withOAuthState('https://accounts.google.com/o/oauth2/v2/auth?client_id=1&state=google', 'google.abc')
    const parsed = new URL(url)
    expect(parsed.searchParams.get('state')).toBe('google.abc')
    expect(parsed.searchParams.get('client_id')).toBe('1')
  })
})
