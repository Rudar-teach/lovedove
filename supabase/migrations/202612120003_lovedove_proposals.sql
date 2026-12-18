begin;

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  message text not null check (char_length(btrim(message)) between 1 and 8000),
  category text not null default 'other',
  response text check (response in ('yes', 'no', 'maybe')),
  responded_at timestamptz,
  email_sent boolean not null default false,
  created_at timestamptz not null default now(),
  constraint proposals_distinct_people check (sender_id <> receiver_id)
);

create index if not exists idx_proposals_sender on public.proposals(sender_id, created_at desc);
create index if not exists idx_proposals_receiver on public.proposals(receiver_id, created_at desc);

alter table public.proposals enable row level security;
revoke all on public.proposals from public, anon, authenticated;
grant select on public.proposals to authenticated;
grant insert (sender_id, receiver_id, title, message, category, response, email_sent)
  on public.proposals to authenticated;
grant update (response, responded_at) on public.proposals to authenticated;

create policy "Love Dove proposal participants read"
  on public.proposals for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));

create policy "Love Dove proposal sender creates"
  on public.proposals for insert to authenticated
  with check (
    sender_id = (select auth.uid()) and response is null and responded_at is null and not email_sent
  );

create policy "Love Dove proposal recipient responds once"
  on public.proposals for update to authenticated
  using (receiver_id = (select auth.uid()) and response is null)
  with check (receiver_id = (select auth.uid()) and response in ('yes', 'no', 'maybe') and responded_at is not null);

alter table public.notifications add column if not exists link text;

create or replace function public.notify_lovedove_proposal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  notice_type text;
  notice_title text;
  target_link text;
begin
  if tg_op = 'INSERT' then
    target_id := new.receiver_id;
    notice_type := 'proposal_received';
    notice_title := 'You received a proposal';
    target_link := '/proposals/' || new.id || '/respond';
  elsif old.response is null and new.response is not null then
    target_id := new.sender_id;
    notice_type := case when new.response = 'yes' then 'proposal_accepted' else 'proposal_declined' end;
    notice_title := 'You have a proposal reply';
    target_link := '/proposals';
  else
    return new;
  end if;

  insert into public.notifications (user_id, type, title, message, link, read)
  values (target_id, notice_type, notice_title, new.title, target_link, false);
  return new;
end;
$$;

revoke execute on function public.notify_lovedove_proposal() from public, anon, authenticated;
create trigger lovedove_proposal_notification
  after insert or update of response on public.proposals
  for each row execute function public.notify_lovedove_proposal();

commit;
