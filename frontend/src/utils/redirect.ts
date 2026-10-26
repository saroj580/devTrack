const POST_LOGIN_REDIRECT_KEY = 'devtrack_post_login_redirect'

/**
 * Returns the path only if it is a same-origin relative path (e.g. "/accept-invite?token=..."),
 * preventing open redirects to external sites.
 */
export function getSafeRedirect(path: string | null | undefined): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) {
    return null
  }
  return path
}

/**
 * Persists where to go after an OAuth round-trip, since the provider redirect drops router state.
 */
export function rememberPostLoginRedirect(path: string | null): void {
  try {
    const safePath = getSafeRedirect(path)
    if (safePath) {
      sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, safePath)
    } else {
      sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
    }
  } catch {
    // Storage may be unavailable (private mode); fall back to the default redirect
  }
}

/**
 * Reads and clears the stored post-login redirect.
 */
export function consumePostLoginRedirect(): string | null {
  try {
    const stored = sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY)
    sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY)
    return getSafeRedirect(stored)
  } catch {
    return null
  }
}
