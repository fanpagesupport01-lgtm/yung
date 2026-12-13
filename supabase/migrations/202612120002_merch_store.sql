do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
      from pg_constraint
      where conrelid = 'public.payments'::regclass
        and contype = 'c'
        and pg_get_constraintdef(oid) like '%ticket_type_id%'
        and pg_get_constraintdef(oid) like '%membership_plan_id%'
  loop
    execute format('alter table public.payments drop constraint %I', v_constraint.conname);
  end loop;
end;
$$;

alter table public.payments
  add constraint payments_purchase_item_check check (
    (kind = 'ticket' and ticket_type_id is not null and membership_plan_id is null)
    or (kind = 'membership' and membership_plan_id is not null and ticket_type_id is null and quantity = 1)
    or (kind = 'merch' and ticket_type_id is null and membership_plan_id is null)
  );

create table if not exists public.merch_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 140),
  category text not null default 'Apparel' check (char_length(category) between 1 and 60),
  description text not null default '' check (char_length(description) <= 3000),
  image_url text check (image_url is null or image_url ~ '^https://'),
  price numeric(12, 2) not null check (price > 0 and price <= 999999999.99),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  active boolean not null default true,
  stock integer not null default 0 check (stock >= 0),
  available integer not null default 0 check (available >= 0 and available <= stock),
  sizes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.merch_products
  add column if not exists category text not null default 'Apparel',
  add column if not exists stock integer not null default 0,
  add column if not exists available integer not null default 0,
  add column if not exists sizes jsonb not null default '[]'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

alter table public.merch_products
  alter column stock set default 0,
  alter column available set default 0,
  alter column sizes set default '[]'::jsonb;

update public.merch_products set category = 'Apparel' where nullif(trim(category), '') is null;

create table if not exists public.merch_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.merch_products (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 100),
  stock integer not null check (stock >= 0),
  available integer not null check (available >= 0 and available <= stock),
  created_at timestamptz not null default now(),
  unique (product_id, label)
);

create table if not exists public.merch_orders (
  payment_id uuid primary key references public.payments (id) on delete restrict,
  variant_id uuid not null references public.merch_variants (id) on delete restrict,
  recipient_name text not null check (char_length(recipient_name) between 2 and 100),
  contact_email text not null check (char_length(contact_email) between 3 and 254),
  contact_phone text not null check (char_length(contact_phone) between 3 and 40),
  created_at timestamptz not null default now()
);

alter table public.merch_orders
  add column if not exists variant_id uuid references public.merch_variants (id) on delete restrict,
  add column if not exists recipient_name text,
  add column if not exists contact_email text,
  add column if not exists contact_phone text,
  add column if not exists user_id uuid,
  add column if not exists merch_product_id uuid,
  add column if not exists quantity integer,
  add column if not exists selected_size text,
  add column if not exists fulfillment_status text,
  add column if not exists shipping_note text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'merch_products' and column_name = 'stock'
  ) then
    execute $migration$
      insert into public.merch_variants (product_id, label, stock, available)
      select p.id, 'Legacy stock', greatest(p.stock, 0), greatest(least(p.available, p.stock), 0)
      from public.merch_products p
      where not exists (
        select 1 from public.merch_variants v where v.product_id = p.id
      )
      on conflict (product_id, label) do nothing
    $migration$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'merch_orders' and column_name = 'merch_product_id'
  ) then
    execute $migration$
      update public.merch_orders mo
      set variant_id = v.id
      from public.merch_variants v
      where mo.variant_id is null
        and mo.merch_product_id = v.product_id
        and v.label = 'Legacy stock'
    $migration$;
  end if;
end;
$$;

update public.merch_products p
set stock = totals.stock,
    available = totals.available
from (
  select product_id,
         sum(stock)::integer as stock,
         sum(available)::integer as available
  from public.merch_variants
  group by product_id
) totals
where p.id = totals.product_id;

