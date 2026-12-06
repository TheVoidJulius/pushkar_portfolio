-- Testimonials, sponsors ("take a seat"), the shelf (books, bookmarks,
-- certificates) and the support/sponsor settings.
-- Additive only: no drop statements, safe to run more than once.

-- ---------------------------------------------------------------------
-- Testimonials: what people said, each optionally linked to the source post
-- ---------------------------------------------------------------------
create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  role        text not null default '' check (char_length(role) <= 160),
  quote       text not null check (char_length(quote) between 1 and 1200),
  avatar_url  text check (avatar_url is null or char_length(avatar_url) <= 1000),
  source_url  text check (source_url is null or source_url ~ '^https?://'),
  source      text not null default '' check (char_length(source) <= 40),
  featured    boolean not null default false,
  published   boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Sponsors: people who took a seat. Visitors can submit a claim (always
-- unpublished, see /api/sponsor/claim); the owner approves it in /admin.
-- ---------------------------------------------------------------------
create table if not exists public.sponsors (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 120),
  url         text check (url is null or url ~ '^https?://'),
  logo_url    text check (logo_url is null or char_length(logo_url) <= 1000),
  note        text not null default '' check (char_length(note) <= 300),
  -- Private: lets the owner match a claim to a payment. Never shown publicly.
  contact     text not null default '' check (char_length(contact) <= 200),
  published   boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Shelf: books read, bookmarks recommended, certificates earned
-- ---------------------------------------------------------------------
create table if not exists public.shelf_items (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('book', 'bookmark', 'certificate')),
  title       text not null check (char_length(title) between 1 and 160),
  subtitle    text not null default '' check (char_length(subtitle) <= 160),
  url         text check (url is null or url ~ '^https?://'),
  image_url   text check (image_url is null or char_length(image_url) <= 1000),
  year        text not null default '' check (char_length(year) <= 12),
  published   boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists shelf_items_kind_order_idx on public.shelf_items (kind, sort_order);

-- ---------------------------------------------------------------------
-- Support settings (singleton, id = 1): the sponsor page's copy and links
-- ---------------------------------------------------------------------
create table if not exists public.support_settings (
  id            smallint primary key default 1 check (id = 1),
  enabled       boolean not null default false,
  headline      text not null default 'Take a seat.' check (char_length(headline) <= 120),
  blurb         text not null default '' check (char_length(blurb) <= 800),
  price_label   text not null default '$5 · one time' check (char_length(price_label) <= 40),
  checkout_url  text check (checkout_url is null or checkout_url ~ '^https?://'),
  coffee_url    text check (coffee_url is null or coffee_url ~ '^https?://'),
  claim_enabled boolean not null default true,
  updated_at    timestamptz not null default now()
);

insert into public.support_settings (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['testimonials','sponsors','shelf_items','support_settings']
  loop
    begin
      execute format('create trigger %I_touch before update on public.%I
                      for each row execute function public.touch_updated_at()', t, t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.testimonials     enable row level security;
alter table public.sponsors         enable row level security;
alter table public.shelf_items      enable row level security;
alter table public.support_settings enable row level security;

-- Draftable collections: visitors only see published rows; admin sees everything
do $$
declare t text;
begin
  foreach t in array array['testimonials','shelf_items']
  loop
    begin
      execute format('create policy "%1$s: public read published" on public.%1$I for select to anon, authenticated using (published or public.is_admin())', t);
      execute format('create policy "%1$s: admin insert" on public.%1$I for insert to authenticated with check (public.is_admin())', t);
      execute format('create policy "%1$s: admin update" on public.%1$I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
      execute format('create policy "%1$s: admin delete" on public.%1$I for delete to authenticated using (public.is_admin())', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- Sponsors: the private contact column must never reach visitors. Visitors
-- may read published rows (RLS) but are only granted the public columns;
-- the owner reads everything.
do $$
begin
  create policy "sponsors: admin read" on public.sponsors
    for select to authenticated using (public.is_admin());
  create policy "sponsors: admin insert" on public.sponsors
    for insert to authenticated with check (public.is_admin());
  create policy "sponsors: admin update" on public.sponsors
    for update to authenticated using (public.is_admin()) with check (public.is_admin());
  create policy "sponsors: admin delete" on public.sponsors
    for delete to authenticated using (public.is_admin());
  -- Visitors may submit a claim, which always arrives unpublished
  create policy "sponsors: public claim" on public.sponsors
    for insert to anon, authenticated with check (published = false);
exception when duplicate_object then null;
end $$;

do $$
begin
  create policy "sponsors: public read published" on public.sponsors
    for select to anon using (published);
exception when duplicate_object then null;
end $$;

revoke select on public.sponsors from anon;
grant select (id, name, url, logo_url, note, published, sort_order, created_at, updated_at) on public.sponsors to anon;

-- The public list: runs as the caller, so the grants and RLS above apply
create or replace view public.public_sponsors
with (security_invoker = true) as
  select id, name, url, logo_url, note, sort_order, created_at
  from public.sponsors
  where published;

grant select on public.public_sponsors to anon, authenticated;

do $$
begin
  create policy "support_settings: public read" on public.support_settings
    for select to anon, authenticated using (true);
  create policy "support_settings: admin update" on public.support_settings
    for update to authenticated using (public.is_admin()) with check (public.is_admin());
exception when duplicate_object then null;
end $$;
