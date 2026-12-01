# Design: Grounded Meeting Notes

> Paste a meeting transcript, get a summary, decisions and action items.
> The AI does the reading. **The code checks every claim against the transcript** before you trust it.

Structured around five questions: what users do, what gets stored, who sees what,
what talks to the outside world, and what the smallest end-to-end version is.

---

## 1. What does the user *do*? (verbs → screens)

| Verb | Screen |
|---|---|
| Register, log in, log out, delete account | `/login`, `/register`, `/settings` |
| Paste or upload (.txt/.vtt/.md) a transcript with a title and date | `/meetings/new` |
| See the AI result, with each item's source quote | `/meetings/:id` |
| Retry a failed analysis | `/meetings/:id` |
| Edit summary, decisions, items (text, owner, due date, status); add, delete, tick off | `/meetings/:id` |
| See all open items across meetings, filter by status / owner / overdue | `/items` |
| See all meetings | `/meetings` |

## 2. What gets *stored*? (nouns → tables)

```
auth.users (Supabase owns this: email, bcrypt password hash)
   │ 1:1
profiles        id (= auth.users.id), display_name, deleted_at
   │ 1:n
meetings        id, user_id, title, meeting_date, transcript, summary, created_at
   │ 1:n
analysis_runs   id, meeting_id, user_id, status (pending|running|succeeded|failed),
                model, error, created_at, finished_at
decisions       id, meeting_id, user_id, text, quote, tentative, grounded
action_items    id, meeting_id, user_id, text, owner, due_date, due_phrase,
                quote, source_line, status (todo|in_progress|done),
                needs_review, review_reasons[], origin (ai|manual)
```

**Why `user_id` on every table, not just `meetings`?** RLS policies become a one-liner
(`user_id = auth.uid()`) with no joins. Trade-off: a little duplication. We guard it with an insert check
that the parent meeting belongs to the same user.

**Why is `summary` on `meetings` and not on the run?** The user edits it. The run is a log of what
the AI did; the meeting is the user's current truth.

## 3. Who can see *what*? (security)

- **RLS on every table:** `select/insert/update/delete` only where `user_id = auth.uid()`.
  Changing an ID in a URL returns nothing, because the *database* filters it, not my React code.
- **Server-side validation = Postgres CHECK constraints** (title 1–200 chars, transcript 1–200k chars,
  status in the enum…). Even a raw API call that skips the UI can't store bad data.
- **Passwords:** Supabase Auth (bcrypt). Session in the Supabase client (JWT and refresh token).
- **Soft delete:** an edge function `delete-account` sets `profiles.deleted_at` and **bans** the auth user,
  so login fails, while the data stays (recoverable, auditable). Known edge: the same email can't re-register.
  That's deliberate and documented.
- **API key:** only lives in edge function secrets. Never in the browser, never in git.
- **AI isolation:** every OpenRouter call is stateless and contains exactly one transcript, loaded
  **with the user's own JWT**, so RLS applies to the AI path too. No shared chat history, no cross-user cache.

## 4. What talks to the outside world, and what if it fails?

**The analysis flow** (edge function `analyze`):

```
1. Client saves meeting (transcript stored)   ← transcript can never be lost after this
2. Client calls analyze(meeting_id) with the user's JWT
3. Function inserts analysis_run (running)
4. Loads transcript via RLS client → calls OpenRouter (fallback model list, timeout)
5. Parse JSON → Zod validate → grounding checks → resolve dates
6. Write summary / decisions / items, run = succeeded
   Any failure at 4–6 → run = failed + reason. Transcript untouched. UI shows "Retry".
```

| Failure | What the user sees |
|---|---|
| OpenRouter slow / timeout | "Analysis timed out" + Retry |
| 429 rate limit / out of budget | try next model in fallback list; then "AI busy, try again" + Retry |
| Not JSON / fails Zod | "AI returned something unusable" + Retry. Raw output logged in the run, not saved as data |
| Partially valid | valid sections saved, broken section flagged |
| Valid but empty items | "No action items found": a **normal** state, not an error |

### The grounding checks (the core of the app)

Pure functions in `supabase/functions/_shared/grounding.ts`, no imports, tested with Vitest.

