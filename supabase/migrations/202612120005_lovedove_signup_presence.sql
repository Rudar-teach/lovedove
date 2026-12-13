begin;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  chosen text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  fallback_name text := 'dove_' || left(replace(new.id::text, '-', ''), 15);
begin
  if new.email is not null and (new.email ilike '%@example.com' or new.email ilike '%@lovedove-selftest.local') then
    return new;
  end if;

  if chosen !~ '^[a-z0-9_]{3,20}$' then
    chosen := fallback_name;
  end if;

  insert into public.profiles (id, full_name, username, email, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), chosen,
          new.email, new.raw_user_meta_data ->> 'avatar_url')
  on conflict do nothing;

  if not found and not exists (select 1 from public.profiles where id = new.id) then
    insert into public.profiles (id, full_name, username, email, avatar_url)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), fallback_name,
            new.email, new.raw_user_meta_data ->> 'avatar_url')
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

create or replace function public.heartbeat_presence(p_user_id uuid)
returns void language sql set search_path = ''
as $$
  update public.profiles set is_online = true, last_seen = now()
  where id = p_user_id and id = (select auth.uid());
$$;

create or replace function public.mark_presence_offline(p_user_id uuid)
returns void language sql set search_path = ''
as $$
  update public.profiles set is_online = false
  where id = p_user_id and id = (select auth.uid());
$$;

create or replace function public.expire_stale_presence()
returns void language sql security definer set search_path = ''
as $$
  update public.profiles set is_online = false
  where (select auth.uid()) is not null and is_online
    and last_seen < now() - interval '3 minutes';
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.heartbeat_presence(uuid) from public, anon;
revoke execute on function public.mark_presence_offline(uuid) from public, anon;
revoke execute on function public.expire_stale_presence() from public, anon;
grant execute on function public.heartbeat_presence(uuid) to authenticated;
grant execute on function public.mark_presence_offline(uuid) to authenticated;
grant execute on function public.expire_stale_presence() to authenticated;

commit;
