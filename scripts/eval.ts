// Accuracy eval: runs the real analysis pipeline on the sample transcripts
// and scores it against the hand-labelled answers in samples/labels.ts.
//
//   npm run eval              uses OPENROUTER_API_KEY from .env (real models)
//   npm run eval -- --dry-run feeds the labels back in as the "AI" answer,
//                             which must score 100%: a check on the scorer itself
//
// Writes the results to docs/eval-results.md as well as printing them.
import { writeFileSync } from 'node:fs'
import { analyseTranscript, DEFAULT_MODELS, type Analysis } from '../supabase/functions/_shared/ai.ts'
import { checkOwner, isGrounded, normalise } from '../supabase/functions/_shared/grounding.ts'
import { decisions as labelledDecisions, sessions, tasks as labelledTasks } from '../samples/labels.ts'
import type { Task } from '../src/types.ts'

const dryRun = process.argv.includes('--dry-run')
const apiKey = process.env.OPENROUTER_API_KEY
if (!dryRun && !apiKey) {
  console.error('Set OPENROUTER_API_KEY in .env, or run with --dry-run.')
  process.exit(1)
}
const models = process.env.OPENROUTER_MODELS?.split(',').map((m) => m.trim()).filter(Boolean) ?? DEFAULT_MODELS
const SAMPLES = ['s-brightwater', 's-sprint-24', 's-accessibility', 's-vendors']

// How alike two bits of text are: shared words over all words (0 to 1).
const words = (text: string | null) => new Set(normalise(text ?? '').split(' ').filter(Boolean))
function overlap(a: string | null, b: string | null) {
  const x = words(a)
  const y = words(b)
  const shared = [...x].filter((w) => y.has(w)).length
  return shared / (new Set([...x, ...y]).size || 1)
}
const sameName = (a: string | null, b: string | null) => normalise(a ?? '') === normalise(b ?? '')

// Pairs each labelled task with the AI task that best matches its quote or text.
function match(expected: Task[], found: Analysis['tasks']) {
  const free = new Set(found.map((_, i) => i))
  const pairs: { expected: Task; index: number }[] = []
  for (const e of expected) {
    let best = -1
    let bestScore = 0.3 // below this, it isn't the same task
    for (const i of free) {
      const score = Math.max(overlap(e.quote, found[i].quote), overlap(e.text, found[i].text))
      if (score > bestScore) [best, bestScore] = [i, score]
    }
    if (best >= 0) {
      free.delete(best)
      pairs.push({ expected: e, index: best })
    }
  }
  return { pairs, extra: free.size }
}

// In a dry run, the "AI" answers with the labels, owners and phrases as said.
function labelsAsAi(sessionId: string): typeof fetch {
  const replies = [
    { summary: sessions.find((s) => s.id === sessionId)!.summary, decisions: labelledDecisions.filter((d) => d.sessionId === sessionId) },
    { tasks: labelledTasks.filter((t) => t.sessionId === sessionId).map((t) => ({ text: t.text, owner: t.owner, due_phrase: t.duePhrase, quote: t.quote })) },
  ]
  return (async () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(replies.shift()) } }] }))) as unknown as typeof fetch
}

const pct = (n: number, d: number) => (d === 0 ? 'n/a' : `${Math.round((100 * n) / d)}%`)
const rows: string[][] = []
const totals = { expected: 0, found: 0, extra: 0, ownerRaw: 0, ownerChecked: 0, date: 0, dated: 0, ungrounded: 0, caught: 0, decisions: 0, decisionsFound: 0 }

