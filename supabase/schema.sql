-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Running it again is safe and keeps the saved log.
--
-- One row per signed-in user holds the whole training log. The site and its
-- publishable key are public, so these rules are what keep the log private.
create table if not exists public.training_logs (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  -- Changes on every save. A device may only overwrite the save it last saw.
  save_id uuid not null,
  updated_at timestamptz not null default now()
);

alter table public.training_logs enable row level security;

revoke all on public.training_logs from anon, authenticated;
grant select, insert, update on public.training_logs to authenticated;

drop policy if exists "Read own log" on public.training_logs;
create policy "Read own log" on public.training_logs
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Create own log" on public.training_logs;
create policy "Create own log" on public.training_logs
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Update own log" on public.training_logs;
create policy "Update own log" on public.training_logs
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
