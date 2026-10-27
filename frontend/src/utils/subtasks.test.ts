import { describe, expect, it } from 'vitest'
import type { Subtask } from '@/api/types'
import { getChecklistProgress, getSubtaskListProgress, toggleSubtaskInList } from './subtasks'

function makeSubtask(id: number, isCompleted: boolean): Subtask {
  return {
    id,
    title: `Item ${id}`,
    is_completed: isCompleted,
    position: id,
    created_at: '2026-10-27T10:00:00Z',
    updated_at: '2026-10-27T10:00:00Z',
  }
}

describe('getChecklistProgress', () => {
  it('formats the "3 of 5 completed - 60%" label', () => {
    expect(getChecklistProgress(3, 5)).toEqual({
      completed: 3,
      total: 5,
      percent: 60,
      label: '3 of 5 completed - 60%',
    })
  })

  it('handles empty checklists and rounds percentages', () => {
    expect(getChecklistProgress(0, 0).percent).toBe(0)
    expect(getChecklistProgress(1, 3).percent).toBe(33)
    expect(getChecklistProgress(2, 3).percent).toBe(67)
  })

  it('clamps inconsistent counts', () => {
    expect(getChecklistProgress(7, 5).completed).toBe(5)
    expect(getChecklistProgress(-1, 5).completed).toBe(0)
  })
})

describe('checklist toggles', () => {
  const items = [makeSubtask(1, false), makeSubtask(2, true), makeSubtask(3, false)]

  it('flips only the toggled item without mutating the original list', () => {
    const toggled = toggleSubtaskInList(items, 1)
    expect(toggled.map((s) => s.is_completed)).toEqual([true, true, false])
    expect(items[0].is_completed).toBe(false)
  })

  it('toggling twice restores the original state', () => {
    expect(toggleSubtaskInList(toggleSubtaskInList(items, 2), 2)).toEqual(items)
  })

  it('updates progress as items are toggled', () => {
    expect(getSubtaskListProgress(items).label).toBe('1 of 3 completed - 33%')
    expect(getSubtaskListProgress(toggleSubtaskInList(items, 3)).label).toBe('2 of 3 completed - 67%')
  })
})