create or replace function public.sync_merch_product_inventory()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id uuid;
begin
  if tg_op = 'DELETE' then
    v_product_id := old.product_id;
  else
    v_product_id := new.product_id;
  end if;

  update public.merch_products p
    set stock = coalesce((
          select sum(v.stock)::integer
          from public.merch_variants v
          where v.product_id = v_product_id
        ), 0),
        available = coalesce((
          select sum(v.available)::integer
          from public.merch_variants v
          where v.product_id = v_product_id
        ), 0),
        sizes = coalesce((
          select jsonb_agg(v.label order by v.label)
          from public.merch_variants v
          where v.product_id = v_product_id
        ), '[]'::jsonb)
    where p.id = v_product_id;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists sync_merch_product_inventory on public.merch_variants;
create trigger sync_merch_product_inventory
  after insert or update or delete on public.merch_variants
  for each row execute function public.sync_merch_product_inventory();

create index if not exists merch_products_active_created_at_idx
  on public.merch_products (created_at desc)
  where active;
create index if not exists merch_variants_product_id_idx
  on public.merch_variants (product_id);
create index if not exists merch_orders_variant_id_idx
  on public.merch_orders (variant_id);

alter table public.merch_products enable row level security;
alter table public.merch_variants enable row level security;
alter table public.merch_orders enable row level security;

drop policy if exists "Active merch products are public" on public.merch_products;
create policy "Active merch products are public"
  on public.merch_products
  for select to anon, authenticated
  using (active or public.is_admin());
drop policy if exists "Admins manage merch products" on public.merch_products;
create policy "Admins manage merch products"
  on public.merch_products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Available variants of active merch are public" on public.merch_variants;
create policy "Available variants of active merch are public"
  on public.merch_variants
  for select to anon, authenticated
  using (
    exists (
      select 1
      from public.merch_products p
      where p.id = product_id and p.active
    )
    or public.is_admin()
  );
drop policy if exists "Admins manage merch variants" on public.merch_variants;
create policy "Admins manage merch variants"
  on public.merch_variants
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Users and admins view merch orders" on public.merch_orders;
create policy "Users and admins view merch orders"
  on public.merch_orders
  for select to authenticated
  using (
    exists (
      select 1 from public.payments p
      where p.id = payment_id
        and (p.user_id = (select auth.uid()) or public.is_admin())
    )
  );

grant select on public.merch_products, public.merch_variants to anon, authenticated;
grant select, insert, update, delete on public.merch_products, public.merch_variants to authenticated;
grant select on public.merch_orders to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('merch-images', 'merch-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view merch images" on storage.objects;
create policy "Public can view merch images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'merch-images');
drop policy if exists "Admins upload merch images" on storage.objects;
create policy "Admins upload merch images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'merch-images' and public.is_admin()
  );
drop policy if exists "Admins update merch images" on storage.objects;
create policy "Admins update merch images" on storage.objects
  for update to authenticated using (
    bucket_id = 'merch-images' and public.is_admin()
  ) with check (
    bucket_id = 'merch-images' and public.is_admin()
  );
drop policy if exists "Admins delete merch images" on storage.objects;
create policy "Admins delete merch images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'merch-images' and public.is_admin()
  );

