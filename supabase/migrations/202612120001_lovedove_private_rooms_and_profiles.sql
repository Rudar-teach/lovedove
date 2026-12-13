begin;
set local lock_timeout = '5s';

-- Bring existing installations onto the fields used by the current app.
alter table public.profiles
  add column if not exists cover_image_url text,
  add column if not exists date_of_birth date,
  add column if not exists anniversary_date date,
  add column if not exists interests text[] default '{}',
  add column if not exists traits text[] default '{}',
  add column if not exists location text,
  add column if not exists relationship_type text,
  add column if not exists search_visible boolean default false,
  add column if not exists partner_id uuid;

alter table public.partner_preferences
  add column if not exists gender_preference text,
  add column if not exists relationship_goals text,
  add column if not exists traits_looking_for text[] default '{}';

-- Saving the matchmaking form opts in to candidate discovery.
alter table public.profiles alter column search_visible set default false;

-- Reuse the existing auth signup trigger for profile creation.
create or replace function public.get_my_lovedove_profile()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select pg_catalog.jsonb_object_agg(field.key, field.value)
      from public.profiles p
      cross join lateral pg_catalog.jsonb_each(pg_catalog.to_jsonb(p)) field
     where p.id = (select auth.uid())
       and field.key in ('id', 'username', 'full_name', 'avatar_url', 'cover_image_url',
                         'bio', 'birthdate', 'date_of_birth', 'anniversary_date',
                         'partner_id', 'theme_color', 'created_at', 'updated_at',
                         'gender', 'interests', 'location', 'relationship_type', 'traits')
  ), 'null'::jsonb);
$$;

create or replace function public.get_lovedove_match_candidates()
returns setof jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'username', p.username,
    'avatar_url', p.avatar_url, 'bio', p.bio, 'gender', p.gender,
    'interests', p.interests, 'traits', row_data.value -> 'traits',
    'location', row_data.value -> 'location'
  )
  from public.profiles p
  cross join lateral (select pg_catalog.to_jsonb(p) as value) row_data
  where (select auth.uid()) is not null
    and p.id <> (select auth.uid())
    and row_data.value -> 'search_visible' = 'true'::jsonb
    and exists (select 1 from public.partner_preferences prefs where prefs.user_id = p.id)
  order by p.id
  limit 200;
$$;

revoke execute on function public.get_my_lovedove_profile() from public, anon;
revoke execute on function public.get_lovedove_match_candidates() from public, anon;
grant execute on function public.get_my_lovedove_profile() to authenticated;
grant execute on function public.get_lovedove_match_candidates() to authenticated;

-- Restrict the private multiplayer topics even if the project already
-- has a broader permissive Broadcast policy.
create or replace function public.can_join_lovedove_game_topic(topic text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    topic ~ '^ld-private:(game|game-sync|spicy-duo):[[:xdigit:]-]{36}:[[:xdigit:]-]{36}$'
    and split_part(topic, ':', 3) < split_part(topic, ':', 4)
    and (select auth.uid())::text in (split_part(topic, ':', 3), split_part(topic, ':', 4)),
    false
  );
$$;

create policy "Love Dove private game receive"
  on realtime.messages for select to authenticated
  using (extension = 'broadcast' and public.can_join_lovedove_game_topic((select realtime.topic())));

create policy "Love Dove private game send"
  on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and public.can_join_lovedove_game_topic((select realtime.topic())));

create policy "Love Dove private game membership read"
  on realtime.messages as restrictive for select to anon, authenticated
  using (
    coalesce((select realtime.topic()), '') not like 'ld-private:%'
    or (extension = 'broadcast' and public.can_join_lovedove_game_topic((select realtime.topic())))
  );

create policy "Love Dove private game membership write"
  on realtime.messages as restrictive for insert to anon, authenticated
  with check (
    coalesce((select realtime.topic()), '') not like 'ld-private:%'
    or (extension = 'broadcast' and public.can_join_lovedove_game_topic((select realtime.topic())))
  );

commit;
