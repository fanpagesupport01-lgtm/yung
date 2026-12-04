create or replace function public.verify_membership(p_member_number text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_number text;
  v_expires_at timestamptz;
  v_plan_name text;
  v_full_name text;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select m.member_number, m.expires_at, mp.name, p.full_name
    into v_member_number, v_expires_at, v_plan_name, v_full_name
    from public.memberships m
    join public.membership_plans mp on mp.id = m.plan_id
    join public.profiles p on p.id = m.user_id
    where m.member_number = p_member_number;

  if not found then
    raise exception 'Membership card is invalid';
  end if;

  return jsonb_build_object(
    'valid', v_expires_at > now(),
    'member_number', v_member_number,
    'name', v_full_name,
    'plan', v_plan_name,
    'expires_at', v_expires_at
  );
end;
$$;

create or replace function public.user_has_ticket_type(p_ticket_type_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tickets
    where ticket_type_id = p_ticket_type_id
      and user_id = (select auth.uid())
  );
$$;

create or replace function public.user_has_membership_plan(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships
    where plan_id = p_plan_id
      and user_id = (select auth.uid())
  );
$$;

revoke all on function public.user_has_ticket_type(uuid) from public;
revoke all on function public.user_has_membership_plan(uuid) from public;
grant execute on function public.user_has_ticket_type(uuid) to anon, authenticated;
grant execute on function public.user_has_membership_plan(uuid) to anon, authenticated;
revoke all on function public.verify_membership(text) from public, anon;
grant execute on function public.verify_membership(text) to authenticated;

drop policy if exists "Ticket categories for published events are public"
  on public.ticket_types;
create policy "Ticket categories for published events are public"
  on public.ticket_types
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.published
    )
    or public.user_has_ticket_type(id)
    or public.is_admin()
  );

drop policy if exists "Active membership plans are public"
  on public.membership_plans;
create policy "Active membership plans are public"
  on public.membership_plans
  for select to anon, authenticated
  using (
    active
    or public.user_has_membership_plan(id)
    or public.is_admin()
  );