| Check | Rule | If it fails |
|---|---|---|
| `isGrounded(quote, transcript)` | normalised quote appears in the normalised transcript | item flagged `quote_not_found` |
| `ownerInTranscript(owner, transcript)` | name appears in the transcript | owner set to blank, flag `owner_not_in_transcript` |
| missing owner | AI returned none | flag `no_owner` |
| `resolveDue(phrase, meetingDate)` | "Wednesday" → next Wed after meeting; "23 November" → date; "next week" → **null** | flag `vague_date` |
| `due_phrase` grounded | phrase must appear in the transcript too | date dropped, flag |
| source line | index of the line containing the quote | used for click-to-jump |

**Known limit:** the checks guarantee results are *grounded*, not *correct*.
A real quote with the wrong interpretation (e.g. Peter instead of Naledi) passes. That's why
everything is editable and flagged items are surfaced first.

**Prompt injection:** the transcript is wrapped as data and the prompt says so. The grounding checks
limit the damage (the AI can't introduce names or dates that aren't in the text) but don't remove it. Human review does.

## 5. Smallest version end-to-end, then slices

Each slice works end to end before the next one starts.

| # | Slice |
|---|---|
| 0 | Repo, Vite + React + TS + Tailwind, Supabase project, `.env.example` |
| 1 | Auth: register, login, logout, inline errors, no double submit |
| 2 | Schema + RLS migration |
| 3 | Create meeting: paste / upload, meetings list |
| 4 | `analyze` edge function + Zod schema + run states + retry |
| 5 | **Grounding checks + date resolver + tests** |
| 6 | Meeting detail: edit everything, source quote click-to-jump |
| 7 | `/items` view with filters |
| 8 | Soft-delete account |
| 9 | Eval script: accuracy numbers on the 3 sample transcripts |
| 10 | Calendar feed + shareable link (shared token mechanism) |
| 11 | README, seed users, demo video |

---

## Key decisions

| Decision | Answer |
|---|---|
| Vite + React, not Next | "I wanted a plain SPA I fully understand; the server-side parts live in Supabase." |
| Supabase (hosted free) | "Postgres underneath so the data is portable; RLS gives isolation at the DB level. Lock-in is Auth + edge functions, which I accepted for speed." |
| Validation in Postgres + Zod | "Zod for the AI output and forms, CHECK constraints as the last line of defence nobody can skip." |
| Code checks, not AI checks | "Checking AI with AI repeats the same failure mode. A substring check is deterministic and testable." |
| Dates resolved in code | "LLMs are bad at calendar maths. The AI quotes the phrase; my code resolves it against the meeting date." |
| Transcript saved before analysis | "The AI is the flaky part, so nothing important depends on it succeeding." |
| Two AI calls | "Summary + decisions in one call; action items get their own focused prompt because they're the hardest and most-checked part. One call mixes concerns; three triples the rate-limit risk on a free model." |
| No streaming | "Streaming shows output before it's validated. The design is validate-then-show, so the UI shows real step-by-step progress of the run instead of raw tokens." |
| Integration: live calendar feed | "A secret `.ics` URL any calendar app subscribes to. No OAuth, works with Google/Outlook/Apple. The token is random, stored hashed, revocable." |
| Shareable link | "Read-only meeting page behind the same hashed, expiring, revocable token mechanism as the calendar feed: one security primitive, two features." |

## Stretch goals

| Goal | Status |
|---|---|
| Source linking | In core: the grounding quote is the link |
| Automated tests | Grounding, Zod (good/bad AI responses, AI mocked), cross-user isolation |
| Integration | Live calendar feed |
| Shareable link | Yes |
| Compare runs | If time: runs are already stored, show grounding stats per run |
| Streaming | Deliberately skipped (see decisions) |
| Docker | Skipped: hosted Supabase |

## Deliverables checklist (from the brief)

| Deliverable | Where |
|---|---|
| Public GitHub repo from day one, small meaningful commits | this repo |
| README: what it does, run locally step by step, env vars, decisions & trade-offs, "another week", "How I used AI" (product **and** dev process) | `README.md` |
| `.env.example`, no secrets committed | `.env.example`, `.gitignore` |
| A way to exercise every requirement: demo video (2–3 min) **and** seed data so they can click through | `README.md` link |
| Schema / migrations | `supabase/migrations/` |
| Seed users, one per role (only one role exists, so: two users to *prove* isolation) | `supabase/seed.sql` |
| Stretch choices explained in README | `README.md` |

## Not building (on the "another week" slide)

Live tab/mic capture, browser extension, desktop app, live shared room, audio upload with Whisper,
"Ask this meeting" chat. The pipeline takes *a transcript*, so each of these is just another input
into the same flow.
