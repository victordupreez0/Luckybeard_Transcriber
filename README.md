# Verbatim

**Meeting notes you can check against what was said.**

Paste or upload a transcript (.txt, .vtt, .md) and Verbatim pulls out a summary, the decisions and the tasks (what, who, by when). Every decision and task quotes the line it came from, and you can click it to jump to that line. Before anything is shown, **code checks the AI's work against the transcript**: quotes must really be there, owners must be people who were actually named, and due dates are worked out by code from the meeting date, never guessed by the model. Anything that doesn't hold up is flagged for a person to review.

The honest claim: results are **grounded, not guaranteed correct**. A real quote read the wrong way still passes the checks, which is why everything is editable and flagged tasks are surfaced first.

- **Live demo: https://verbatim-notes.pages.dev**. Log in with a demo user (below) or register your own account.
- Design notes: [docs/DESIGN.md](docs/DESIGN.md)
- Accuracy numbers: `npm run eval` scores the pipeline against hand-labelled samples and writes `docs/eval-results.md`

## What it does

| | |
|---|---|
| Accounts | Register and log in (Supabase Auth, bcrypt). Logged-out visitors only reach login and register. Soft-delete your account from Settings. |
| Intake | Paste, drop or upload a transcript with a title, kind and date. It's saved **before** analysis, so a failed AI call never loses it. |
| Analysis | Two AI calls through OpenRouter (free models): summary + decisions, then tasks. Output is validated with Zod and run through the grounding checks. The UI shows the run's real stages, and failures show the reason with Retry. |
| Review | Edit the summary, decisions and every task field. Add, delete and tick off tasks. Click any note to see its source line, and any highlighted line to see its note. |
| Track | One Tasks view across all sessions, filtered by status, owner, overdue and "needs review". |
| Calendar | A secret, revocable `.ics` link: tasks with a due date appear in Google Calendar, Outlook or Apple Calendar. |

## Run it locally