create or replace function public.save_merch_product(
  p_product jsonb,
  p_variants jsonb,
  p_product_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product_id uuid;
  v_item jsonb;
  v_variant_id uuid;
  v_allocated integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_variants) is distinct from 'array' then
    raise exception 'Product variants must be a list';
  end if;
  if jsonb_array_length(p_variants) < 1 or jsonb_array_length(p_variants) > 30 then
    raise exception 'A product must have between 1 and 30 variants';
  end if;
  if char_length(trim(coalesce(p_product ->> 'name', ''))) not between 1 and 140
    or char_length(trim(coalesce(p_product ->> 'category', ''))) not between 1 and 60
    or char_length(coalesce(p_product ->> 'description', '')) > 3000
    or coalesce((p_product ->> 'price')::numeric, 0) <= 0
    or coalesce((p_product ->> 'price')::numeric, 0) > 999999999.99
    or coalesce(p_product ->> 'currency', '') !~ '^[A-Z]{3}$' then
    raise exception 'Product details are invalid';
  end if;
  if nullif(p_product ->> 'image_url', '') is not null
    and p_product ->> 'image_url' !~ '^https://' then
    raise exception 'Product image URL must use HTTPS';
  end if;

  if p_product_id is null then
    insert into public.merch_products (
      name, category, description, image_url, price, currency, active
    ) values (
      trim(p_product ->> 'name'),
      trim(p_product ->> 'category'),
      coalesce(p_product ->> 'description', ''),
      nullif(p_product ->> 'image_url', ''),
      (p_product ->> 'price')::numeric,
      p_product ->> 'currency',
      coalesce((p_product ->> 'active')::boolean, true)
    ) returning id into v_product_id;
  else
    update public.merch_products
      set name = trim(p_product ->> 'name'),
          category = trim(p_product ->> 'category'),
          description = coalesce(p_product ->> 'description', ''),
          image_url = nullif(p_product ->> 'image_url', ''),
          price = (p_product ->> 'price')::numeric,
          currency = p_product ->> 'currency',
          active = coalesce((p_product ->> 'active')::boolean, true),
          updated_at = now()
      where id = p_product_id
      returning id into v_product_id;
    if not found then
      raise exception 'Merch product was not found';
    end if;
  end if;

  for v_variant_id in
    select id
      from public.merch_variants
      where product_id = v_product_id
        and not exists (
          select 1
          from jsonb_array_elements(p_variants) item
          where item ->> 'id' = public.merch_variants.id::text
        )
  loop
    if exists (select 1 from public.merch_orders where variant_id = v_variant_id) then
      raise exception 'A variant with order history cannot be removed';
    end if;
    delete from public.merch_variants where id = v_variant_id;
  end loop;

  for v_item in select value from jsonb_array_elements(p_variants)
  loop
    if char_length(trim(coalesce(v_item ->> 'label', ''))) not between 1 and 100
      or coalesce((v_item ->> 'stock')::integer, -1) < 0 then
      raise exception 'Variant details are invalid';
    end if;
    if v_item ? 'id' then
      v_variant_id := (v_item ->> 'id')::uuid;
      select stock - available into v_allocated
        from public.merch_variants
        where id = v_variant_id and product_id = v_product_id
        for update;
      if not found then
        raise exception 'Variant does not belong to this product';
      end if;
      if (v_item ->> 'stock')::integer < v_allocated then
        raise exception 'Stock cannot be lower than units already reserved or sold';
      end if;
      update public.merch_variants
        set label = trim(v_item ->> 'label'),
            stock = (v_item ->> 'stock')::integer,
            available = (v_item ->> 'stock')::integer - v_allocated
        where id = v_variant_id;
    else
      insert into public.merch_variants (product_id, label, stock, available)
      values (
        v_product_id,
        trim(v_item ->> 'label'),
        (v_item ->> 'stock')::integer,
        (v_item ->> 'stock')::integer
      );
    end if;
  end loop;

  update public.merch_products p
    set stock = totals.stock,
        available = totals.available,
        sizes = totals.sizes
    from (
      select product_id,
             sum(stock)::integer as stock,
             sum(available)::integer as available,
             jsonb_agg(label order by label) as sizes
      from public.merch_variants
      where product_id = v_product_id
      group by product_id
    ) totals
    where p.id = totals.product_id;

  return jsonb_build_object('id', v_product_id);
end;
$$;

