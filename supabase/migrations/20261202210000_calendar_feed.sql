-- Calendar feed: one secret link per user that calendar apps subscribe to.
--
-- Only the SHA-256 hash of the token is stored. Someone who reads this table
-- still can't build a working link. Creating a new link replaces the old one
-- (one row per user), and deleting the row revokes it.

create table public.feed_tokens (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

alter table public.feed_tokens enable row level security;

create policy "Own feed token" on public.feed_tokens
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Active accounts only" on public.feed_tokens
  as restrictive for all to authenticated using ((select public.is_active()));

revoke all on public.feed_tokens from anon;
