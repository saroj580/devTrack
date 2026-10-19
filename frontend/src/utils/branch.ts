/**
 * Branch name and git utilities for developer workflow.
 */

/**
 * Sanitizes a task title into a git-branch-safe slug.
 * Trims whitespace, lowercases, replaces non-alphanumeric chars with hyphens,
 * removes consecutive and trailing hyphens, and truncates to max 40 chars.
 */
export function slugifyTitle(title: string, maxLength = 40): string {
  if (!title) return ''
  const sanitized = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return sanitized.slice(0, maxLength).replace(/-+$/, '')
}

/**
 * Generates a standard git branch name from a task key and title.
 * Format: `feature/{taskKey}-{slug}` or `feature/{taskKey}` if slug is empty.
 */
export function generateBranchName(taskKey: string, title?: string): string {
  const cleanKey = taskKey?.trim() || 'TASK'
  const slug = title ? slugifyTitle(title) : ''
  return slug ? `feature/${cleanKey}-${slug}` : `feature/${cleanKey}`
}

/**
 * Generates the terminal command to checkout and create a new branch.
 * Format: `git checkout -b {branchName}`
 */
export function generateCheckoutCommand(branchName: string): string {
  return `git checkout -b ${branchName.trim()}`
}

/**
 * Copies text to the system clipboard with fallbacks.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false
  try {
    if (typeof navigator !== 'undefined' && navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof document !== 'undefined') {
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.position = 'fixed'
      textArea.style.left = '-999999px'
      textArea.style.top = '-999999px'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      const successful = document.execCommand('copy')
      document.body.removeChild(textArea)
      return successful
    }
  } catch {
    return false
  }
  return false
}
