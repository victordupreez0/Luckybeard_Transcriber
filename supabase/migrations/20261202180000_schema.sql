-- Verbatim schema.
--
-- Isolation: every table carries user_id and has one RLS policy,
-- "user_id = auth.uid()". Changing an id in a URL or API call returns
-- nothing, because Postgres filters the rows, not the React code.
--
-- Validation: CHECK constraints repeat the form rules, so a raw API call
-- that skips the UI still can't store bad data.

-- Profiles: one per auth user, created by a trigger on sign-up.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  deleted_at timestamptz, -- soft delete: set by the delete-account function
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)), 80)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Sessions: a transcript and what came out of it.

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 200),
  kind text not null default 'meeting' check (kind in ('meeting', 'call', 'interview', 'talk', 'other')),
  session_date date not null,
  transcript text not null check (char_length(trim(transcript)) between 1 and 200000),
  summary text check (char_length(summary) <= 5000), -- null until an analysis succeeds
  created_at timestamptz not null default now(),
  -- Lets child tables point at (session, owner) together, below.
  unique (id, user_id)
);

create index sessions_user_date on public.sessions (user_id, session_date desc);

-- Child tables reference (session_id, user_id) as a pair, so a row can never
-- belong to one user while hanging off another user's session.

create table public.analysis_runs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null default auth.uid(),
  status text not null default 'running' check (status in ('running', 'succeeded', 'failed')),
  stage text not null default 'saved' check (stage in ('saved', 'reading', 'decisions', 'items', 'checking', 'done')),
  model text check (char_length(model) <= 200),
  error text check (char_length(error) <= 1000),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (session_id, user_id) references public.sessions (id, user_id) on delete cascade
);

-- At most one analysis running per session: a second click can't start a second run.
create unique index one_running_run_per_session on public.analysis_runs (session_id) where status = 'running';

create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null default auth.uid(),
  text text not null check (char_length(trim(text)) between 1 and 500),
  quote text not null check (char_length(quote) between 1 and 1000),
  tentative boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.sessions (id, user_id) on delete cascade
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  user_id uuid not null default auth.uid(),
  text text not null check (char_length(trim(text)) between 1 and 500),
  owner text check (char_length(trim(owner)) between 1 and 100), -- a name from the transcript, not a user
  due_date date, -- resolved in code from due_phrase and the session date
  due_phrase text check (char_length(due_phrase) <= 200), -- the words actually said
  quote text check (char_length(quote) <= 1000),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  review_reasons text[] not null default '{}'
    check (review_reasons <@ array['no_owner', 'owner_not_in_transcript', 'vague_date', 'quote_not_found']),
  origin text not null default 'manual' check (origin in ('ai', 'manual')),
  created_at timestamptz not null default now(),
  check (origin = 'ai' or quote is null), -- hand-added tasks have no source quote
  foreign key (session_id, user_id) references public.sessions (id, user_id) on delete cascade
);

create index tasks_user_status on public.tasks (user_id, status);
create index tasks_session on public.tasks (session_id);
create index decisions_session on public.decisions (session_id);
create index runs_session on public.analysis_runs (session_id, started_at);

-- Row level security: one rule, the same on every table.

alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.analysis_runs enable row level security;
alter table public.decisions enable row level security;
alter table public.tasks enable row level security;

create policy "Own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Own profile update" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Own sessions" on public.sessions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own runs" on public.analysis_runs
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own decisions" on public.decisions
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own tasks" on public.tasks
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Column privileges on top of RLS: what a user may change in their own rows.
-- The original transcript is never editable; deleted_at is only set server-side.

revoke all on public.profiles, public.sessions, public.analysis_runs, public.decisions, public.tasks from anon;
revoke update on public.profiles, public.sessions from authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (title, kind, session_date, summary) on public.sessions to authenticated;
revoke insert, delete on public.profiles from authenticated;

-- Saves a finished analysis in one transaction: all of it or none of it.
-- security invoker = runs as the calling user, so RLS still applies.

create function public.save_analysis(p_run_id uuid, p_summary text, p_decisions jsonb, p_tasks jsonb)
returns void
language plpgsql
security invoker set search_path = ''
as $$
declare
  v_session uuid;
begin
  update public.analysis_runs
     set status = 'succeeded', stage = 'done', finished_at = now()
   where id = p_run_id and status = 'running'
  returning session_id into v_session;

  if v_session is null then
    raise exception 'Run % is not running', p_run_id;
  end if;

  update public.sessions set summary = p_summary where id = v_session;

  insert into public.decisions (session_id, text, quote, tentative)
  select v_session, d ->> 'text', d ->> 'quote', coalesce((d ->> 'tentative')::boolean, false)
  from jsonb_array_elements(p_decisions) as d;

  insert into public.tasks (session_id, text, owner, due_date, due_phrase, quote, review_reasons, origin)
  select v_session, t ->> 'text', t ->> 'owner', (t ->> 'due_date')::date, t ->> 'due_phrase', t ->> 'quote',
         array(select jsonb_array_elements_text(t -> 'review_reasons')), 'ai'
  from jsonb_array_elements(p_tasks) as t;
end;
$$;
