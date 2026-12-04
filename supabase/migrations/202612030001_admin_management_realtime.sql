create or replace function public.update_event_with_tickets(
  p_event_id uuid,
  p_event jsonb,
  p_ticket_types jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
  v_type_id uuid;
  v_allocated integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_ticket_types) is distinct from 'array' or jsonb_array_length(p_ticket_types) > 20 then
    raise exception 'Ticket categories must be a list of at most 20 items';
  end if;

  update public.events
    set title = p_event ->> 'title',
        description = coalesce(p_event ->> 'description', ''),
        venue = p_event ->> 'venue',
        city = p_event ->> 'city',
        country = coalesce(p_event ->> 'country', ''),
        starts_at = (p_event ->> 'starts_at')::timestamptz,
        published = coalesce((p_event ->> 'published')::boolean, false)
    where id = p_event_id;
  if not found then
    raise exception 'Event was not found';
  end if;

  for v_type_id in
    select id
      from public.ticket_types
      where event_id = p_event_id
        and not exists (
          select 1 from jsonb_array_elements(p_ticket_types) item
          where item ->> 'id' = public.ticket_types.id::text
        )
  loop
    if exists (select 1 from public.payments where ticket_type_id = v_type_id)
      or exists (select 1 from public.tickets where ticket_type_id = v_type_id) then
      raise exception 'A ticket category with payment history cannot be removed';
    end if;
    delete from public.ticket_types where id = v_type_id;
  end loop;

  for v_item in select value from jsonb_array_elements(p_ticket_types)
  loop
    if v_item ? 'id' then
      v_type_id := (v_item ->> 'id')::uuid;
      select capacity - available into v_allocated
        from public.ticket_types
        where id = v_type_id and event_id = p_event_id
        for update;
      if not found then
        raise exception 'Ticket category does not belong to this event';
      end if;
      if (v_item ->> 'capacity')::integer < v_allocated then
        raise exception 'Ticket capacity cannot be lower than tickets already reserved or sold';
      end if;
      update public.ticket_types
        set name = v_item ->> 'name',
            price = (v_item ->> 'price')::numeric,
            currency = v_item ->> 'currency',
            capacity = (v_item ->> 'capacity')::integer,
            available = (v_item ->> 'capacity')::integer - v_allocated
        where id = v_type_id;
    else
      insert into public.ticket_types (event_id, name, price, currency, capacity, available)
      values (
        p_event_id,
        v_item ->> 'name',
        (v_item ->> 'price')::numeric,
        v_item ->> 'currency',
        (v_item ->> 'capacity')::integer,
        (v_item ->> 'capacity')::integer
      );
    end if;
  end loop;

  return jsonb_build_object('id', p_event_id);
end;
$$;

grant execute on function public.update_event_with_tickets(uuid, jsonb, jsonb) to authenticated;
revoke all on function public.update_event_with_tickets(uuid, jsonb, jsonb) from public, anon;

do $$
begin
  alter publication supabase_realtime add table public.payments;
exception
  when duplicate_object then null;
end;
$$;
