-- Explicit API grants, and profiles for users who signed up early.
--
-- Grants: newer Supabase projects don't always grant the API roles access to
-- new tables by default. These say exactly what a signed-in user may do; RLS
-- still decides which rows. Update rights on sessions and profiles stay
-- column-level (first migration), so the transcript remains read-only.

grant usage on schema public to authenticated;
grant select, insert, delete on public.sessions to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.analysis_runs, public.decisions, public.tasks, public.feed_tokens to authenticated;
grant execute on function public.save_analysis(uuid, text, jsonb, jsonb), public.is_active() to authenticated;

-- Accounts created before the profile trigger existed have no profile, so
-- they couldn't own sessions. Give them one, the way the trigger would.
insert into public.profiles (id, display_name)
select id, left(coalesce(nullif(trim(raw_user_meta_data ->> 'display_name'), ''), split_part(email, '@', 1)), 80)
from auth.users
on conflict (id) do nothing;
