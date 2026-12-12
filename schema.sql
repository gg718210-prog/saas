create table public.ambrel_workspaces (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<=262144),
  revision integer not null default 1 check(revision>0)
);
alter table public.ambrel_workspaces enable row level security;
revoke all on public.ambrel_workspaces from public, anon, authenticated;
grant select,insert,update on public.ambrel_workspaces to authenticated;
create policy read_own_grid on public.ambrel_workspaces for select to authenticated using ((select auth.uid())=user_id);
create policy create_own_grid on public.ambrel_workspaces for insert to authenticated with check ((select auth.uid())=user_id);
create policy edit_own_grid on public.ambrel_workspaces for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
