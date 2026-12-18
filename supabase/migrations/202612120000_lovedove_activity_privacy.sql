begin;

-- Detailed browsing history is available through the admin API only.
drop policy if exists "Anyone can view active users" on public.active_users;
drop policy if exists "Anyone can insert login tracking" on public.login_tracking;
drop policy if exists "insert login tracking" on public.login_tracking;
drop policy if exists "Users record their own login" on public.login_tracking;
drop policy if exists "Users read their own activity session" on public.active_users;
create policy "Users record their own login" on public.login_tracking
  for insert to authenticated
  with check (user_id = (select auth.uid()) and email = (select auth.jwt() ->> 'email'));

create policy "Users read their own activity session" on public.active_users
  for select to authenticated using (user_id = (select auth.uid()));

commit;
