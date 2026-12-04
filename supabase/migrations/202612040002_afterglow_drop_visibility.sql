alter table public.afterglow_drops
  add column if not exists audience text not null default 'members'
  check (audience in ('public', 'members'));

create index if not exists afterglow_drops_public_published_created_at_idx
  on public.afterglow_drops (created_at desc)
  where published and audience = 'public';

drop policy if exists "Eligible members read published Afterglow Drops" on public.afterglow_drops;

drop policy if exists "Public read published Afterglow Drops" on public.afterglow_drops;

create policy "Public read published Afterglow Drops" on public.afterglow_drops
  for select to anon, authenticated using (
    published
    and audience = 'public'
  );

create policy "Eligible members read published Afterglow Drops" on public.afterglow_drops
  for select to authenticated using (
    published
    and audience = 'members'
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

grant select on public.afterglow_drops to anon, authenticated;
