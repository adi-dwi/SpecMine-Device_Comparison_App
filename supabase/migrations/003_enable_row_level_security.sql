-- Supabase also serves tables in the public schema through its own data API.
-- With row level security on and no policies, that API can read and write nothing here.
-- The backend is unaffected: it connects as the tables' owner, which bypasses these checks.
alter table public.users enable row level security;
alter table public.user_sessions enable row level security;
alter table public.user_favorites enable row level security;
alter table public.saved_comparisons enable row level security;
alter table public.devices enable row level security;
