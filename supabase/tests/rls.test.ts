import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { asUser, createUser, freshDb } from './db'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'

let db: PGlite
let sessionA: string

beforeAll(async () => {
  db = await freshDb()
  await createUser(db, A, 'a@test.dev', 'Alice')
  await createUser(db, B, 'b@test.dev', 'Bongani')
  sessionA = await asUser(db, A, async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `insert into public.sessions (title, session_date, transcript) values ('A''s meeting', '2026-11-20', 'Alice: hello') returning id`,
    )
    await tx.query(`insert into public.tasks (session_id, text) values ($1, 'A''s task')`, [rows[0].id])
    return rows[0].id
  })
})

describe('row level security', () => {
  it('creates a profile for each new user', async () => {
    const { rows } = await asUser(db, A, (tx) => tx.query('select display_name from public.profiles'))
    expect(rows).toEqual([{ display_name: 'Alice' }])
  })

  it('lets B see none of A’s rows, even by id', async () => {
    await asUser(db, B, async (tx) => {
      expect((await tx.query('select * from public.sessions where id = $1', [sessionA])).rows).toEqual([])
      expect((await tx.query('select * from public.tasks')).rows).toEqual([])
      expect((await tx.query('select * from public.profiles where id = $1', [A])).rows).toEqual([])
    })
  })

  it('lets B change and delete nothing of A’s', async () => {
    await asUser(db, B, async (tx) => {
      expect((await tx.query(`update public.sessions set title = 'hacked' where id = $1`, [sessionA])).affectedRows).toBe(0)
      expect((await tx.query(`update public.tasks set status = 'done'`)).affectedRows).toBe(0)
      expect((await tx.query('delete from public.sessions where id = $1', [sessionA])).affectedRows).toBe(0)
    })
    const { rows } = await db.query<{ title: string }>('select title from public.sessions where id = $1', [sessionA])
    expect(rows[0].title).toBe('A\'s meeting')
  })

  it('stops B attaching a task to A’s session', async () => {
    await expect(
      asUser(db, B, (tx) => tx.query(`insert into public.tasks (session_id, text) values ($1, 'sneaky')`, [sessionA])),
    ).rejects.toThrow(/foreign key/)
  })

  it('stops B writing rows in A’s name', async () => {
    await expect(
      asUser(db, B, (tx) =>
        tx.query(`insert into public.sessions (user_id, title, session_date, transcript) values ($1, 'x', '2026-11-20', 'x')`, [A]),
      ),
    ).rejects.toThrow(/row-level security/)
  })

  it('keeps calendar feed tokens private and stored only as a hash', async () => {
    await asUser(db, A, (tx) => tx.query(`insert into public.feed_tokens (token_hash) values ($1)`, ['a'.repeat(64)]))
    const seenByB = await asUser(db, B, (tx) => tx.query('select * from public.feed_tokens'))
    expect(seenByB.rows).toEqual([])
    await expect(asUser(db, A, (tx) => tx.query(`update public.feed_tokens set token_hash = 'plain-token'`))).rejects.toThrow(/check constraint/)
  })

  it('gives signed-out requests nothing', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec('set local role anon')
        await tx.query('select * from public.sessions')
      }),
    ).rejects.toThrow(/permission denied/)
  })
})

describe('server-side validation', () => {
  const insert = (title: string, transcript: string) =>
    asUser(db, A, (tx) => tx.query(`insert into public.sessions (title, session_date, transcript) values ($1, '2026-11-20', $2)`, [title, transcript]))

  it('rejects blank and oversized fields', async () => {
    await expect(insert('   ', 'x')).rejects.toThrow(/check constraint/)
    await expect(insert('x'.repeat(201), 'x')).rejects.toThrow(/check constraint/)
    await expect(insert('ok', 'x'.repeat(200_001))).rejects.toThrow(/check constraint/)
  })

  it('rejects unknown statuses and review reasons', async () => {
    await expect(asUser(db, A, (tx) => tx.query(`update public.tasks set status = 'archived'`))).rejects.toThrow(/check constraint/)
    await expect(asUser(db, A, (tx) => tx.query(`update public.tasks set review_reasons = '{made_up}'`))).rejects.toThrow(/check constraint/)
  })

  it('never lets the original transcript be edited', async () => {
    await expect(
      asUser(db, A, (tx) => tx.query(`update public.sessions set transcript = 'rewritten' where id = $1`, [sessionA])),
    ).rejects.toThrow(/permission denied/)
  })

  it('never lets a user undo their own soft delete', async () => {
    await expect(asUser(db, A, (tx) => tx.query('update public.profiles set deleted_at = null'))).rejects.toThrow(/permission denied/)
  })
})

describe('soft delete', () => {
  it('cuts off a deleted user’s data at once, even with a valid token, and keeps the data', async () => {
    const C = '00000000-0000-4000-8000-00000000000c'
    await createUser(db, C, 'c@test.dev', 'Chen')
    await asUser(db, C, (tx) => tx.query(`insert into public.sessions (title, session_date, transcript) values ('C''s', '2026-11-20', 'x')`))
    const visible = () => asUser(db, C, async (tx) => (await tx.query('select id from public.sessions')).rows.length)
    expect(await visible()).toBe(1)

    await db.query('update public.profiles set deleted_at = now() where id = $1', [C]) // what delete-account does
    expect(await visible()).toBe(0)
    const kept = await db.query('select id from public.sessions where user_id = $1', [C])
    expect(kept.rows).toHaveLength(1)
  })
})

describe('seed', () => {
  it('loads, and each demo user sees only their own sessions', async () => {
    const seeded = await freshDb({ seed: true })
    const titles = (id: string) =>
      asUser(seeded, id, async (tx) => (await tx.query<{ title: string }>('select title from public.sessions order by title')).rows.map((r) => r.title))
    expect(await titles('11111111-1111-4111-8111-111111111111')).toEqual([
      'Brightwater Logistics onboarding check-in',
      'Design crit: onboarding flow',
      'Lunch and learn: accessibility basics',
    ])
    expect(await titles('22222222-2222-4222-8222-222222222222')).toEqual(['Sprint 24 planning'])
  })
})

describe('save_analysis', () => {
  it('saves summary, decisions and tasks in one go and closes the run', async () => {
    await asUser(db, A, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(`insert into public.analysis_runs (session_id) values ($1) returning id`, [sessionA])
      await tx.query('select public.save_analysis($1, $2, $3, $4)', [
        rows[0].id,
        'A short meeting.',
        JSON.stringify([{ text: 'Ship it', quote: 'hello', tentative: true }]),
        JSON.stringify([{ text: 'Send notes', owner: 'Alice', due_date: '2026-11-25', due_phrase: 'Wednesday', quote: 'hello', review_reasons: ['vague_date'] }]),
      ])
      const run = await tx.query<{ status: string }>('select status from public.analysis_runs where id = $1', [rows[0].id])
      expect(run.rows[0].status).toBe('succeeded')
      const tasks = await tx.query<{ origin: string; review_reasons: string[] }>(`select origin, review_reasons from public.tasks where text = 'Send notes'`)
      expect(tasks.rows).toEqual([{ origin: 'ai', review_reasons: ['vague_date'] }])
    })
  })

  it('allows only one running analysis per session', async () => {
    await expect(
      asUser(db, A, async (tx) => {
        await tx.query(`insert into public.analysis_runs (session_id) values ($1)`, [sessionA])
        await tx.query(`insert into public.analysis_runs (session_id) values ($1)`, [sessionA])
      }),
    ).rejects.toThrow(/one_running_run_per_session/)
  })
})
