-- Run in a separate Supabase preview project. The live project is not needed.
begin;

create schema if not exists npds_private;
revoke all on schema npds_private from public, anon, authenticated;

create table if not exists public.community_intake (
  id uuid primary key,
  kind text not null check (kind in ('contact', 'athlete')),
  status text not null default 'new',
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewer_id uuid,
  review_note text not null default '',
  replies jsonb not null default '[]'::jsonb check (jsonb_typeof(replies) = 'array'),
  check ((kind = 'contact' and status in ('new', 'waiting', 'resolved'))
      or (kind = 'athlete' and status in ('new', 'needs_correction', 'approved', 'declined')))
);

alter table public.community_intake enable row level security;
revoke all on public.community_intake from public, anon, authenticated;
grant select, insert, update on public.community_intake to service_role;
create index if not exists community_intake_review_idx on public.community_intake (kind, status, created_at desc);
create index if not exists community_intake_match_idx on public.community_intake
  ((payload ->> 'matchKey')) where kind = 'athlete';

create table if not exists npds_private.community_rate_limit (
  fingerprint text not null,
  period_start timestamptz not null,
  attempts integer not null,
  primary key (fingerprint, period_start)
);
alter table npds_private.community_rate_limit enable row level security;
grant usage on schema npds_private to service_role;
grant select, insert, update, delete on npds_private.community_rate_limit to service_role;

-- This entry point is accessible only to the preview server's service role.
create or replace function public.receive_community_intake(
  request_id uuid, request_kind text, request_payload jsonb, fingerprint_key text
)
returns uuid
language plpgsql
set search_path = ''
as $intake$
declare
  used integer;
  current_hour timestamptz := date_trunc('hour', now());
begin
  if exists (select 1 from public.community_intake where id = request_id) then
    return request_id;
  end if;
  delete from npds_private.community_rate_limit where period_start < current_hour - interval '2 hours';
  insert into npds_private.community_rate_limit as limits (fingerprint, period_start, attempts)
  values (fingerprint_key, current_hour, 1)
  on conflict (fingerprint, period_start)
  do update set attempts = limits.attempts + 1
  returning attempts into used;
  if used > 12 then raise sqlstate 'PT429' using message = 'Please wait before sending another submission.'; end if;
  insert into public.community_intake (id, kind, payload) values (request_id, request_kind, request_payload)
  on conflict (id) do nothing;
  return request_id;
end;
$intake$;

revoke execute on function public.receive_community_intake(uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.receive_community_intake(uuid, text, jsonb, text) to service_role;

commit;
