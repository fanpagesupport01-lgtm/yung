alter table public.memberships
  alter column member_number
  set default ('YK-' || upper(encode(gen_random_bytes(6), 'hex')));
