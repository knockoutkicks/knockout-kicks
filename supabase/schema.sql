-- =====================================================================
-- KNOCKOUT KICKS · Supabase schema
-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run: it only creates what is missing.
-- After this, run seed.sql once (sample products, settings, help pages).
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------- helpers ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- catalogue ----------
create table if not exists public.departments (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  name        text not null,
  tagline     text,
  sort        integer not null default 0,
  visible     boolean not null default true
);

create table if not exists public.subcategories (
  id            bigint generated always as identity primary key,
  department_id text not null references public.departments(id) on delete cascade,
  name          text not null,
  slug          text not null check (slug ~ '^[a-z0-9-]+$'),
  sort          integer not null default 0,
  visible       boolean not null default true,
  unique (department_id, slug)
);

create table if not exists public.products (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9-]+$'),
  department_id    text not null references public.departments(id),
  subcategory_id   bigint references public.subcategories(id) on delete set null,
  name             text not null,
  brand            text,                       -- sneakers: Nike, Jordan…
  colourway        text,                       -- sneakers
  description      text,
  spec             text,                       -- watches: "40 mm steel · Automatic · 200 m"
  price            integer not null check (price >= 0),          -- rupees, before offers
  offer_pct        integer not null default 0 check (offer_pct between 0 and 90),
  offer_label      text,
  deal_of_the_week boolean not null default false,
  condition        text,                       -- "Brand new", "Used · 9/10"…
  sizes            text[] not null default '{}',
  size_label       text,                       -- "Size", "Length", "Strap"…
  colours          jsonb not null default '[]'::jsonb,           -- [{"n":"Black","c":"#1C1D21"}]
  style            text,                       -- drawing style when there is no photo (hoodie, tee, diver…)
  print_text       text,                       -- clothing chest print
  case_colour      text,                       -- watches
  strap_colour     text,                       -- watches
  image            text,                       -- main photo: file name in /images or a full URL
  photos           text[] not null default '{}',  -- one per colour (front) / extra photos
  photos_back      text[] not null default '{}',  -- clothing back photos, one per colour
  condition_photos text[] not null default '{}',  -- sneakers: real photos of the exact pair
  in_stock         boolean not null default true,
  visible          boolean not null default true,
  sort             integer not null default 0,
  search_text      text generated always as (
                     lower(
                       coalesce(name,'') || ' ' || coalesce(brand,'') || ' ' || coalesce(colourway,'') || ' ' ||
                       coalesce(description,'') || ' ' || coalesce(spec,'') || ' ' || coalesce(condition,'') || ' ' ||
                       coalesce(style,'') || ' ' || coalesce(print_text,'') || ' ' || coalesce(colours::text,'')
                     )
                   ) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists products_dept_idx   on public.products (department_id, subcategory_id) where visible;
create index if not exists products_search_idx on public.products using gin (search_text extensions.gin_trgm_ops);
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

create table if not exists public.settings (
  key        text primary key,
  value      text,
  updated_at timestamptz not null default now()
);

create table if not exists public.help_pages (
  id      bigint generated always as identity primary key,
  title   text not null,
  content text not null default '',
  sort    integer not null default 0,
  visible boolean not null default true
);

-- ---------- customers ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text,
  phone         text,
  address_line1 text,
  address_line2 text,
  city          text,
  state         text,
  pincode       text,
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- a profile row is created automatically for every new sign-up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.cart_items (
  user_id    uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  size       text not null default '',
  colour     text not null default '',
  qty        integer not null default 1 check (qty between 1 and 10),
  added_at   timestamptz not null default now(),
  primary key (user_id, product_id, size, colour)
);

create table if not exists public.wishlist_items (
  user_id    uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create sequence if not exists public.order_number_seq start 1001;
create table if not exists public.orders (
  id           uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('KK-' || nextval('public.order_number_seq')),
  user_id      uuid references auth.users(id) on delete set null,
  status       text not null default 'pending'
               check (status in ('pending','confirmed','paid','shipped','delivered','cancelled')),
  items        jsonb not null,           -- snapshot: [{product_id,name,brand,size,colour,qty,unit_price,image}]
  subtotal     integer not null check (subtotal >= 0),
  customer     jsonb not null default '{}'::jsonb,   -- snapshot of name / phone / address at order time
  note         text,
  admin_note   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- ROW LEVEL SECURITY
-- The backend on Render connects with the database password and does all
-- writes. The browser only ever gets the public "anon" key, so these
-- policies make sure that key can read the shop and nothing private.
-- =====================================================================
alter table public.departments    enable row level security;
alter table public.subcategories  enable row level security;
alter table public.products       enable row level security;
alter table public.settings       enable row level security;
alter table public.help_pages     enable row level security;
alter table public.profiles       enable row level security;
alter table public.cart_items     enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders         enable row level security;

drop policy if exists "public read departments"   on public.departments;
drop policy if exists "public read subcategories" on public.subcategories;
drop policy if exists "public read products"      on public.products;
drop policy if exists "public read settings"      on public.settings;
drop policy if exists "public read help"          on public.help_pages;
drop policy if exists "own profile"               on public.profiles;
drop policy if exists "own cart"                  on public.cart_items;
drop policy if exists "own wishlist"              on public.wishlist_items;
drop policy if exists "own orders"                on public.orders;

create policy "public read departments"   on public.departments   for select to anon, authenticated using (visible);
create policy "public read subcategories" on public.subcategories for select to anon, authenticated using (visible);
create policy "public read products"      on public.products      for select to anon, authenticated using (visible);
create policy "public read settings"      on public.settings      for select to anon, authenticated using (true);
create policy "public read help"          on public.help_pages    for select to anon, authenticated using (visible);
create policy "own profile"   on public.profiles       for select to authenticated using ((select auth.uid()) = id);
create policy "own cart"      on public.cart_items     for select to authenticated using ((select auth.uid()) = user_id);
create policy "own wishlist"  on public.wishlist_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "own orders"    on public.orders         for select to authenticated using ((select auth.uid()) = user_id);

-- ---------- product photo uploads (admin panel) ----------
-- Public bucket: anyone can view a photo by its URL; only the backend can upload.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;
