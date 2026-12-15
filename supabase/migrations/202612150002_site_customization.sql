create table public.site_settings (
  id text primary key default 'main' check (id = 'main'),
  artist_name text not null default 'yung kai' check (char_length(artist_name) between 1 and 80),
  site_name text not null default 'The Afterglow Club' check (char_length(site_name) between 1 and 100),
  tagline text not null default 'Made with feeling.' check (char_length(tagline) <= 180),
  seo_title text not null default 'yung kai — The Afterglow Club' check (char_length(seo_title) between 1 and 160),
  seo_description text not null default 'The official yung kai fan club. Find tour dates, join the community, and celebrate the music of Max Zhang.' check (char_length(seo_description) <= 320),
  site_url text not null default '' check (site_url = '' or site_url ~ '^https://'),
  theme_color text not null default '#05080f' check (theme_color ~ '^#[0-9A-Fa-f]{6}$'),
  artist_photo_url text not null default '/images/artist/hero.webp',
  logo_url text not null default '',
  favicon_url text not null default '/images/favicon.png',
  app_icon_url text not null default '/images/yung-kai-app-512.png',
  translations jsonb not null default '{}'::jsonb check (jsonb_typeof(translations) = 'object'),
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id)
values ('main')
on conflict (id) do nothing;

alter table public.site_settings enable row level security;

create policy "Site settings are publicly readable"
  on public.site_settings for select
  to anon, authenticated
  using (true);

grant select on public.site_settings to anon, authenticated;
revoke insert, update, delete on public.site_settings from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-assets',
  'site-assets',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
