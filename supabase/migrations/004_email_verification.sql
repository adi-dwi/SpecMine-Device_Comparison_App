alter table public.users
  add column if not exists email_verified_at timestamptz;

-- One row per code request. A new account is kept here until its code is entered.
create table if not exists public.email_verifications (
  id uuid primary key,
  purpose text not null check (purpose in ('register', 'verify', 'change')),
  email text not null,
  user_id bigint references public.users(id) on delete cascade,
  name text,
  password_hash text,
  code_hash text not null,
  attempts integer not null default 0,
  send_count integer not null default 1,
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_email_verifications_created on public.email_verifications (created_at);
alter table public.email_verifications enable row level security;
