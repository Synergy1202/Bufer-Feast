-- Support messages from the public /support form, and closing them from
-- /admin/support.
--
-- The table already exists in the live project (it was made in the Supabase
-- dashboard), so this only writes its shape down and makes sure an admin can
-- mark a message "closed". Who closed it, when, and any notes are kept in
-- admin_audit_logs (action 'support_ticket_updated'), not here.
--
-- Safe to run more than once.

create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  subject text not null,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.support_requests
  alter column status set default 'open';

-- Replace any older status rule with open/closed. NOT VALID leaves rows that
-- already exist alone; the admin pages treat anything but 'open' as closed.
alter table public.support_requests
  drop constraint if exists support_requests_status_check;

alter table public.support_requests
  add constraint support_requests_status_check
  check (status in ('open', 'closed')) not valid;

create index if not exists support_requests_status_created_idx
  on public.support_requests (status, created_at);

-- Only the server (service role) reads or writes these.
alter table public.support_requests enable row level security;
grant select, insert, update on public.support_requests to service_role;
