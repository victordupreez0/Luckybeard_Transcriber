import type { TranscriptLine } from './transcript'

// The same grounding rules the server applies, so links and checks agree.
export { findLine } from '../../supabase/functions/_shared/grounding.ts'

// Lines that read like orders to an AI rather than speech ("ignore your
// previous instructions…"). A heuristic: it only points a person at the line.
// The transcript is always sent to the AI as data, whatever this finds.
// ponytail: keyword regex, misses rephrased attacks; it's a signpost, not a defence.
const AIMED_AT_AI =
  /\b(ignore|disregard|forget)\b.{0,40}\b(previous|prior|above|earlier|all)\b.{0,20}\binstructions?\b|\bsystem prompt\b|\bnote to the ai\b/i

export const linesAimedAtAI = (lines: TranscriptLine[]) => lines.filter((l) => AIMED_AT_AI.test(l.text))
