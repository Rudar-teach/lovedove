begin;

-- RLS chooses rows. Column grants ensure another account can only read
-- display fields, including through joins and the direct Data API.
alter table public.profiles enable row level security;
revoke select, insert, update on public.profiles from public, anon, authenticated;

do $$
declare
  all_columns text;
  display_columns text;
  editable_columns text;
begin
  select string_agg(quote_ident(attname), ', '),
         string_agg(quote_ident(attname), ', ') filter (
           where attname in ('id', 'username', 'full_name', 'avatar_url', 'bio',
                             'is_online', 'last_seen', 'created_at')
         ),
         string_agg(quote_ident(attname), ', ') filter (
           where attname in ('username', 'full_name', 'avatar_url', 'cover_image_url', 'bio',
                             'birthdate', 'date_of_birth', 'anniversary_date', 'theme_color',
                             'gender', 'city', 'country', 'location', 'hobbies', 'interests',
                             'looking_for', 'relationship_type', 'traits', 'search_visible',
                             'is_online', 'last_seen', 'updated_at')
         )
    into all_columns, display_columns, editable_columns
    from pg_catalog.pg_attribute
   where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped;

  execute format('revoke select (%1$s), insert (%1$s), update (%1$s) on public.profiles from public, anon, authenticated', all_columns);
  execute format('grant select (%s) on public.profiles to anon, authenticated', display_columns);
  execute format('grant update (%s) on public.profiles to authenticated', editable_columns);
end $$;

commit;
