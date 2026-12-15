create or replace function public.admin_purge_user_data(
  p_actor_id uuid,
  p_target_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_role public.app_role;
  v_target_is_active boolean;
  v_active_admin_count integer;
begin
  if p_actor_id is null
    or not exists (
      select 1
      from public.profiles
      where id = p_actor_id and role = 'admin'
    ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_target_user_id is null then
    raise exception 'A valid account ID is required' using errcode = '22023';
  end if;

  if p_actor_id = p_target_user_id then
    raise exception 'You cannot delete your own administrator account' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('admin-user-deletion'));

  if not exists (select 1 from auth.users where id = p_target_user_id) then
    raise exception 'User account was not found' using errcode = 'P0002';
  end if;

  select role
    into v_target_role
    from public.profiles
    where id = p_target_user_id
    for update;

  if v_target_role = 'admin' then
    select coalesce(u.banned_until is null or u.banned_until <= now(), false)
      into v_target_is_active
      from auth.users u
      where u.id = p_target_user_id;

    if v_target_is_active then
      select count(*)::integer
        into v_active_admin_count
        from public.profiles p
        join auth.users u on u.id = p.id
        where p.role = 'admin'
          and (u.banned_until is null or u.banned_until <= now());

      if v_active_admin_count <= 1 then
        raise exception 'The last active administrator cannot be deleted' using errcode = '23514';
      end if;
    end if;
  end if;

  update public.ticket_types tt
    set available = least(tt.capacity, tt.available + reservations.quantity)
    from (
      select ticket_type_id, sum(quantity)::integer as quantity
        from public.payments
        where user_id = p_target_user_id
          and kind = 'ticket'
          and status in ('pending', 'approved')
          and ticket_type_id is not null
        group by ticket_type_id
    ) reservations
    where tt.id = reservations.ticket_type_id;

  update public.merch_variants mv
    set available = least(mv.stock, mv.available + reservations.quantity)
    from (
      select mo.variant_id, sum(p.quantity)::integer as quantity
        from public.payments p
        join public.merch_orders mo on mo.payment_id = p.id
        where p.user_id = p_target_user_id
          and p.kind = 'merch'
          and p.status in ('pending', 'approved')
        group by mo.variant_id
    ) reservations
    where mv.id = reservations.variant_id;

  update public.payments set reviewed_by = null where reviewed_by = p_target_user_id;
  update public.tickets set redeemed_by = null where redeemed_by = p_target_user_id;

  delete from public.tickets
    where user_id = p_target_user_id
      or payment_id in (select id from public.payments where user_id = p_target_user_id);

  delete from public.memberships
    where user_id = p_target_user_id
      or payment_id in (select id from public.payments where user_id = p_target_user_id);

  delete from public.merch_orders
    where user_id = p_target_user_id
      or payment_id in (select id from public.payments where user_id = p_target_user_id);

  delete from public.payments where user_id = p_target_user_id;
  delete from public.profiles where id = p_target_user_id;

  return jsonb_build_object('purged', true);
end;
$$;

revoke all on function public.admin_purge_user_data(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_purge_user_data(uuid, uuid) to service_role;