You need Node 22 or newer, a free [Supabase](https://supabase.com) project and a free [OpenRouter](https://openrouter.ai) API key. No Docker: the database, auth and functions run on hosted Supabase, and the app runs on your machine.

1. **Install**
   ```sh
   npm install
   ```
2. **Create a Supabase project** (free tier). In *Authentication → Sign In / Providers → Email*, set the minimum password length to 8. For quick local testing, also turn off *Confirm email*. With it on, new accounts get a confirmation link first.
3. **Link the project, create the tables and add the demo users**
   ```sh
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote --include-seed
   ```
   `--remote` targets the linked hosted project; without it, newer CLI versions look for a local Docker database.
4. **Give the functions the OpenRouter key and deploy them**
   ```sh
   npx supabase secrets set OPENROUTER_API_KEY=<your-openrouter-key>
   npx supabase functions deploy analyze
   npx supabase functions deploy delete-account
   npx supabase functions deploy calendar-feed --no-verify-jwt
   ```
5. **Point the app at your project:** copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (*Project Settings → API Keys*).
6. **Run**
   ```sh
   npm run dev
   ```
   Open http://localhost:5173 and log in as a demo user, or register your own account.

### Demo users

| Email | Password | Has |
|---|---|---|
| lerato@verbatim.test | verbatim-demo | the messy Brightwater call, a talk with no tasks, and a design crit whose analysis failed (to try Retry) |
| thandi@verbatim.test | verbatim-demo | Sprint 24 planning |

To see isolation, log in as Thandi and open one of Lerato's session URLs: you get "Session not found", because the database returns nothing.

### Environment variables

| Variable | Where | Secret? |
|---|---|---|
| `VITE_SUPABASE_URL` | `.env` (frontend) | No. It's public |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `.env` (frontend) | No. It only grants what RLS allows |
| `OPENROUTER_API_KEY` | Supabase function secrets (and `.env` only for `npm run eval`) | **Yes** |
| `OPENROUTER_MODELS` | Supabase function secrets, optional | No |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Set automatically inside Supabase functions | The service role key is. It never leaves the server |

Nothing secret is committed: `.env` is git-ignored, and keys with a `VITE_` prefix are the only ones that reach the browser.

## Tests and eval

```sh
npm test                  # 69 tests: grounding, AI pipeline, database rules, transcript parser, calendar, filters
npm run eval              # real models on the sample transcripts, scored against hand labels
npm run eval -- --dry-run # feeds the labels back in; must score 100% (checks the scorer, no key needed)
```

- **Database rules** (`supabase/tests/rls.test.ts`): the real migrations run in [PGlite](https://pglite.dev) (Postgres in-process, so no Docker), with a small stand-in for Supabase's auth schema. These tests prove user B can't read, change, delete or attach to user A's rows, signed-out requests get nothing, CHECK constraints reject bad data, the transcript can't be edited, and a deleted account loses access straight away. Turning RLS off on one table fails three of them.
- **Grounding** (`supabase/functions/_shared/grounding.test.ts`): every hand-labelled task in the samples, fed through as the AI would return it, must come out with its labelled date, owner and review reasons. Also covers the traps: the Thursday→Wednesday correction, "someone should update that", the vague "early next week probably", and the injected CFO.
- **AI pipeline** (`ai.test.ts`): OpenRouter is replaced by a scripted fake. Covers fallback to the next model, malformed and schema-failing answers, rate limits, timeouts, a bad key, and "nothing saved when the second call fails".

## How it fits together

```
Browser (Vite + React)                       Supabase
─────────────────────                        ────────────────────────────────────────────
login / register  ────────────────────────▶  Auth (bcrypt, JWT)
read & edit data  ── publishable key + JWT ▶ Postgres: RLS "user_id = auth.uid()" + CHECKs
"Save and analyse"
  1. insert session ──────────────────────▶  sessions (transcript is now safe)
  2. POST /analyze ───────────────────────▶  analyze function (runs as the user, via RLS)
                                               ├─ call 1: summary + decisions ─┐
                                               ├─ call 2: tasks                ├─▶ OpenRouter
                                               ├─ Zod → grounding checks       ┘
                                               └─ save_analysis(): one transaction
  3. poll the run's stage ────────────────▶  analysis_runs
calendar app ── secret token ─────────────▶  calendar-feed function → .ics
```

The grounding checks (`supabase/functions/_shared/grounding.ts`) have no imports, so the edge function, the browser and the tests all run the same file.

## Decisions and trade-offs

| Decision | Why |
|---|---|
| **Code checks the AI, not more AI** | Checking a model with a model repeats the same failure mode. A substring check is deterministic and testable. |
| **Dates resolved in code** | Models are bad at calendar maths. The AI quotes the phrase ("Wednesday"); code turns it into 25 Nov from the meeting date, and leaves vague phrases blank with a flag. |
| **Owners must be named in the transcript** | Stops invented owners, including ones planted by prompt injection. "Someone" counts as no owner. |
| **Save first, analyse second** | The AI is the flaky part, so nothing important depends on it succeeding. A failed run shows its reason with Retry. |
| **Two AI calls** | Tasks are the hardest and most-checked part, so they get their own focused prompt. Three calls would triple the rate-limit risk on free models. |
| **No streaming** | Streaming would show output before it's validated. Instead the UI shows the run's real stages (reading, decisions, tasks, checking). |
| **Isolation in the database** | RLS on every table, plus composite foreign keys `(session_id, user_id)`, so a child row can't hang off another user's session. The React route guards are only for the UI. |
| **The AI only sees the caller's data** | The `analyze` function loads the transcript with the user's own token, so RLS applies to the AI path too. Each call carries one transcript and no history. |
| **CHECK constraints as server-side validation** | The same rules as the Zod form schemas, enforced where nobody can skip them. Column grants make the original transcript read-only. |
| **Soft delete** | `deleted_at` + an auth ban, and a restrictive RLS policy cuts off data access at once, even for a token that hasn't expired. The data stays. The same email can't sign up again, which is deliberate. |
| **Calendar feed as the integration** | Works with every calendar app, no OAuth. The token is random, stored only as a SHA-256 hash, revocable, and the link is shown once. |
| **Supabase, hosted** | Postgres underneath, so the data is portable. Lock-in is limited to Auth and the edge functions. No Docker needed to run it. |
| **Vite + React SPA, not Next** | A plain SPA I fully understand; everything server-side lives in Supabase. |

### Known limits

- **Grounded is not correct.** If the AI quotes a real line but reads it wrongly (say, the wrong person as owner when both are named), the checks pass it.
- **Prompt injection** is reduced, not removed. The transcript is sent as tagged data with an instruction never to follow it, and invented names and dates get caught, but a planted task with a real quote still appears, flagged only if its owner or date fails. The UI also points at lines that read like instructions to an AI.
- **Date phrases are English only.** Anything else comes back vague and flagged.
- **Free models change.** The fallback list can be overridden with `OPENROUTER_MODELS` without a deploy.
- **Scale.** The app loads all of a user's sessions at once and polls run progress every 1.5 s. That's fine for dozens of sessions; past that it needs pagination and Supabase Realtime.

## With another week

- **Shareable read-only link** for a session, using the same hashed-token mechanism as the calendar feed (cut for time).
- **Compare runs:** re-analyse a session with another model and show the differences and the eval numbers side by side.
- **Ask this session:** questions answered only from quoted lines, with the same grounding.
- **More inputs into the same pipeline:** audio upload with Whisper, a browser extension for meeting tabs, live capture.
- Tighter quote matching (fuzzy matching for caption noise like "Sip hoe" for "Sipho"), and a Playwright test of the main flow.

## How I used AI

**In the product:** OpenRouter's free models do the reading: summary, decisions, tasks, owners and due phrases. Code decides what to trust (above).

**In building it:** I worked with Claude Code (Anthropic's coding agent) as a pair. I owned the product and the design: the grounded-notes idea, the data model and isolation approach in [docs/DESIGN.md](docs/DESIGN.md), the slice plan and the issues, the UX, and the cut list. I built the clickable prototype with it, then used it to write most of the backend slices (schema and RLS, the grounding module, the AI pipeline, the edge functions, the eval) from that plan. I reviewed every change through the pull requests and tests in this repo. Where it was wrong, the tests said so: they caught VTT headers being read as speech, real speakers being treated as invented because caption tags were stripped, and calendar lines folded by characters instead of bytes.

What I'd tell another developer: AI is fastest when the design and the definition of done are already written down, and the tests are what make its output trustworthy. The same idea runs through Verbatim itself: let the model do the reading, and let deterministic code decide what to believe.
