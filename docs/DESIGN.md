# Design: Grounded Meeting Notes

> Paste a meeting transcript, get a summary, decisions and action items.
> The AI does the reading. **The code checks every claim against the transcript** before you trust it.

Written before building; updated afterwards where the build changed it. The app calls a
transcript a *session* (meetings, calls, interviews, talks) and an action item a *task*.

Structured around five questions: what users do, what gets stored, who sees what,
what talks to the outside world, and what the smallest end-to-end version is.

---

## 1. What does the user *do*? (verbs → screens)

| Verb | Screen |
|---|---|
| Register, log in, log out, delete account, calendar feed link | `/login`, `/register`, `/settings` |
| Paste or upload (.txt/.vtt/.md) a transcript with a title, kind and date | `/sessions/new` |
| See the AI result, with each item's source quote | `/sessions/:id` |
| Retry a failed analysis | `/sessions/:id` |
| Edit summary, decisions, tasks (text, owner, due date, status); add, delete, tick off | `/sessions/:id` |
| See all open tasks across sessions, filter by status / owner / overdue / needs review | `/?view=tasks` |
| See all sessions | `/` |

## 2. What gets *stored*? (nouns → tables)

```
auth.users (Supabase owns this: email, bcrypt password hash)
   │ 1:1
profiles        id (= auth.users.id), display_name, deleted_at
   │ 1:n
sessions        id, user_id, title, kind, session_date, transcript, summary, created_at
   │ 1:n
analysis_runs   id, session_id, user_id, status (running|succeeded|failed), stage,
                model, error, started_at, finished_at
decisions       id, session_id, user_id, text, quote, tentative
tasks           id, session_id, user_id, text, owner, due_date, due_phrase,
                quote, status (todo|in_progress|done), review_reasons[], origin (ai|manual)
feed_tokens     user_id, token_hash, created_at          (calendar feed)
```

**Why `user_id` on every table, not just `sessions`?** RLS policies become a one-liner
(`user_id = auth.uid()`) with no joins. Trade-off: a little duplication, guarded by a composite
foreign key `(session_id, user_id) → sessions(id, user_id)`, so a child row can't belong to one
user while hanging off another user's session.

**Why is `summary` on `sessions` and not on the run?** The user edits it. The run is a log of what
the AI did; the session is the user's current truth.

**Derived, not stored:** "needs review" is `review_reasons` being non-empty, and the source line is
found from the quote when the page renders. A stored line number could go stale; this can't.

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
1. Client saves session (transcript stored)   ← transcript can never be lost after this
2. Client calls analyze(session_id) with the user's JWT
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
| Not JSON / fails Zod | try the next model; then "AI returned something unusable" + Retry. Details go to the function log, never into the data |
| One call works, the other fails | nothing saved: results are written in one transaction (`save_analysis`), so there's never half an analysis |
| Valid but empty items | "No action items found": a **normal** state, not an error |

### The grounding checks (the core of the app)

Pure functions in `supabase/functions/_shared/grounding.ts`, no imports, so the edge function,
the browser and Vitest all run the same file.

| Check | Rule | If it fails |
|---|---|---|
| `isGrounded(quote, transcript)` | normalised quote appears in the normalised transcript (whole words) | item flagged `quote_not_found` |
| `checkOwner(owner, transcript)` | every word of the name appears in the transcript | owner set to blank, flag `owner_not_in_transcript` |
| missing owner | AI returned none, or "someone" / "the team" | flag `no_owner` |
| `resolveDue(phrase, meetingDate)` | "Wednesday" → next Wed after meeting; "23 November" → date; "next week" → **null** | flag `vague_date` |
| `due_phrase` grounded | phrase must appear in the transcript too | date dropped, flag |
| `findLine(lines, quote)` | index of the line containing the quote | used for click-to-jump |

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
| 7 | Tasks view with filters |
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
| Shareable link | Cut for time. The calendar feed's hashed, revocable token mechanism is ready to serve it. |

## Stretch goals

| Goal | Status |
|---|---|
| Source linking | In core: the grounding quote is the link |
| Automated tests | Grounding, Zod (good/bad AI responses, AI mocked), cross-user isolation |
| Integration | Live calendar feed |
| Shareable link | Cut for time (the first item on the cut list) |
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