for (const id of SAMPLES) {
  const session = sessions.find((s) => s.id === id)!
  process.stdout.write(`Analysing "${session.title}"… `)
  const result = await analyseTranscript(
    { transcript: session.transcript, sessionDate: session.sessionDate },
    dryRun ? { apiKey: 'dry-run', models: ['labels'], fetch: labelsAsAi(id) } : { apiKey: apiKey!, models },
  ).catch((error) => {
    console.log(`failed: ${error.message}`)
    return null
  })
  if (!result) {
    rows.push([session.title, 'failed', '', '', '', '', ''])
    continue
  }
  console.log(`done (${result.models.join(', ')})`)

  const expected = labelledTasks.filter((t) => t.sessionId === id)
  const { pairs, extra } = match(expected, result.tasks)
  const ownerRaw = pairs.filter((p) => sameName(result.rawTasks[p.index].owner, p.expected.owner)).length
  const ownerChecked = pairs.filter((p) => sameName(result.tasks[p.index].owner, p.expected.owner)).length
  const dated = pairs.filter((p) => p.expected.dueDate !== null || p.expected.reviewReasons.includes('vague_date'))
  const dateOk = dated.filter((p) => result.tasks[p.index].due_date === p.expected.dueDate).length

  // Tasks where the AI said something the transcript doesn't back up (a quote,
  // owner or due phrase that isn't in it), and how many of those were flagged.
  // rawTasks[i] and tasks[i] are the same task before and after the checks.
  const unsupported = result.rawTasks
    .map((t, i) => ({ i, bad: !isGrounded(t.quote, session.transcript) || checkOwner(t.owner, session.transcript).reason === 'owner_not_in_transcript' || (!!t.due_phrase && !isGrounded(t.due_phrase, session.transcript)) }))
    .filter((x) => x.bad)
  const caught = unsupported.filter((x) => result.tasks[x.i].review_reasons.length > 0).length

  const decisionsExpected = labelledDecisions.filter((d) => d.sessionId === id)
  const decisionsFound = decisionsExpected.filter((d) => result.decisions.some((x) => Math.max(overlap(d.quote, x.quote), overlap(d.text, x.text)) > 0.3)).length

  totals.expected += expected.length
  totals.found += pairs.length
  totals.extra += extra
  totals.ownerRaw += ownerRaw
  totals.ownerChecked += ownerChecked
  totals.date += dateOk
  totals.dated += dated.length
  totals.ungrounded += unsupported.length
  totals.caught += caught
  totals.decisions += decisionsExpected.length
  totals.decisionsFound += decisionsFound

  rows.push([
    session.title,
    `${pairs.length}/${expected.length}${extra ? ` (+${extra} extra)` : ''}`,
    `${decisionsFound}/${decisionsExpected.length}`,
    `${pct(ownerRaw, pairs.length)} → ${pct(ownerChecked, pairs.length)}`,
    pct(dateOk, dated.length),
    `${caught}/${unsupported.length}`,
  ])
}

const header = ['Sample', 'Tasks found', 'Decisions found', 'Owner right (AI → after checks)', 'Due date right', 'Unsupported claims flagged']
rows.push([
  '**All**',
  `${totals.found}/${totals.expected}${totals.extra ? ` (+${totals.extra} extra)` : ''}`,
  `${totals.decisionsFound}/${totals.decisions}`,
  `${pct(totals.ownerRaw, totals.found)} → ${pct(totals.ownerChecked, totals.found)}`,
  pct(totals.date, totals.dated),
  `${totals.caught}/${totals.ungrounded}`,
])

const table = [header, header.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n')
const report = `# Eval results

${dryRun ? 'Dry run: the hand labels fed back in as the AI\'s answer, to check the scorer. Not a measure of any model.' : `Models: ${models.join(', ')}`}
Run on ${new Date().toISOString().slice(0, 10)} with \`npm run eval${dryRun ? ' -- --dry-run' : ''}\`.

${table}

- **Tasks found**: labelled tasks the AI also found (matched by quote or wording). Extra = tasks the labels don't have.
- **Owner right**: on matched tasks, the AI's owner, then the owner after the grounding checks removed invented names.
- **Due date right**: on matched tasks that had a due phrase, the date code worked out (vague ones should stay blank).
- **Unsupported claims flagged**: tasks whose quote, owner or due phrase isn't in the transcript, and how many the checks flagged.

Labels are one careful reading of each transcript, so "extra" tasks aren't always wrong.
`
console.log(`\n${table}\n`)
writeFileSync(new URL('../docs/eval-results.md', import.meta.url), report)
console.log('Written to docs/eval-results.md')
