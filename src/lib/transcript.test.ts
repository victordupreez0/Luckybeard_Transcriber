import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseTranscript } from './transcript'

const sample = (name: string) => readFileSync(`samples/${name}`, 'utf8')

describe('parseTranscript', () => {
  it('reads speakers and cue times from a .vtt file, skipping headers', () => {
    const lines = parseTranscript(sample('messy.vtt'))
    expect(lines[0]).toEqual({ index: 0, speaker: 'Speaker 1', time: '00:00:01', text: 'ok can everyone hear me? I think Peter\'s still um' })
    expect(lines.some((l) => l.text.includes('WEBVTT') || l.text.includes('-->'))).toBe(false)
    expect(lines.find((l) => l.text.startsWith('Wednesday, no problem'))?.speaker).toBe('lerato m')
  })

  it('reads [time] Speaker: lines from a .txt file and keeps header lines as plain text', () => {
    const lines = parseTranscript(sample('clean.txt'))
    expect(lines[0]).toMatchObject({ speaker: null, text: 'Title: Sprint 24 Planning - Help Desk Platform' })
    expect(lines.find((l) => l.time === '09:01')).toMatchObject({ speaker: 'Ruben Pillay' })
  })

  it('reads **Speaker:** lines from a .md file and strips headings', () => {
    const lines = parseTranscript(sample('no-action-items.md'))
    expect(lines[0].text).toBe('Lunch & Learn: Accessibility Basics')
    expect(lines.find((l) => l.speaker === 'Kabelo Dlamini')?.text).toBe('Does that apply to disabled buttons too?')
  })

  it('numbers lines in order', () => {
    const lines = parseTranscript('a\n\nb\nc')
    expect(lines.map((l) => l.index)).toEqual([0, 1, 2])
  })
})
