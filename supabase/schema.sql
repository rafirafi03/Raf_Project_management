-- Personal Project & Earnings Tracker — Supabase schema
-- Run this once in the Supabase SQL editor (Dashboard → SQL → New query).
-- Every row is owned by the signed-in user and protected by Row Level Security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_name           text not null check (length(trim(project_name)) > 0),
  description            text,
  website_url            text,
  github_url             text,
  location               text,
  client_name            text,
  client_company         text,
  client_phone           text,
  client_email           text,
  project_source         text,
  total_project_amount   numeric(14, 2) not null default 0 check (total_project_amount >= 0),
  my_earnings            numeric(14, 2) not null default 0 check (my_earnings >= 0),
  additional_expenses    numeric(14, 2) not null default 0 check (additional_expenses >= 0),
  due_date               date,
  start_date             date,
  expected_delivery_date date,
  completion_date        date,
  status                 text not null default 'not_started'
                         check (status in ('not_started', 'in_progress', 'on_hold', 'completed', 'cancelled')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create index if not exists projects_user_idx on public.projects (user_id);

-- ---------------------------------------------------------------------------
-- payments (each installment is its own row → no double counting)
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id            uuid not null references public.projects (id) on delete cascade,
  amount                numeric(14, 2) not null check (amount > 0),
  payment_date          date not null,
  payment_method        text not null default 'upi'
                        check (payment_method in ('upi', 'bank_transfer', 'cash', 'razorpay', 'other')),
  transaction_reference text,
  notes                 text,
  created_at            timestamptz not null default now()
);

create index if not exists payments_project_idx on public.payments (project_id);
create index if not exists payments_date_idx on public.payments (payment_date);

-- ---------------------------------------------------------------------------
-- project_timeline
-- payment_id links automatic "Payment Received" entries to their payment so
-- editing/deleting a payment keeps the timeline in sync.
-- ---------------------------------------------------------------------------
create table if not exists public.project_timeline (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id    uuid not null references public.projects (id) on delete cascade,
  payment_id    uuid references public.payments (id) on delete cascade,
  title         text not null check (length(trim(title)) > 0),
  description   text,
  activity_type text not null default 'update'
                check (activity_type in ('created', 'started', 'payment', 'status_changed', 'completed', 'update')),
  activity_date date not null default current_date,
  created_at    timestamptz not null default now()
);

create index if not exists timeline_project_idx on public.project_timeline (project_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: only the owner can see or change their rows
-- ---------------------------------------------------------------------------
alter table public.projects         enable row level security;
alter table public.payments         enable row level security;
alter table public.project_timeline enable row level security;

drop policy if exists "own projects" on public.projects;
create policy "own projects" on public.projects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid()))
  );

drop policy if exists "own timeline" on public.project_timeline;
create policy "own timeline" on public.project_timeline
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid()))
  );
