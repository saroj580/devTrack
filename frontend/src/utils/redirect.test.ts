import { describe, expect, it } from 'vitest'
import { getSafeRedirect } from './redirect'

describe('getSafeRedirect', () => {
  it('allows same-origin relative paths with query strings', () => {
    expect(getSafeRedirect('/accept-invite?token=abc')).toBe('/accept-invite?token=abc')
    expect(getSafeRedirect('/dashboard')).toBe('/dashboard')
  })

  it('rejects external and protocol-relative URLs', () => {
    expect(getSafeRedirect('https://evil.example.com')).toBeNull()
    expect(getSafeRedirect('//evil.example.com')).toBeNull()
    expect(getSafeRedirect('/\\evil.example.com')).toBeNull()
    expect(getSafeRedirect('javascript:alert(1)')).toBeNull()
  })

  it('returns null for empty values', () => {
    expect(getSafeRedirect(null)).toBeNull()
    expect(getSafeRedirect(undefined)).toBeNull()
    expect(getSafeRedirect('')).toBeNull()
  })
})
