-- ============================================
-- NPDS APPROVAL PIPELINE UPGRADE
-- ============================================
-- Install archive-evidence-setup.sql first. The admin RPC stays the
-- entry point, while this writer handles the database changes it authorizes.
begin;

create or replace function public.write_approved_submission(submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  submission_record public.game_submissions%rowtype;
  submission_json jsonb;
  game_payload jsonb;
  parse_review jsonb;
  player_record jsonb;
  raw_row jsonb;
  season_value text;
  public_sport text;
  player_name_value text;
  source_value text;
  school_name_value text;
  school_id_value text;
  home_team_name text;
  away_team_name text;
  sport_variant_value text;
  new_game_id uuid;
  home_score integer;
  away_score integer;
  has_game_score boolean;
  has_real_matchup boolean;
  has_games_sport_variant boolean;
  has_raw_school_id boolean;
  has_raw_source_url boolean;
  has_raw_history_url boolean;
  has_raw_sport_variant boolean;
  insert_columns text[];
  insert_values text[];
  insert_sql text;
begin
  if not exists (
    select 1 from public.user_profiles viewer
    where viewer.id = (select auth.uid()) and viewer.role = 'admin'
  ) then
    raise exception 'Admin review access is required' using errcode = '42501';
  end if;

  select *
  into submission_record
  from public.game_submissions
  where id = submission_id
  for update;

  if not found then
    raise exception 'Submission not found';
  end if;

  if submission_record.status = 'approved' then
    return;
  end if;

  if submission_record.status is distinct from 'pending' or submission_record.game_data ->> 'submission_scope' = 'pdf_review' then
    raise exception 'Only pending stats can be published';
  end if;

  submission_json := to_jsonb(submission_record);
  game_payload := coalesce(submission_record.game_data -> 'game', '{}'::jsonb);
  parse_review := coalesce(submission_record.game_data -> 'parse_review', '{}'::jsonb);

  home_team_name := coalesce(
    nullif(game_payload -> 'home_team' ->> 'name', ''),
    (select s.full_name from public.schools s where s.id = submission_record.home_team_id),
    nullif(submission_record.home_team_id, '')
  );

  away_team_name := coalesce(
    nullif(game_payload -> 'away_team' ->> 'name', ''),
    (select s.full_name from public.schools s where s.id = submission_record.away_team_id),
    nullif(submission_record.away_team_id, '')
  );

  if coalesce(game_payload -> 'home_team' ->> 'score', submission_json ->> 'home_score', '') ~ '^-?[0-9]+$' then
    home_score := coalesce(game_payload -> 'home_team' ->> 'score', submission_json ->> 'home_score')::integer;
  else
    home_score := null;
  end if;

  if coalesce(game_payload -> 'away_team' ->> 'score', submission_json ->> 'away_score', '') ~ '^-?[0-9]+$' then
    away_score := coalesce(game_payload -> 'away_team' ->> 'score', submission_json ->> 'away_score')::integer;
  else
    away_score := null;
  end if;

  has_game_score := home_score is not null and away_score is not null;
  has_real_matchup :=
    coalesce(home_team_name, '') <> ''
    and coalesce(away_team_name, '') <> ''
    and lower(home_team_name) not in ('home', 'away', 'unknown', 'n/a')
    and lower(away_team_name) not in ('home', 'away', 'unknown', 'n/a');

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'games'
      and column_name = 'sport_variant'
  )
  into has_games_sport_variant;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'raw_stat_rows'
      and column_name = 'school_id'
  )
  into has_raw_school_id;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'raw_stat_rows'
      and column_name = 'source_url'
  )
  into has_raw_source_url;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'raw_stat_rows'
      and column_name = 'history_url'
  )
  into has_raw_history_url;

  select exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'raw_stat_rows'
      and column_name = 'sport_variant'
  )
  into has_raw_sport_variant;

  sport_variant_value := coalesce(
    nullif(submission_json ->> 'sport_variant', ''),
    nullif(submission_record.game_data ->> 'football_format', ''),
    nullif(game_payload ->> 'football_format', ''),
    nullif(game_payload ->> 'sport_variant', ''),
    nullif(parse_review ->> 'football_format', '')
  );

  if has_real_matchup and has_game_score then
    if submission_record.game_date is null then
      raise exception 'A game date is required to publish a matchup';
    end if;
    if has_games_sport_variant then
      insert into public.games (
        submission_id,
        game_date,
        sport,
        gender,
        sport_variant,
        home_team_id,
        home_team_name,
        away_team_id,
        away_team_name,
        home_score,
        away_score,
        location
      )
      values (
        submission_record.id,
        submission_record.game_date,
        submission_record.sport,
        submission_record.gender,
        sport_variant_value,
        submission_record.home_team_id,
        home_team_name,
        submission_record.away_team_id,
        away_team_name,
        home_score,
        away_score,
        coalesce(submission_record.location, nullif(game_payload ->> 'location', ''))
      )
      returning id into new_game_id;
    else
      insert into public.games (
        submission_id,
        game_date,
        sport,
        gender,
        home_team_id,
        home_team_name,
        away_team_id,
        away_team_name,
        home_score,
        away_score,
        location
      )
      values (
        submission_record.id,
        submission_record.game_date,
        submission_record.sport,
        submission_record.gender,
        submission_record.home_team_id,
        home_team_name,
        submission_record.away_team_id,
        away_team_name,
        home_score,
        away_score,
        coalesce(submission_record.location, nullif(game_payload ->> 'location', ''))
      )
      returning id into new_game_id;
    end if;
  end if;

  public_sport := concat_ws(' ',
    case
      when submission_record.sport ~* '^(boys|girls)[[:space:]]' then null
      when lower(submission_record.gender) = 'boys' then 'Boys'
      when lower(submission_record.gender) = 'girls' then 'Girls'
    end,
    initcap(submission_record.sport)
  );
  if new_game_id is null then
    if submission_record.game_data ->> 'submission_scope' in ('game_boxscore', 'boxscore_text', 'schedule_results') then
      raise exception 'A complete matchup is required to publish game results';
    end if;
    if jsonb_array_length(coalesce(submission_record.game_data -> 'players', '[]'::jsonb)) = 0 then
      raise exception 'At least one athlete row is required to publish season stats';
    end if;
    -- Serialize approvals for this category so concurrent reviews cannot
    -- approve two copies of the same athlete season.
    perform pg_advisory_xact_lock(hashtextextended('npds season ' || public_sport, 0));
  end if;

  source_value := case when submission_record.original_data ~* '^https://[^/[:space:]@]+(/[^[:space:]]*)?$'
    then submission_record.original_data end;

  for player_record in
    select value
    from jsonb_array_elements(coalesce(submission_record.game_data -> 'players', '[]'::jsonb))
  loop
    season_value := coalesce(
      nullif(player_record -> 'meta' ->> 'season', ''),
      nullif(parse_review -> 'detected_seasons' ->> 0, ''),
      nullif(submission_record.game_date::text, '')
    );
    player_name_value := nullif(trim(player_record ->> 'name'), '');
    if player_name_value is null then raise exception 'An athlete name is required'; end if;

    school_name_value := coalesce(
      nullif(player_record ->> 'school_name', ''),
      nullif(player_record ->> 'team', ''),
      home_team_name,
      away_team_name,
      nullif(submission_record.submitter_school_id, ''),
      'Unknown'
    );

    school_id_value := coalesce(
      nullif(player_record ->> 'school_id', ''),
      nullif(submission_record.submitter_school_id, '')
    );

    if new_game_id is null then
      season_value := regexp_replace(trim(season_value), '[^0-9]+', '-', 'g');
      season_value := regexp_replace(season_value, '^(?:[0-9]{2})?([0-9]{2})-(?:[0-9]{2})?([0-9]{2})$', '\1-\2');
      if season_value is null or season_value !~ '^[0-9]{2}-[0-9]{2}$' then
        raise exception 'Use a consecutive school year for %', player_name_value;
      end if;
      if (right(season_value, 2)::integer + 100 - left(season_value, 2)::integer) % 100 <> 1 then
        raise exception 'Use a consecutive school year for %', player_name_value;
      end if;

      if exists (
        select 1 from public.raw_stat_rows existing
        where lower(existing.sport) = lower(public_sport)
          and regexp_replace(trim(existing.season), '^(?:[0-9]{2})?([0-9]{2})[^0-9]+(?:[0-9]{2})?([0-9]{2})$', '\1-\2') = season_value
          and (lower(trim(existing.school)) = lower(trim(school_name_value))
            or to_jsonb(existing) ->> 'school_id' = school_id_value)
          and lower(trim(coalesce(existing.stat_row ->> 'Athlete Name', existing.stat_row ->> 'Player Name',
            existing.stat_row ->> 'Athlete', existing.stat_row ->> 'Name'))) = lower(player_name_value)
          and (sport_variant_value is null or coalesce(to_jsonb(existing) ->> 'sport_variant',
              existing.stat_row ->> 'Football Format') is null
            or coalesce(to_jsonb(existing) ->> 'sport_variant', existing.stat_row ->> 'Football Format') = sport_variant_value)
      ) then
        raise exception '% already has a published % row for this school and season. Review the existing record before correcting it.', player_name_value, public_sport;
      end if;

      raw_row := coalesce(player_record -> 'stats', '{}'::jsonb) || jsonb_build_object(
        'Athlete Name', player_name_value, 'Season', season_value, 'School', school_name_value
      );

      if sport_variant_value is not null and sport_variant_value <> '' then
        raw_row := raw_row || jsonb_build_object('Football Format', sport_variant_value);
      end if;

      insert_columns := array['school', 'sport', 'season', 'stat_row'];
      insert_values := array[
        format('%L', school_name_value),
        format('%L', public_sport),
        format('%L', season_value),
        format('%L::jsonb', raw_row::text)
      ];

      if has_raw_school_id then
        insert_columns := array_append(insert_columns, 'school_id');
        insert_values := array_append(insert_values, format('%L', school_id_value));
      end if;

      if has_raw_source_url then
        insert_columns := array_append(insert_columns, 'source_url');
        insert_values := array_append(insert_values, format('%L', source_value));
      end if;

      if has_raw_history_url then
        insert_columns := array_append(insert_columns, 'history_url');
        insert_values := array_append(insert_values, 'null');
      end if;

      if has_raw_sport_variant then
        insert_columns := array_append(insert_columns, 'sport_variant');
        insert_values := array_append(insert_values, format('%L', sport_variant_value));
      end if;

      insert_sql := format(
        'insert into public.raw_stat_rows (%s) values (%s)',
        array_to_string(insert_columns, ', '),
        array_to_string(insert_values, ', ')
      );

      execute insert_sql;

    end if;

    if new_game_id is not null then
      insert into public.player_stats (
        game_id,
        player_name,
        school_id,
        school_name,
        stats,
        points,
        rebounds,
        assists
      )
      values (
        new_game_id,
        coalesce(nullif(player_record ->> 'name', ''), 'Unknown'),
        school_id_value,
        school_name_value,
        coalesce(player_record -> 'stats', '{}'::jsonb),
        case
          when coalesce(player_record -> 'stats' ->> 'PTS', player_record -> 'stats' ->> 'points', '') ~ '^-?[0-9]+$'
            then coalesce(player_record -> 'stats' ->> 'PTS', player_record -> 'stats' ->> 'points')::integer
          else null
        end,
        case
          when coalesce(player_record -> 'stats' ->> 'REB', player_record -> 'stats' ->> 'rebounds', '') ~ '^-?[0-9]+$'
            then coalesce(player_record -> 'stats' ->> 'REB', player_record -> 'stats' ->> 'rebounds')::integer
          else null
        end,
        case
          when coalesce(player_record -> 'stats' ->> 'AST', player_record -> 'stats' ->> 'assists', '') ~ '^-?[0-9]+$'
            then coalesce(player_record -> 'stats' ->> 'AST', player_record -> 'stats' ->> 'assists')::integer
          else null
        end
      );
    end if;
  end loop;

  update public.game_submissions
  set status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = submission_id;
end;
$$;

revoke execute on function public.write_approved_submission(uuid) from public, anon, authenticated;

commit;
