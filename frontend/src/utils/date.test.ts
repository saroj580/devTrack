import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getTaskUrgency, toDateInputValue } from './date'

describe('date and urgency utilities', () => {
  beforeEach(() => {
    // Mock system time to 2026-10-19T12:00:00Z
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 19, 12, 0, 0))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('getTaskUrgency', () => {
    it('returns null for missing, null, or invalid due date', () => {
      expect(getTaskUrgency(null)).toBeNull()
      expect(getTaskUrgency(undefined)).toBeNull()
      expect(getTaskUrgency('invalid-date')).toBeNull()
    })

    it('returns COMPLETED status when task is DONE regardless of due date', () => {
      const urgency = getTaskUrgency(
        new Date(2026, 9, 15).toISOString(),
        'DONE'
      )
      expect(urgency?.status).toBe('COMPLETED')
      expect(urgency?.label).toBe('Completed')
    })

    it('returns OVERDUE status when due date is in the past', () => {
      const twoDaysAgo = new Date(2026, 9, 17).toISOString()
      const urgency = getTaskUrgency(twoDaysAgo, 'IN_PROGRESS')
      expect(urgency?.status).toBe('OVERDUE')
      expect(urgency?.label).toContain('Overdue')
      expect(urgency?.badgeClass).toContain('text-red-700')
    })

    it('returns DUE_TODAY status when due date is today', () => {
      const today = new Date(2026, 9, 19).toISOString()
      const urgency = getTaskUrgency(today, 'BACKLOG')
      expect(urgency?.status).toBe('DUE_TODAY')
      expect(urgency?.label).toBe('Due Today')
      expect(urgency?.badgeClass).toContain('text-amber-700')
    })

    it('returns UPCOMING with Due Tomorrow when due date is tomorrow', () => {
      const tomorrow = new Date(2026, 9, 20).toISOString()
      const urgency = getTaskUrgency(tomorrow, 'IN_PROGRESS')
      expect(urgency?.status).toBe('UPCOMING')
      expect(urgency?.label).toBe('Due Tomorrow')
      expect(urgency?.badgeClass).toContain('text-blue-700')
    })

    it('returns UPCOMING with formatted date when due date is further in future', () => {
      const nextWeek = new Date(2026, 9, 26).toISOString()
      const urgency = getTaskUrgency(nextWeek, 'REVIEW')
      expect(urgency?.status).toBe('UPCOMING')
      expect(urgency?.label).toContain('Due')
      expect(urgency?.badgeClass).toContain('text-slate-600')
    })
  })

  describe('toDateInputValue', () => {
    it('formats ISO date to YYYY-MM-DD', () => {
      expect(toDateInputValue('2026-10-25T14:30:00.000Z')).toBe('2026-10-25')
    })

    it('returns empty string for null, undefined or invalid input', () => {
      expect(toDateInputValue(null)).toBe('')
      expect(toDateInputValue(undefined)).toBe('')
      expect(toDateInputValue('invalid')).toBe('')
    })
  })
})
