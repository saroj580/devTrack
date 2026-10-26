export type OAuthProvider = 'google' | 'github'

const OAUTH_STATE_KEY = 'devtrack_oauth_state'

export function createOAuthState(provider: OAuthProvider): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  const state = `${provider}.${nonce}`
  try {
    sessionStorage.setItem(OAUTH_STATE_KEY, state)
  } catch {
    // Without storage the callback cannot verify the state and will reject the sign-in
  }
  return state
}

export function readOAuthState(returnedState: string | null): OAuthProvider | null {
  let stored: string | null
  try {
    stored = sessionStorage.getItem(OAUTH_STATE_KEY)
  } catch {
    return null
  }
  if (!stored || !returnedState || stored !== returnedState) {
    return null
  }
  const provider = stored.split('.')[0]
  return provider === 'google' || provider === 'github' ? provider : null
}

export function clearOAuthState(): void {
  try {
    sessionStorage.removeItem(OAUTH_STATE_KEY)
  } catch {
    // Nothing to clear
  }
}

export function withOAuthState(authUrl: string, state: string): string {
  const parsed = new URL(authUrl)
  parsed.searchParams.set('state', state)
  return parsed.toString()
}
