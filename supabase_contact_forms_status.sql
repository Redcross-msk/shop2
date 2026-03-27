-- Ensure contact_forms table and status column exist
-- Run this in Supabase SQL Editor

-- 1) Create table if it doesn't exist (minimal schema used by the app)
create table if not exists public.contact_forms (
  id bigint generated always as identity primary key,
  created_at timestamp with time zone default now(),
  appeal_number text,
  name text,
  surname text,
  email text,
  topic text,
  message text,
  status text default 'new'
);

-- 2) Make sure status column exists with default
alter table public.contact_forms
  add column if not exists status text default 'new';

-- 2a) Ensure other columns the app uses exist (no-op if present)
alter table public.contact_forms
  add column if not exists appeal_number text;
alter table public.contact_forms
  add column if not exists name text;
alter table public.contact_forms
  add column if not exists surname text;
alter table public.contact_forms
  add column if not exists email text;
alter table public.contact_forms
  add column if not exists topic text;
alter table public.contact_forms
  add column if not exists message text;
alter table public.contact_forms
  add column if not exists created_at timestamp with time zone default now();

-- 3) Index for status filtering
create index if not exists idx_contact_forms_status on public.contact_forms(status);

-- 4) Backfill existing rows if needed
update public.contact_forms set status = 'new' where status is null;

-- 5) Quick checks
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_name = 'contact_forms'
order by ordinal_position;

select id, appeal_number, name, email, topic, status, created_at
from public.contact_forms
order by created_at desc
limit 10;


