-- Additive setup for the private original-file archive.
-- Install before enabling archive uploads on the public site.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('submission-evidence', 'submission-evidence', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Approved staff can attach submission evidence" on storage.objects;
create policy "Approved staff can attach submission evidence"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'submission-evidence'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and array_length(storage.foldername(name), 1) = 1
  and storage.filename(name) ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(pdf|jpe?g|png|webp)$'
  and exists (
    select 1 from public.user_profiles viewer
    where viewer.id = (select auth.uid()) and viewer.school_id is not null
      and (viewer.role = 'admin' or (viewer.status = 'approved'
        and viewer.role in ('athletic_director', 'assistant_ad', 'coach', 'stats_staff', 'volunteer', 'school_staff')))
  )
);

drop policy if exists "Admins and uploaders can read submission evidence" on storage.objects;
create policy "Admins and uploaders can read submission evidence"
on storage.objects for select to authenticated
using (
  bucket_id = 'submission-evidence'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.user_profiles viewer
      where viewer.id = (select auth.uid()) and viewer.role = 'admin')
  )
);

-- A season sheet or historical source can be valid without a game date.
-- Publication continues through the existing review and validation pipeline.
alter table public.game_submissions alter column game_date drop not null;

alter table public.game_submissions drop constraint if exists game_submissions_status_check;
alter table public.game_submissions add constraint game_submissions_status_check
  check (status in ('pending', 'approved', 'rejected', 'archived'));

-- Restrict new evidence to its own authenticated upload path. Existing
-- metadata-only submissions remain readable and can still be reviewed.
alter table public.game_submissions drop constraint if exists archive_evidence_submission_check;
alter table public.game_submissions add constraint archive_evidence_submission_check check (
  ((game_data ->> 'submission_scope') is distinct from 'pdf_review' or status is distinct from 'approved')
  and ((game_data ->> 'source') is distinct from 'archive_evidence' or (
    (status in ('pending', 'rejected', 'archived')) is true
    and ((game_data ->> 'submission_scope') = 'pdf_review') is true
    and ((game_data #>> '{parse_review,evidence_path}') ~
      ('^' || submitted_by::text || '/' || id::text || '\.(pdf|jpe?g|png|webp)$')) is true
  ))
) not valid;

-- Preserve the existing writer and require admin authorization at its entry point.
do $setup$
begin
  if to_regprocedure('public.write_approved_submission(uuid)') is null then
    alter function public.approve_game_submission(uuid) rename to write_approved_submission;
  end if;
end
$setup$;

revoke execute on function public.write_approved_submission(uuid) from public, anon, authenticated;

create or replace function public.approve_game_submission(submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $review$
declare
  entry public.game_submissions%rowtype;
begin
  if not exists (
    select 1 from public.user_profiles viewer
    where viewer.id = (select auth.uid()) and viewer.role = 'admin'
  ) then
    raise exception 'Admin review access is required' using errcode = '42501';
  end if;

  select * into entry from public.game_submissions
    where id = submission_id for update;
  if not found then raise exception 'Submission not found'; end if;
  if entry.status = 'approved' then return; end if;
  if entry.status is distinct from 'pending' then raise exception 'This submission is no longer pending'; end if;
  if entry.game_data ->> 'submission_scope' = 'pdf_review' then
    raise exception 'Archive evidence is reviewed without publishing stats';
  end if;
  if entry.game_date is null and (
    entry.game_data ->> 'submission_scope' in ('game_boxscore', 'boxscore_text', 'schedule_results')
    or (
      coalesce(entry.home_team_id, entry.game_data #>> '{game,home_team,name}') is not null
      and coalesce(entry.away_team_id, entry.game_data #>> '{game,away_team,name}') is not null
      and coalesce(entry.home_score::text, entry.game_data #>> '{game,home_team,score}') is not null
      and coalesce(entry.away_score::text, entry.game_data #>> '{game,away_team,score}') is not null
    )
  ) then raise exception 'A game date is required to publish a matchup'; end if;

  perform public.write_approved_submission(submission_id);
end;
$review$;

revoke execute on function public.approve_game_submission(uuid) from public, anon;
grant execute on function public.approve_game_submission(uuid) to authenticated;

commit;