create or replace function public.create_pending_merch_purchase(
  p_variant_id uuid,
  p_method public.payment_method,
  p_quantity integer,
  p_payment_reference text,
  p_proof_path text,
  p_recipient_name text,
  p_contact_email text,
  p_contact_phone text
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
  v_product_id uuid;
  v_variant_label text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 10 then
    raise exception 'Quantity must be between 1 and 10';
  end if;
  if char_length(trim(coalesce(p_recipient_name, ''))) not between 2 and 100
    or char_length(trim(coalesce(p_contact_email, ''))) not between 3 and 254
    or trim(p_contact_email) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    or char_length(trim(coalesce(p_contact_phone, ''))) not between 3 and 40 then
    raise exception 'Enter valid recipient name, email, and phone details';
  end if;

  perform 1
    from public.merch_variants v
    join public.merch_products p on p.id = v.product_id
    where v.id = p_variant_id and p.active
    for update of v;
  if not found then
    raise exception 'This merch variant is unavailable';
  end if;
  with expired as (
    update public.payments p set
      status = 'rejected',
      review_note = 'Reservation expired',
      reviewed_at = now()
    where p.kind = 'merch'
      and p.status = 'pending'
      and p.expires_at <= now()
      and exists (
        select 1 from public.merch_orders mo
        where mo.payment_id = p.id and mo.variant_id = p_variant_id
      )
    returning p.quantity
  )
  select coalesce(sum(quantity), 0)::integer into v_available from expired;
  if v_available > 0 then
    update public.merch_variants
      set available = least(stock, available + v_available)
      where id = p_variant_id;
  end if;
  select p.price, p.currency, v.available, p.id, v.label
    into v_amount, v_currency, v_available, v_product_id, v_variant_label
    from public.merch_variants v
    join public.merch_products p on p.id = v.product_id
    where v.id = p_variant_id and p.active;
  if v_available < p_quantity then
    raise exception 'Not enough units are available';
  end if;
  v_amount := v_amount * p_quantity;

  if p_method = 'gift_card'
    and (p_proof_path is null or p_proof_path not like v_user_id::text || '/%') then
    raise exception 'A gift card image upload is required';
  end if;
  if p_method = 'gift_card' and not exists (
    select 1 from storage.objects
    where bucket_id = 'payment-proofs' and name = p_proof_path
  ) then
    raise exception 'The uploaded gift card image could not be found';
  end if;
  if p_method <> 'gift_card'
    and coalesce(trim(p_payment_reference), '') = '' then
    raise exception 'A transaction reference is required';
  end if;
  if length(coalesce(p_payment_reference, '')) > 200 then
    raise exception 'Payment reference is too long';
  end if;
  if p_method <> 'gift_card' and not exists (
    select 1 from public.wallet_settings
    where method = p_method and length(trim(address)) > 0
  ) then
    raise exception 'This payment wallet has not been published';
  end if;

  update public.merch_variants
    set available = available - p_quantity
    where id = p_variant_id;

  insert into public.payments (
    user_id, kind, method, amount, currency, quantity,
    payment_reference, proof_path, status, expires_at
  ) values (
    v_user_id, 'merch', p_method, v_amount, v_currency, p_quantity,
    nullif(trim(p_payment_reference), ''), p_proof_path, 'pending',
    now() + interval '48 hours'
  ) returning id into v_payment_id;

  insert into public.merch_orders (
    payment_id, variant_id, recipient_name, contact_email, contact_phone,
    user_id, merch_product_id, quantity, selected_size, fulfillment_status
  ) values (
    v_payment_id, p_variant_id, trim(p_recipient_name),
    trim(p_contact_email), trim(p_contact_phone), v_user_id,
    v_product_id, p_quantity, v_variant_label, 'pending'
  );

  return jsonb_build_object('payment_id', v_payment_id, 'status', 'pending');
end;
$$;

create or replace function public.review_payment(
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
  v_merch_variant_id uuid;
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
  elsif v_payment.kind = 'merch' then
    select variant_id into v_merch_variant_id
      from public.merch_orders where payment_id = p_payment_id;
    if not found then raise exception 'Merch order details were not found'; end if;
    perform 1 from public.merch_variants where id = v_merch_variant_id for update;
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
    elsif v_payment.kind = 'merch' then
      update public.merch_variants set available = least(stock, available + v_payment.quantity)
        where id = v_merch_variant_id;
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
    elsif v_payment.kind = 'merch' then
      update public.merch_variants set available = least(stock, available + v_payment.quantity)
        where id = v_merch_variant_id;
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

  if v_payment.kind = 'membership' then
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
  end if;

  return jsonb_build_object('status', 'approved', 'merch_order_id', v_payment.id);
end;
$$;

revoke all on function public.save_merch_product(jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_merch_product(jsonb, jsonb, uuid) to authenticated;
revoke all on function public.create_pending_merch_purchase(
  uuid, public.payment_method, integer, text, text, text, text, text
) from public, anon;
grant execute on function public.create_pending_merch_purchase(
  uuid, public.payment_method, integer, text, text, text, text, text
) to authenticated;
revoke all on function public.review_payment(uuid, public.payment_status, text) from public, anon;
grant execute on function public.review_payment(uuid, public.payment_status, text) to authenticated;
