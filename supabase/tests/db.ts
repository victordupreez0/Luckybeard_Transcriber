// A real Postgres (PGlite, running in-process) with the bits of Supabase the
// migrations rely on, so RLS can be tested without Docker or a hosted project.
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

// Minimal stand-ins for what Supabase provides: the auth schema, auth.uid()
// reading the JWT's user id, and the roles PostgREST switches into.
const SUPABASE_STUB = `
  create schema auth;
  create schema extensions;
  create extension pgcrypto schema extensions;

  create table auth.users (
    instance_id uuid, id uuid primary key, aud text, role text, email text unique,
    encrypted_password text, email_confirmed_at timestamptz, raw_app_meta_data jsonb,
    raw_user_meta_data jsonb default '{}', created_at timestamptz, updated_at timestamptz,
    confirmation_token text, email_change text, email_change_token_new text, recovery_token text
  );
  create table auth.identities (
    id uuid primary key default gen_random_uuid(), provider_id text, user_id uuid references auth.users,
    identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz
  );

  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public, auth to anon, authenticated;
  -- Supabase's default: new tables in public are granted to the API roles.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`

export async function freshDb({ seed = false } = {}) {
  const db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(SUPABASE_STUB)
  for (const file of readdirSync('supabase/migrations').sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'))
  }
  if (seed) await db.exec(readFileSync('supabase/seed.sql', 'utf8'))
  return db
}

// Runs queries as a signed-in user, the way PostgREST does for a request.
export async function asUser<T>(db: PGlite, userId: string, run: (tx: Pick<PGlite, 'query' | 'exec'>) => Promise<T>) {
  return db.transaction(async (tx) => {
    await tx.exec('set local role authenticated')
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId])
    return run(tx)
  })
}

export async function createUser(db: PGlite, id: string, email: string, name: string) {
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, email, { display_name: name }])
}
