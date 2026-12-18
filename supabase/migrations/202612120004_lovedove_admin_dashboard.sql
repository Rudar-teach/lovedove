begin;

create or replace function public.get_lovedove_admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  week_start timestamptz := pg_catalog.date_trunc('week', now());
  month_start timestamptz := pg_catalog.date_trunc('month', now());
  since_yesterday timestamptz := now() - interval '24 hours';
  peak_hour integer;
  peak_logins bigint;
begin
  if not exists (
    select 1 from auth.users
    where id = (select auth.uid()) and deleted_at is null
      and raw_app_meta_data -> 'lovedove_admin' = 'true'::jsonb
  ) then
    raise insufficient_privilege using message = 'Administrator required';
  end if;

  select extract(hour from logged_in_at at time zone 'UTC')::integer, count(*)
    into peak_hour, peak_logins
    from public.login_tracking
    where logged_in_at >= now() - interval '7 days'
    group by 1 order by 2 desc, 1 limit 1;

  return jsonb_build_object(
    'overview', jsonb_build_object(
      'totalUsers', (select count(*) from public.profiles),
      'newUsersThisWeek', (select count(*) from public.profiles where created_at >= week_start),
      'newUsersThisMonth', (select count(*) from public.profiles where created_at >= month_start),
      'activeNow', (select count(*) from public.profiles where is_online and last_seen >= now() - interval '1 minute'),
      'activeLast24h', (select count(*) from public.profiles where last_seen >= since_yesterday),
      'activeLast7d', (select count(*) from public.profiles where last_seen >= now() - interval '7 days'),
      'activeLast30d', (select count(*) from public.profiles where last_seen >= now() - interval '30 days'),
      'gamesThisWeek', (select count(*) from public.game_sessions where started_at >= week_start),
      'matchesThisWeek', (select count(*) from public.matches where created_at >= week_start),
      'messagesLast24h', (select count(*) from public.messages where created_at >= since_yesterday),
      'peakHour', coalesce(peak_hour, 0), 'peakUserCount', coalesce(peak_logins, 0)
    ),
    'signupChart', (select jsonb_agg(jsonb_build_object('date', to_char(day, 'MM-DD'), 'count', coalesce(count, 0)) order by day)
      from generate_series(current_date - 29, current_date, interval '1 day') as days(day)
      left join (select created_at::date as day, count(*) from public.profiles
                 where created_at >= current_date - 29 group by 1) daily using (day)),
    'topGames', coalesce((select jsonb_agg(jsonb_build_object(
      'slug', game_type, 'name', translate(game_type, '_-', '  '), 'emoji', '🎮',
      'play_count', play_count, 'category', 'Games') order by play_count desc)
      from (select game_type, sum(games_played) as play_count from public.game_stats
            group by game_type order by play_count desc, game_type limit 10) totals), '[]'::jsonb),
    'recentUsers', coalesce((select jsonb_agg(to_jsonb(recent) order by created_at desc)
      from (select id, username, full_name, email, avatar_url, created_at from public.profiles
            order by created_at desc, id desc limit 20) recent), '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_lovedove_admin_users(page_limit int, page_offset int, search_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  needle text := lower(left(coalesce(search_query, ''), 80));
begin
  if not exists (
    select 1 from auth.users
    where id = (select auth.uid()) and deleted_at is null
      and raw_app_meta_data -> 'lovedove_admin' = 'true'::jsonb
  ) then
    raise insufficient_privilege using message = 'Administrator required';
  end if;

  return (
    with matches as materialized (
      select id, username, full_name, email, avatar_url, created_at from public.profiles
      where needle = '' or strpos(lower(concat_ws(' ', full_name, username, email)), needle) > 0
    ), page as (
      select * from matches order by created_at desc, id desc
      limit greatest(1, least(page_limit, 100)) offset greatest(0, least(page_offset, 100000))
    )
    select jsonb_build_object(
      'users', coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc, id desc) from page), '[]'::jsonb),
      'total', (select count(*) from matches)
    )
  );
end;
$$;

revoke execute on function public.get_lovedove_admin_stats() from public, anon;
revoke execute on function public.get_lovedove_admin_users(int, int, text) from public, anon;
grant execute on function public.get_lovedove_admin_stats() to authenticated;
grant execute on function public.get_lovedove_admin_users(int, int, text) to authenticated;

commit;
