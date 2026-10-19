import { describe, expect, it, vi } from 'vitest'
import {
  copyToClipboard,
  generateBranchName,
  generateCheckoutCommand,
  slugifyTitle,
} from './branch'

describe('branch utilities', () => {
  describe('slugifyTitle', () => {
    it('converts title to lowercase hyphen-separated slug', () => {
      expect(slugifyTitle('Implement Google OAuth 2.0 Auth')).toBe(
        'implement-google-oauth-2-0-auth'
      )
    })

    it('strips leading and trailing hyphens and spaces', () => {
      expect(slugifyTitle('  --Fix Bug in Login Modal--  ')).toBe(
        'fix-bug-in-login-modal'
      )
    })

    it('replaces multiple punctuation characters with single hyphen', () => {
      expect(slugifyTitle('Task #12: Support & Fix (API/UI)')).toBe(
        'task-12-support-fix-api-ui'
      )
    })

    it('truncates long slugs to maxLength without ending in hyphen', () => {
      const longTitle = 'This is an extremely long title that exceeds the maximum slug limit of characters'
      const slug = slugifyTitle(longTitle, 30)
      expect(slug.length).toBeLessThanOrEqual(30)
      expect(slug.endsWith('-')).toBe(false)
    })

    it('returns empty string for empty input', () => {
      expect(slugifyTitle('')).toBe('')
    })
  })

  describe('generateBranchName', () => {
    it('generates feature branch name with task key and title slug', () => {
      expect(
        generateBranchName('DT-12', 'Task Key Identifiers & Git Branch')
      ).toBe('feature/DT-12-task-key-identifiers-git-branch')
    })

    it('generates branch with just key if title is missing or empty', () => {
      expect(generateBranchName('DT-5', '')).toBe('feature/DT-5')
    })

    it('defaults to TASK if task key is empty', () => {
      expect(generateBranchName('', 'My Feature')).toBe('feature/TASK-my-feature')
    })
  })

  describe('generateCheckoutCommand', () => {
    it('generates git checkout command for a branch name', () => {
      expect(
        generateCheckoutCommand('feature/DT-12-task-key-identifiers')
      ).toBe('git checkout -b feature/DT-12-task-key-identifiers')
    })
  })

  describe('copyToClipboard', () => {
    it('returns false for empty text', async () => {
      const result = await copyToClipboard('')
      expect(result).toBe(false)
    })

    it('calls navigator.clipboard.writeText if available', async () => {
      const writeTextMock = vi.fn().mockResolvedValue(undefined)
      const originalNavigator = globalThis.navigator
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          clipboard: {
            writeText: writeTextMock,
          },
        },
        configurable: true,
        writable: true,
      })

      try {
        const result = await copyToClipboard('git checkout -b feature/DT-1')
        expect(writeTextMock).toHaveBeenCalledWith('git checkout -b feature/DT-1')
        expect(result).toBe(true)
      } finally {
        Object.defineProperty(globalThis, 'navigator', {
          value: originalNavigator,
          configurable: true,
          writable: true,
        })
      }
    })
  })
})
