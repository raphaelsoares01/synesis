begin;

alter table public.projects
  add column if not exists type text not null default 'project',
  add column if not exists content jsonb not null default '{}'::jsonb;

create index if not exists synesis_projects_owner_updated_idx
  on public.projects (user_id, updated_at desc nulls last, id desc);

create or replace function public.synesis_touch_project()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := coalesce(new.updated_at, clock_timestamp());
  else
    new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
  end if;
  return new;
end;
$$;

create trigger zz_synesis_projects_updated_at
before insert or update on public.projects
for each row execute function public.synesis_touch_project();

alter table public.projects enable row level security;
grant select, insert, update, delete on public.projects to authenticated;

create policy synesis_projects_owner_required on public.projects
  as restrictive for all to public
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy synesis_projects_owner_access on public.projects
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
