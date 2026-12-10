-- Fire Exotics — Dedicated Supabase Schema
-- Run this once in your NEW Supabase project's SQL Editor.

-- 1. Available & Sold Puppies
create table if not exists public.pups (
  id text primary key,
  name text not null,
  breed text not null,
  breed_category text not null,
  sex text not null,
  color text,
  eyes text,
  dob text,
  dob_display text,
  go_home text,
  go_home_display text,
  price integer not null default 3000,
  deposit integer not null default 500,
  status text not null default 'Available Now',
  image text,
  gallery jsonb default '[]'::jsonb,
  tagline text,
  bio text,
  traits jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

-- 2. Studs
create table if not exists public.studs (
  id text primary key,
  name text not null,
  subtitle text,
  breed text not null,
  color text,
  coat text,
  dna text,
  stud_fee integer not null default 1000,
  lock_in_fee integer not null default 500,
  location text,
  image text,
  bio text,
  genetics jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

-- 3. Reservations & Orders (powers Buyer Portal & Admin)
create table if not exists public.orders (
  ref_id text primary key,
  type text not null,
  item_id text not null,
  item_name text not null,
  breed text,
  buyer_name text not null,
  buyer_phone text,
  buyer_email text,
  buyer_state text,
  method text,
  pay_type text,
  delivery text,
  starter_kit boolean default false,
  total_price integer not null,
  amount_paid integer not null default 500,
  balance_due integer not null default 0,
  status text not null default 'Pending Payment Verification',
  milestones jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- 4. VIP Early Bird Litter Drop Leads
create table if not exists public.vip_leads (
  id bigint generated always as identity primary key,
  name text not null,
  contact text not null,
  breed text,
  state text,
  priority_pass boolean default false,
  created_at timestamptz default now()
);

-- 5. FaceTime Requests
create table if not exists public.facetime_requests (
  id bigint generated always as identity primary key,
  name text not null,
  phone text not null,
  pup text,
  preferred_time text,
  created_at timestamptz default now()
);

-- 6. Real-Time Analytics Events
create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  event_type text not null,
  payload jsonb default '{}'::jsonb,
  month_idx integer,
  day_idx integer,
  hour_idx integer,
  created_at timestamptz default now()
);

-- 7. Kennel Settings
create table if not exists public.kennel_settings (
  id text primary key default 'default',
  deposit_amount integer default 500,
  starter_kit_price integer default 125,
  cash_app text default '$FireExoticsNC',
  venmo text default '@FireExoticsNC',
  zelle text default 'payments@fireexotic.com',
  updated_at timestamptz default now()
);

-- Enable Row Level Security (RLS)
alter table public.pups enable row level security;
alter table public.studs enable row level security;
alter table public.orders enable row level security;
alter table public.vip_leads enable row level security;
alter table public.facetime_requests enable row level security;
alter table public.analytics_events enable row level security;
alter table public.kennel_settings enable row level security;

-- Public Storefront Policies (allows live site & admin portal to read/write)
create policy "Public read pups" on public.pups for select using (true);
create policy "Public write pups" on public.pups for all using (true) with check (true);

create policy "Public read studs" on public.studs for select using (true);
create policy "Public write studs" on public.studs for all using (true) with check (true);

create policy "Public read orders" on public.orders for select using (true);
create policy "Public write orders" on public.orders for all using (true) with check (true);

create policy "Public write vip" on public.vip_leads for all using (true) with check (true);
create policy "Public write facetime" on public.facetime_requests for all using (true) with check (true);
create policy "Public write analytics" on public.analytics_events for all using (true) with check (true);
create policy "Public read/write settings" on public.kennel_settings for all using (true) with check (true);
