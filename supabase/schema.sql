-- Venture: synced backend (optional). Not used yet: js/config.js says backend 'local'.
-- To switch on later: create a Supabase project, run this file in its SQL editor, then set in js/config.js
--   window.VENTURE_CONFIG = { backend: 'supabase', supabaseUrl: 'https://<project>.supabase.co', supabaseAnonKey: '<anon key>' };
-- and load supabase-js (self-hosted in lib/, and add the project URL to connect-src in each page's Content-Security-Policy).
-- The anon key is public by design; what keeps the data private is row-level security below: every row belongs to the
-- signed-in user who wrote it, and nobody else can read, change or delete it. Never put the service_role key in the site.

create table if not exists public.venture_docs (
  owner      uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  col        text        not null check (col ~ '^[a-z]{1,40}$'),
  id         text        not null check (char_length(id) between 1 and 200),
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (owner, col, id)
);

alter table public.venture_docs enable row level security;
alter table public.venture_docs force row level security;

-- one policy per action, each tied to the signed-in user (select auth.uid() is evaluated once per query)
drop policy if exists "own rows: read"   on public.venture_docs;
drop policy if exists "own rows: add"    on public.venture_docs;
drop policy if exists "own rows: change" on public.venture_docs;
drop policy if exists "own rows: delete" on public.venture_docs;
create policy "own rows: read"   on public.venture_docs for select to authenticated using (owner = (select auth.uid()));
create policy "own rows: add"    on public.venture_docs for insert to authenticated with check (owner = (select auth.uid()));
create policy "own rows: change" on public.venture_docs for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "own rows: delete" on public.venture_docs for delete to authenticated using (owner = (select auth.uid()));

-- signed-out visitors get nothing at all
revoke all on public.venture_docs from anon;
grant select, insert, update, delete on public.venture_docs to authenticated;

-- a single record can't be used to fill the database (2 MB per row)
alter table public.venture_docs drop constraint if exists venture_docs_size;
alter table public.venture_docs add constraint venture_docs_size check (pg_column_size(data) < 2000000);

-- live sync between devices (realtime respects the policies above)
do $$ begin
  alter publication supabase_realtime add table public.venture_docs;
exception when duplicate_object then null; end $$;

-- In the Supabase dashboard also: Auth > turn off "Allow new users to sign up" once your account exists
-- (js/config.js allowSignup stays false), and turn on email OTP only.
