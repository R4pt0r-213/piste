begin;
create table if not exists public.piste_workspaces (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision integer not null default 1,
  prospects jsonb not null check(jsonb_typeof(prospects)='array')
);
alter table public.piste_workspaces enable row level security;
revoke all on public.piste_workspaces from anon, authenticated;
grant select,insert,update on public.piste_workspaces to authenticated;
drop policy if exists piste_owner on public.piste_workspaces;
create policy piste_owner on public.piste_workspaces for all to authenticated
using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit)
values ('piste-private','piste-private',false,52428800) on conflict(id) do nothing;
do $$ begin
 if exists(select from storage.buckets where id='piste-private' and public)
 then raise exception 'Le bucket existe déjà en accès public'; end if;
end $$;
drop policy if exists piste_private_files on storage.objects;
create policy piste_private_files on storage.objects for all to authenticated
using (bucket_id='piste-private' and (storage.foldername(name))[1]=(select auth.uid()::text))
with check (bucket_id='piste-private' and (storage.foldername(name))[1]=(select auth.uid()::text));
commit;
