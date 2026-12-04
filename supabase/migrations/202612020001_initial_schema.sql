create extension if not exists pgcrypto;

create type public.app_role as enum ('fan', 'admin');
create type public.payment_method as enum (
  'gift_card',
  'btc',
  'eth',
  'usdt_bep20',
  'usdt_trc20'
);
create type public.payment_status as enum ('pending', 'approved', 'rejected');
create type public.purchase_kind as enum ('ticket', 'membership');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role public.app_role not null default 'fan',
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  venue text not null,
  city text not null,
  country text not null default '',
  starts_at timestamptz not null,
  image_url text,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null,
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  capacity integer not null check (capacity >= 0),
  available integer not null check (available >= 0 and available <= capacity),
  created_at timestamptz not null default now(),
  unique (event_id, name)
);

create table public.membership_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  duration_days integer not null default 365 check (duration_days > 0),
  benefits jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  kind public.purchase_kind not null,
  status public.payment_status not null default 'pending',
  method public.payment_method not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  quantity integer not null default 1 check (quantity > 0 and quantity <= 10),
  ticket_type_id uuid references public.ticket_types (id) on delete restrict,
  membership_plan_id uuid references public.membership_plans (id) on delete restrict,
  payment_reference text,
  proof_path text,
  review_note text,
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  expires_at timestamptz not null default (now() + interval '48 hours'),
  created_at timestamptz not null default now(),
  check (
    (kind = 'ticket' and ticket_type_id is not null and membership_plan_id is null)
    or (kind = 'membership' and membership_plan_id is not null and ticket_type_id is null and quantity = 1)
  ),
  check (
    (method = 'gift_card' and proof_path is not null)
    or (method <> 'gift_card' and payment_reference is not null)
    or amount = 0
  )
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  ticket_type_id uuid not null references public.ticket_types (id) on delete restrict,
  ticket_code uuid not null unique default gen_random_uuid(),
  redeemed_at timestamptz,
  redeemed_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null unique references public.payments (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  plan_id uuid not null references public.membership_plans (id) on delete restrict,
  member_number text not null unique default ('YK-' || upper(encode(gen_random_bytes(6), 'hex'))),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table public.wallet_settings (
  method public.payment_method primary key,
  address text not null default '',
  instructions text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.wallet_settings (method) values
  ('btc'), ('eth'), ('usdt_bep20'), ('usdt_trc20')
on conflict do nothing;

insert into public.membership_plans (name, description, price, currency, duration_days, benefits)
values
  ('Fan', 'For everyone who wants to be in the loop.', 0, 'USD', 365, '["Artist news & updates", "Community access", "Public event announcements"]'::jsonb),
  ('Silver', 'For the ones who want a little extra.', 20, 'USD', 365, '["Everything in Fan", "Member-only updates", "Digital membership card"]'::jsonb),
  ('Gold', 'For the ones who want to be part of the story.', 50, 'USD', 365, '["Everything in Silver", "Early ticket access", "Exclusive photo & video drops"]'::jsonb),
  ('VIP', 'For the ones who want the whole experience.', 100, 'USD', 365, '["Everything in Gold", "Priority ticket access", "VIP-only livestreams"]'::jsonb)
on conflict (name) do nothing;

create index events_published_starts_at_idx on public.events (starts_at) where published;
create index ticket_types_event_id_idx on public.ticket_types (event_id);
create index payments_user_id_created_at_idx on public.payments (user_id, created_at desc);
create index payments_pending_created_at_idx on public.payments (created_at) where status = 'pending';
create index tickets_user_id_created_at_idx on public.tickets (user_id, created_at desc);
create index memberships_user_id_expires_at_idx on public.memberships (user_id, expires_at desc);

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.user_has_ticket_type(p_ticket_type_id uuid)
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

create function public.user_has_membership_plan(p_plan_id uuid)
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

create function public.create_pending_purchase(
  p_kind public.purchase_kind,
  p_method public.payment_method,
  p_ticket_type_id uuid default null,
  p_membership_plan_id uuid default null,
  p_quantity integer default 1,
  p_payment_reference text default null,
  p_proof_path text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_payment_id uuid;
  v_amount numeric(12, 2);
  v_currency text;
  v_available integer;
  v_membership_starts_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_quantity < 1 or p_quantity > 10 then
    raise exception 'Quantity must be between 1 and 10';
  end if;
  if p_kind = 'ticket' then
    if p_ticket_type_id is null or p_membership_plan_id is not null then
      raise exception 'Choose a valid ticket category';
    end if;
    select tt.price, tt.currency, tt.available
      into v_amount, v_currency, v_available
      from public.ticket_types tt
      join public.events e on e.id = tt.event_id
      where tt.id = p_ticket_type_id and e.published and e.starts_at > now()
      for update of tt;
    if not found then
      raise exception 'Ticket category is unavailable';
    end if;
    with expired as (
      update public.payments set
        status = 'rejected',
        review_note = 'Reservation expired',
        reviewed_at = now()
      where ticket_type_id = p_ticket_type_id
        and status = 'pending'
        and expires_at <= now()
      returning quantity
    )
    select coalesce(sum(quantity), 0)::integer into v_available from expired;
    if v_available > 0 then
      update public.ticket_types set available = least(capacity, available + v_available)
        where id = p_ticket_type_id;
    end if;
    select available into v_available from public.ticket_types where id = p_ticket_type_id;
    if v_available < p_quantity then
      raise exception 'Not enough tickets are available';
    end if;
    v_amount := v_amount * p_quantity;
  elsif p_kind = 'membership' then
    if p_membership_plan_id is null or p_ticket_type_id is not null or p_quantity <> 1 then
      raise exception 'Choose a valid membership plan';
    end if;
    perform 1 from public.profiles where id = v_user_id for update;
    select mp.price, mp.currency into v_amount, v_currency
      from public.membership_plans mp
      where mp.id = p_membership_plan_id and mp.active;
    if not found then
      raise exception 'Membership plan is unavailable';
    end if;
  else
    raise exception 'Unsupported purchase type';
  end if;

  if v_amount > 0 and p_method = 'gift_card'
    and (p_proof_path is null or p_proof_path not like v_user_id::text || '/%') then
    raise exception 'A gift card image upload is required';
  end if;
  if v_amount > 0 and p_method = 'gift_card' and not exists (
    select 1 from storage.objects
    where bucket_id = 'payment-proofs' and name = p_proof_path
  ) then
    raise exception 'The uploaded gift card image could not be found';
  end if;
  if v_amount > 0 and p_method <> 'gift_card'
    and coalesce(trim(p_payment_reference), '') = '' then
    raise exception 'A transaction reference is required';
  end if;
  if length(coalesce(p_payment_reference, '')) > 200 then
    raise exception 'Payment reference is too long';
  end if;
  if v_amount > 0 and p_method <> 'gift_card' and not exists (
    select 1 from public.wallet_settings
    where method = p_method and length(trim(address)) > 0
  ) then
    raise exception 'This payment wallet has not been published';
  end if;

  if p_kind = 'ticket' then
    update public.ticket_types set available = available - p_quantity
      where id = p_ticket_type_id;
  end if;

  insert into public.payments (
    user_id, kind, method, amount, currency, quantity,
    ticket_type_id, membership_plan_id, payment_reference, proof_path,
    status, expires_at
  ) values (
    v_user_id, p_kind, p_method, v_amount, v_currency, p_quantity,
    p_ticket_type_id, p_membership_plan_id, nullif(trim(p_payment_reference), ''),
    p_proof_path, case when v_amount = 0 then 'approved'::public.payment_status else 'pending'::public.payment_status end,
    now() + interval '48 hours'
  ) returning id into v_payment_id;

  if v_amount = 0 then
    if p_kind = 'membership' then
      select greatest(now(), coalesce(max(expires_at), now()))
        into v_membership_starts_at
        from public.memberships
        where user_id = v_user_id and expires_at > now();
      insert into public.memberships (payment_id, user_id, plan_id, starts_at, expires_at)
      select v_payment_id, v_user_id, mp.id, v_membership_starts_at,
        v_membership_starts_at + make_interval(days => mp.duration_days)
      from public.membership_plans mp where mp.id = p_membership_plan_id;
    else
      insert into public.tickets (payment_id, user_id, ticket_type_id)
        select v_payment_id, v_user_id, p_ticket_type_id
        from generate_series(1, p_quantity);
    end if;
  end if;

  return jsonb_build_object('payment_id', v_payment_id, 'status', case when v_amount = 0 then 'approved' else 'pending' end);
end;
$$;

create function public.review_payment(
  p_payment_id uuid,
  p_decision public.payment_status,
  p_review_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_ticket_ids uuid[];
  v_membership_id uuid;
  v_membership_starts_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select * into v_payment from public.payments
    where id = p_payment_id;
  if not found then raise exception 'Payment not found'; end if;
  if v_payment.kind = 'ticket' then
    perform 1 from public.ticket_types where id = v_payment.ticket_type_id for update;
  else
    perform 1 from public.profiles where id = v_payment.user_id for update;
  end if;
  select * into v_payment from public.payments
    where id = p_payment_id for update;
  if v_payment.status <> 'pending' then raise exception 'Payment has already been reviewed'; end if;

  if v_payment.expires_at <= now() then
    update public.payments set
      status = 'rejected',
      review_note = 'Reservation expired',
      reviewed_by = auth.uid(),
      reviewed_at = now()
      where id = p_payment_id;
    if v_payment.kind = 'ticket' then
      update public.ticket_types set available = least(capacity, available + v_payment.quantity)
        where id = v_payment.ticket_type_id;
    end if;
    return jsonb_build_object('status', 'expired', 'issued', 0);
  end if;

  update public.payments set
    status = p_decision,
    review_note = nullif(trim(p_review_note), ''),
    reviewed_by = auth.uid(),
    reviewed_at = now()
    where id = p_payment_id;

  if p_decision = 'rejected' then
    if v_payment.kind = 'ticket' then
      update public.ticket_types set available = available + v_payment.quantity
        where id = v_payment.ticket_type_id;
    end if;
    return jsonb_build_object('status', 'rejected', 'issued', 0);
  end if;

  if v_payment.kind = 'ticket' then
    insert into public.tickets (payment_id, user_id, ticket_type_id)
      select v_payment.id, v_payment.user_id, v_payment.ticket_type_id
      from generate_series(1, v_payment.quantity);
    select array_agg(id) into v_ticket_ids from public.tickets where payment_id = v_payment.id;
    return jsonb_build_object('status', 'approved', 'ticket_ids', to_jsonb(v_ticket_ids));
  end if;

  select greatest(now(), coalesce(max(expires_at), now()))
    into v_membership_starts_at
    from public.memberships
    where user_id = v_payment.user_id and expires_at > now();
  insert into public.memberships (payment_id, user_id, plan_id, starts_at, expires_at)
    select v_payment.id, v_payment.user_id, mp.id, v_membership_starts_at,
      v_membership_starts_at + make_interval(days => mp.duration_days)
    from public.membership_plans mp where mp.id = v_payment.membership_plan_id
    returning id into v_membership_id;
  return jsonb_build_object('status', 'approved', 'membership_id', v_membership_id);
end;
$$;

create function public.create_event_with_tickets(p_event jsonb, p_ticket_types jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_ticket_types) <> 'array' then
    raise exception 'Ticket categories must be a list';
  end if;
  insert into public.events (
    title, description, venue, city, country, starts_at, published
  ) values (
    p_event ->> 'title',
    coalesce(p_event ->> 'description', ''),
    p_event ->> 'venue',
    p_event ->> 'city',
    coalesce(p_event ->> 'country', ''),
    (p_event ->> 'starts_at')::timestamptz,
    coalesce((p_event ->> 'published')::boolean, false)
  ) returning id into v_event_id;

  insert into public.ticket_types (event_id, name, price, currency, capacity, available)
  select v_event_id, item ->> 'name', (item ->> 'price')::numeric,
    item ->> 'currency', (item ->> 'capacity')::integer,
    (item ->> 'capacity')::integer
  from jsonb_array_elements(p_ticket_types) item;
  return jsonb_build_object('id', v_event_id);
end;
$$;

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
  if not found then raise exception 'Membership card is invalid'; end if;
  return jsonb_build_object(
    'valid', v_expires_at > now(),
    'member_number', v_member_number,
    'name', v_full_name,
    'plan', v_plan_name,
    'expires_at', v_expires_at
  );
end;
$$;

create function public.update_wallet_settings(p_wallets jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wallet jsonb;
  v_method public.payment_method;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_wallets) <> 'array' or jsonb_array_length(p_wallets) <> 4 then
    raise exception 'Expected all four cryptocurrency wallet settings';
  end if;
  if (
    select count(distinct value ->> 'method')
    from jsonb_array_elements(p_wallets)
  ) <> 4 then
    raise exception 'Each cryptocurrency wallet method must appear exactly once';
  end if;
  for v_wallet in select value from jsonb_array_elements(p_wallets)
  loop
    v_method := (v_wallet ->> 'method')::public.payment_method;
    if v_method not in ('btc', 'eth', 'usdt_bep20', 'usdt_trc20') then
      raise exception 'Invalid cryptocurrency wallet method';
    end if;
    insert into public.wallet_settings (method, address, instructions, updated_at)
    values (
      v_method,
      coalesce(v_wallet ->> 'address', ''),
      coalesce(v_wallet ->> 'instructions', ''),
      now()
    )
    on conflict (method) do update set
      address = excluded.address,
      instructions = excluded.instructions,
      updated_at = excluded.updated_at;
  end loop;
  return true;
end;
$$;

create function public.redeem_ticket(p_ticket_code uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets%rowtype;
  v_event_title text;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  update public.tickets set redeemed_at = now(), redeemed_by = auth.uid()
    where ticket_code = p_ticket_code and redeemed_at is null
    returning * into v_ticket;
  if not found then
    if exists (select 1 from public.tickets where ticket_code = p_ticket_code) then
      raise exception 'Ticket has already been redeemed';
    end if;
    raise exception 'Ticket is invalid';
  end if;
  select e.title into v_event_title
    from public.ticket_types tt join public.events e on e.id = tt.event_id
    where tt.id = v_ticket.ticket_type_id;
  return jsonb_build_object('valid', true, 'event', v_event_title, 'redeemed_at', v_ticket.redeemed_at);
end;
$$;

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.ticket_types enable row level security;
alter table public.membership_plans enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.memberships enable row level security;
alter table public.wallet_settings enable row level security;

create policy "Profiles readable by owner and admins" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy "Users create their own profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()) and role = 'fan');
create policy "Users update their own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()) and role = 'fan');

create policy "Published events are public" on public.events
  for select to anon, authenticated using (published or public.is_admin());
create policy "Admins manage events" on public.events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Ticket categories for published events are public" on public.ticket_types
  for select to anon, authenticated using (
    exists (select 1 from public.events e where e.id = event_id and e.published)
    or public.user_has_ticket_type(id)
    or public.is_admin()
  );
create policy "Admins manage ticket categories" on public.ticket_types
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Active membership plans are public" on public.membership_plans
  for select to anon, authenticated using (
    active
    or public.user_has_membership_plan(id)
    or public.is_admin()
  );
create policy "Admins manage membership plans" on public.membership_plans
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Users and admins view payments" on public.payments
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "Users view their own tickets" on public.tickets
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "Users view their own memberships" on public.memberships
  for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
create policy "Payment wallets are public" on public.wallet_settings
  for select to anon, authenticated using (true);
create policy "Admins manage payment wallets" on public.wallet_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant usage on schema public to anon, authenticated;
grant usage on type public.app_role, public.payment_method, public.payment_status, public.purchase_kind
  to anon, authenticated;
grant select on public.events, public.ticket_types, public.membership_plans, public.wallet_settings
  to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.payments, public.tickets, public.memberships to authenticated;
grant insert, update on public.wallet_settings, public.membership_plans to authenticated;
grant select, insert, update, delete on public.events, public.ticket_types to authenticated;

grant execute on function public.create_pending_purchase(
  public.purchase_kind, public.payment_method, uuid, uuid, integer, text, text
) to authenticated;
grant execute on function public.review_payment(uuid, public.payment_status, text) to authenticated;
grant execute on function public.redeem_ticket(uuid) to authenticated;
grant execute on function public.create_event_with_tickets(jsonb, jsonb) to authenticated;
grant execute on function public.verify_membership(text) to authenticated;
grant execute on function public.update_wallet_settings(jsonb) to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.user_has_ticket_type(uuid) to anon, authenticated;
grant execute on function public.user_has_membership_plan(uuid) to anon, authenticated;
revoke all on function public.create_pending_purchase(
  public.purchase_kind, public.payment_method, uuid, uuid, integer, text, text
) from public, anon;
revoke all on function public.review_payment(uuid, public.payment_status, text) from public, anon;
revoke all on function public.redeem_ticket(uuid) from public, anon;
revoke all on function public.create_event_with_tickets(jsonb, jsonb) from public, anon;
revoke all on function public.verify_membership(text) from public, anon;
revoke all on function public.update_wallet_settings(jsonb) from public, anon;
revoke all on function public.user_has_ticket_type(uuid) from public;
revoke all on function public.user_has_membership_plan(uuid) from public;
grant execute on function public.user_has_ticket_type(uuid) to anon, authenticated;
grant execute on function public.user_has_membership_plan(uuid) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Users upload their own payment proof" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users and admins view payment proof" on storage.objects
  for select to authenticated using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );
