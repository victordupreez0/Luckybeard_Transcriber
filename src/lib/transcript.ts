// Turns a raw transcript (.vtt, .txt or .md) into numbered lines with an
// optional speaker and timestamp. Lines are what source quotes link to.

export interface TranscriptLine {
  index: number
  speaker: string | null
  time: string | null
  text: string
}

// Header fields that look like "Name: text" but aren't speech.
const METADATA_KEYS = new Set(['title', 'date', 'attendees', 'presenter'])

const VTT_HEADER = /^(WEBVTT|Kind:|Language:|NOTE\b)/ // file metadata, not content
const VTT_CUE = /^(\d{2}:\d{2}:\d{2})\.\d{3}\s+-->/ // 00:00:57.200 --> ...
const VTT_VOICE = /^<v\s+([^>]+)>\s*(.*)$/i // <v Peter Daniels>text
const BRACKET_TIME = /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/ // [09:01] rest
const MD_SPEAKER = /^\*\*([^*]{1,60}?):?\*\*:?\s*(.+)$/ // **Naomi Botha:** text
const PLAIN_SPEAKER = /^([A-Z][\w.'-]*(?: [\w.'-]+){0,3}):\s+(.+)$/ // Ruben Pillay: text

export function parseTranscript(raw: string): TranscriptLine[] {
  const lines: TranscriptLine[] = []
  let pendingTime: string | null = null

  for (const rawLine of raw.split(/\r?\n/)) {
    let text = rawLine.trim()
    if (!text || VTT_HEADER.test(text) || /^-{3,}$/.test(text)) continue

    const cue = text.match(VTT_CUE)
    if (cue) {
      pendingTime = cue[1]
      continue
    }

    let time = pendingTime
    pendingTime = null
    let speaker: string | null = null

    const bracket = text.match(BRACKET_TIME)
    if (bracket) [, time, text] = bracket

    const voice = text.match(VTT_VOICE) ?? text.match(MD_SPEAKER) ?? text.match(PLAIN_SPEAKER)
    if (voice && !METADATA_KEYS.has(voice[1].trim().toLowerCase())) {
      speaker = voice[1].trim()
      text = voice[2].trim()
    }

    text = text.replace(/^#+\s*/, '') // markdown headings
    if (text) lines.push({ index: lines.length, speaker, time, text })
  }

  return lines
}
