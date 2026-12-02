import { describe, expect, it } from 'vitest'
import { buildCalendar, sha256Hex } from './ics.ts'

const task = { id: 't1', text: 'Send Peter the revised quote, with seats; today', owner: 'Lerato', dueDate: '2026-11-25', sessionTitle: 'Brightwater check-in' }

describe('buildCalendar', () => {
  const ics = buildCalendar([task], new Date('2026-12-02T10:00:00Z'))

  it('writes an all-day event on the due date', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20261125\r\n')
    expect(ics).toContain('DTEND;VALUE=DATE:20261126\r\n')
    expect(ics).toContain('UID:t1@verbatim\r\n')
    expect(ics).toContain('DTSTAMP:20261202T100000Z\r\n')
  })

  it('escapes commas, semicolons and new lines', () => {
    expect(ics).toContain('SUMMARY:Send Peter the revised quote\\, with seats\\; today')
    expect(ics).toContain('Owner: Lerato\\nFrom: Brightwater check-in')
  })

  it('uses CRLF and keeps every line within the length limit', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    const long = buildCalendar([{ ...task, text: 'é'.repeat(200) }])
    for (const line of long.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })

  it('is a valid empty calendar when nothing is due', () => {
    expect(buildCalendar([])).not.toContain('VEVENT')
  })
})

describe('sha256Hex', () => {
  it('hashes like the database expects (64 hex characters)', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
