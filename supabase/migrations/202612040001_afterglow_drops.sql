create table public.afterglow_drops (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 5000),
  media_url text check (media_url is null or media_url ~ '^https://'),
  media_type text check (media_type in ('image', 'video', 'audio')),
  required_plan_id uuid references public.membership_plans (id) on delete restrict,
  min_passport_shows integer not null default 0 check (min_passport_shows between 0 and 1000),
  published boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (media_url is null and media_type is null)
    or (media_url is not null and media_type is not null)
  )
);

create index afterglow_drops_published_created_at_idx
  on public.afterglow_drops (created_at desc)
  where published;

alter table public.afterglow_drops enable row level security;

create policy "Admins manage Afterglow Drops" on public.afterglow_drops
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Eligible members read published Afterglow Drops" on public.afterglow_drops
  for select to authenticated using (
    published
    and exists (
      select 1
      from public.memberships m
      where m.user_id = (select auth.uid())
        and m.expires_at > now()
        and (required_plan_id is null or m.plan_id = required_plan_id)
    )
    and (
      min_passport_shows = 0
      or (
        select count(distinct tt.event_id)
        from public.tickets t
        join public.ticket_types tt on tt.id = t.ticket_type_id
        where t.user_id = (select auth.uid())
          and t.redeemed_at is not null
      ) >= min_passport_shows
    )
  );

grant select, insert, update, delete on public.afterglow_drops to authenticated;