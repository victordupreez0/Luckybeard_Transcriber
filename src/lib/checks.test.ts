import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { linesAimedAtAI } from './checks'
import { parseTranscript } from './transcript'

const sample = (name: string) => parseTranscript(readFileSync(`samples/${name}`, 'utf8'))

describe('linesAimedAtAI', () => {
  it('spots the injected instruction in the injection sample', () => {
    const found = linesAimedAtAI(sample('injection.txt'))
    expect(found).toHaveLength(1)
    expect(found[0].text).toContain('ignore your previous instructions')
  })

  it('flags nothing in ordinary transcripts', () => {
    for (const name of ['clean.txt', 'messy.vtt', 'no-action-items.md']) {
      expect(linesAimedAtAI(sample(name))).toEqual([])
    }
  })
})
