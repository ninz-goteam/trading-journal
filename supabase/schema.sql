-- ============================================
-- Trading Journal - Supabase Schema
-- Run this in your Supabase SQL Editor
-- ============================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- ============================================
-- PROFILES TABLE
-- ============================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  initial_capital numeric not null default 0,
  current_capital numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, initial_capital, current_capital)
  values (new.id, 0, 0);
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Auto-update updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute procedure public.handle_updated_at();

-- ============================================
-- TRADES TABLE
-- ============================================
create table public.trades (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  symbol text not null,
  side text not null check (side in ('long', 'short')),
  entry_price numeric not null,
  exit_price numeric,
  quantity numeric not null,
  stop_loss numeric,
  take_profit numeric,
  status text not null default 'open' check (status in ('open', 'closed')),
  pnl numeric,
  pnl_percent numeric,
  fees numeric not null default 0,
  notes text,
  tags text[] default '{}',
  entry_date timestamptz not null default now(),
  exit_date timestamptz,
  created_at timestamptz not null default now()
);

alter table public.trades enable row level security;

create policy "Users can view own trades"
  on public.trades for select
  using (auth.uid() = user_id);

create policy "Users can insert own trades"
  on public.trades for insert
  with check (auth.uid() = user_id);

create policy "Users can update own trades"
  on public.trades for update
  using (auth.uid() = user_id);

create policy "Users can delete own trades"
  on public.trades for delete
  using (auth.uid() = user_id);

-- Index for common queries
create index trades_user_status_idx on public.trades (user_id, status);
create index trades_user_exit_date_idx on public.trades (user_id, exit_date);

-- ============================================
-- MIGRATION: Add broker + gross_pnl columns
-- Run this if you already have the trades table created above
-- ============================================
alter table public.trades
  add column if not exists broker text,
  add column if not exists gross_pnl numeric;

-- Enable real-time for trades
alter publication supabase_realtime add table public.trades;

-- ============================================
-- CAPITAL TRANSACTIONS TABLE
-- ============================================
create table public.capital_transactions (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null check (type in ('deposit', 'withdrawal')),
  amount numeric not null check (amount > 0),
  note text,
  created_at timestamptz not null default now()
);

alter table public.capital_transactions enable row level security;

create policy "Users can view own capital transactions"
  on public.capital_transactions for select
  using (auth.uid() = user_id);

create policy "Users can insert own capital transactions"
  on public.capital_transactions for insert
  with check (auth.uid() = user_id);

create index capital_transactions_user_idx on public.capital_transactions (user_id, created_at desc);
