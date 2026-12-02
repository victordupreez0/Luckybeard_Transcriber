-- Soft delete: a deleted account keeps its data but loses all access to it.
--
-- The delete-account function bans the user so they can't sign in again.
-- A token issued before the ban stays valid until it expires (up to an
-- hour), so RLS also checks the profile: once deleted_at is set, every
-- query returns nothing, straight away.

-- security definer so it can read the profile without going through RLS
-- itself; it only ever looks at the caller's own row.
create function public.is_active()
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and deleted_at is null)
$$;

-- Restrictive policies are ANDed with the existing ones: own rows, and active.
create policy "Active accounts only" on public.sessions as restrictive for all to authenticated using ((select public.is_active()));
create policy "Active accounts only" on public.analysis_runs as restrictive for all to authenticated using ((select public.is_active()));
create policy "Active accounts only" on public.decisions as restrictive for all to authenticated using ((select public.is_active()));
create policy "Active accounts only" on public.tasks as restrictive for all to authenticated using ((select public.is_active()));
