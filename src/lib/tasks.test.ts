import { describe, expect, it } from 'vitest'
import type { Task } from '../types'
import { NO_OWNER, groupTasks, isOverdue, matchesFilters, type TaskFilters } from './tasks'

const today = '2026-12-02'
const make = (over: Partial<Task>): Task => ({
  id: 'x', sessionId: 's', text: 't', owner: 'Sipho', dueDate: null, duePhrase: null,
  quote: null, status: 'todo', reviewReasons: [], origin: 'ai', ...over,
})
const all: TaskFilters = { status: 'all', owner: null, overdue: false, review: false }

describe('tasks', () => {
  it('only counts unfinished tasks with a past date as overdue', () => {
    expect(isOverdue(make({ dueDate: '2026-12-01' }), today)).toBe(true)
    expect(isOverdue(make({ dueDate: today }), today)).toBe(false)
    expect(isOverdue(make({ dueDate: '2026-12-01', status: 'done' }), today)).toBe(false)
  })

  it('filters by status, owner, overdue and review', () => {
    expect(matchesFilters(make({ status: 'done' }), { ...all, status: 'open' }, today)).toBe(false)
    expect(matchesFilters(make({ owner: null }), { ...all, owner: NO_OWNER }, today)).toBe(true)
    expect(matchesFilters(make({ owner: 'Lerato' }), { ...all, owner: 'Sipho' }, today)).toBe(false)
    expect(matchesFilters(make({ dueDate: '2026-11-01' }), { ...all, overdue: true }, today)).toBe(true)
    expect(matchesFilters(make({ reviewReasons: ['no_owner'] }), { ...all, review: true }, today)).toBe(true)
  })

  it('groups overdue first and done last', () => {
    const groups = groupTasks([make({ status: 'done' }), make({ dueDate: '2026-11-01' }), make({})], today)
    expect(groups.map((g) => g.label)).toEqual(['Overdue', 'No due date', 'Done'])
  })
})
