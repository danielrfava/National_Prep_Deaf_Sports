-- Preview migration. Apply to an isolated Supabase project before enabling the portal release.
begin;

alter table public.game_submissions
  add column school_review_required boolean not null default false,
  add column school_review_decision text check (school_review_decision in ('approved', 'returned')),
  add column school_review_by uuid references public.user_profiles(id),
  add column school_review_at timestamptz,
  add column school_review_note text,
  alter column game_date drop not null,
  add constraint dated_game_or_evidence check (
    game_date is not null
    or (school_review_required and coalesce(game_data ->> 'submission_scope', '') = 'archive_only'
        and nullif(game_data ->> 'school_evidence_path', '') is not null)
  );

-- New browser submissions need a school review. Existing rows and back-office imports retain their state.
create policy "New portal submissions require school review"
on public.game_submissions as restrictive for insert to authenticated
with check (
  status = 'pending' and school_review_required and school_review_decision is null
  and school_review_by is null and school_review_at is null and school_review_note is null
  and submitted_by = (select auth.uid())
  and exists (select 1 from public.user_profiles p where p.id = (select auth.uid())
              and p.school_id = submitter_school_id and p.status = 'approved' and p.archived_at is null
              and p.role in ('athletic_director','assistant_ad','coach','stats_staff','volunteer','school_staff'))
);

create policy "ADs can read their school's review queue"
on public.game_submissions for select to authenticated
using (
  school_review_required and exists (
    select 1 from public.user_profiles p where p.id = (select auth.uid())
    and p.school_id = submitter_school_id and p.role = 'athletic_director'
    and p.status = 'approved' and p.archived_at is null
  )
);

create function public.guard_school_submission_review()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    if old.school_review_required then
      if old.school_review_decision is distinct from 'approved' then
        raise exception 'The school Athletic Director must approve this submission first.';
      end if;
      if old.game_data ? 'school_evidence_path' and
         jsonb_array_length(coalesce(old.game_data -> 'players', '[]'::jsonb)) = 0 then
        raise exception 'Photo evidence needs checked stat rows before publication.';
      end if;
    end if;
    if not exists (select 1 from public.user_profiles p where p.id = auth.uid()
                   and p.status = 'approved' and p.archived_at is null and (
                     p.role = 'admin' or (old.school_review_required and p.role = 'athletic_director'
                     and p.school_id = old.submitter_school_id and old.school_review_by = p.id)
                   )) then
      raise exception 'An authorized reviewer is required to publish this submission.';
    end if;
  end if;

  if current_user not in ('postgres', 'service_role') and (
      new.school_review_required is distinct from old.school_review_required
      or new.school_review_decision is distinct from old.school_review_decision
      or new.school_review_by is distinct from old.school_review_by
      or new.school_review_at is distinct from old.school_review_at
      or new.school_review_note is distinct from old.school_review_note
  ) then
    raise exception 'Use the school review action to record a decision.';
  end if;
  return new;
end;
$$;

create trigger guard_school_submission_review
before update on public.game_submissions
for each row execute function public.guard_school_submission_review();

create function public.review_school_submission(submission_id uuid, decision text, review_note text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  actor public.user_profiles%rowtype;
  reviewed public.game_submissions%rowtype;
  canonical_school_name text;
begin
  select * into actor from public.user_profiles where id = auth.uid();
  if not found or actor.role is distinct from 'athletic_director' or actor.status is distinct from 'approved'
     or actor.archived_at is not null or actor.school_id is null then
    raise exception 'An approved Athletic Director account is required.';
  end if;
  if decision is null or decision not in ('approved', 'returned') then
    raise exception 'Choose approve or return.';
  end if;
  if decision = 'returned' and nullif(btrim(review_note), '') is null then
    raise exception 'Provide a reason when returning a submission.';
  end if;

  select * into reviewed from public.game_submissions
   where id = submission_id and submitter_school_id = actor.school_id
     and school_review_required and status = 'pending' and school_review_decision is null
   for update;
  if not found then
    raise exception 'No school submission is awaiting your review.';
  end if;

  if decision = 'approved' and not (reviewed.game_data ? 'school_evidence_path') then
    if reviewed.game_date is null or jsonb_typeof(reviewed.game_data -> 'players') is distinct from 'array'
       or jsonb_array_length(reviewed.game_data -> 'players') = 0 then
      raise exception 'Add checked player stat rows before publishing.';
    end if;
    if exists (
      select 1 from jsonb_array_elements(reviewed.game_data -> 'players') player
      where player ->> 'school_id' is distinct from actor.school_id
        or nullif(btrim(player ->> 'name'), '') is null
        or jsonb_typeof(player -> 'stats') is distinct from 'object'
        or player -> 'stats' = '{}'::jsonb
    ) then
      raise exception 'School approval can publish only named athletes with stats assigned to this school.';
    end if;
    if reviewed.home_score is not null and reviewed.away_score is not null
       and actor.school_id is distinct from reviewed.home_team_id
       and actor.school_id is distinct from reviewed.away_team_id then
      raise exception 'The approved school must be a team in the submitted game.';
    end if;
    select full_name into canonical_school_name from public.schools where id = actor.school_id;
    if canonical_school_name is null then raise exception 'The school could not be verified.'; end if;
    reviewed.game_data := jsonb_set(reviewed.game_data, '{players}', (
      select jsonb_agg(player || jsonb_build_object('school_name', canonical_school_name) order by ordinal)
      from jsonb_array_elements(reviewed.game_data -> 'players') with ordinality as rows(player, ordinal)
    ));
  end if;

  update public.game_submissions
     set school_review_decision = decision, school_review_by = actor.id, school_review_at = now(),
         school_review_note = nullif(left(btrim(review_note), 500), ''), game_data = reviewed.game_data
   where id = reviewed.id;

  if decision = 'returned' then return 'returned'; end if;
  if reviewed.game_data ? 'school_evidence_path' then return 'evidence_verified'; end if;

  perform public.approve_game_submission(reviewed.id);
  return 'published';
end;
$$;

revoke all on function public.review_school_submission(uuid, text, text) from public, anon;
grant execute on function public.review_school_submission(uuid, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('school-submission-evidence', 'school-submission-evidence', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic','image/heif']);

create policy "School reporters upload their own evidence"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'school-submission-evidence'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.user_profiles p where p.id = (select auth.uid())
              and p.school_id is not null and p.status = 'approved' and p.archived_at is null
              and p.role in ('athletic_director','assistant_ad','coach','stats_staff','volunteer','school_staff'))
);

create policy "School review evidence is private"
on storage.objects for select to authenticated
using (
  bucket_id = 'school-submission-evidence'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.user_profiles p join public.game_submissions s
        on s.game_data ->> 'school_evidence_path' = storage.objects.name
        and (storage.foldername(storage.objects.name))[1] = s.submitted_by::text
      where p.id = (select auth.uid()) and p.status = 'approved' and p.archived_at is null
        and (p.role = 'admin' or (p.role = 'athletic_director' and p.school_id = s.submitter_school_id))
    )
  )
);

create policy "Reporters can remove unsubmitted evidence"
on storage.objects for delete to authenticated
using (
  bucket_id = 'school-submission-evidence'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (
    select 1 from public.game_submissions s
    where s.submitted_by = (select auth.uid()) and s.game_data ->> 'school_evidence_path' = storage.objects.name
  )
);

commit;
