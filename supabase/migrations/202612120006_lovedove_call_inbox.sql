begin;
create policy "Call inbox owner" on realtime.messages for select to authenticated
using (extension = 'broadcast' and (select realtime.topic()) = 'ld-call-inbox:' || (select auth.uid())::text);
create policy "Restrict call inbox reads" on realtime.messages as restrictive for select to anon, authenticated
using ((select realtime.topic()) not like 'ld-call-inbox:%' or
  (extension = 'broadcast' and (select realtime.topic()) = 'ld-call-inbox:' || (select auth.uid())::text));
create policy "Restrict call inbox writes" on realtime.messages as restrictive for insert to anon, authenticated
with check ((select realtime.topic()) not like 'ld-call-inbox:%');

create function public.send_lovedove_call(recipient uuid, call_id uuid, signal text, details jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  sender uuid := auth.uid();
  caller jsonb;
begin
  if sender is null or recipient is null or recipient = sender or call_id is null
     or signal is null or signal not in ('offer','answer','ice','hangup','busy')
     or details is null or jsonb_typeof(details) <> 'object' or octet_length(details::text) > 65536 then
    raise exception 'Invalid call';
  end if;
  if not exists (select 1 from public.friend_requests f where f.status = 'accepted' and
     ((f.sender_id = sender and f.receiver_id = recipient) or (f.sender_id = recipient and f.receiver_id = sender)))
     and not exists (select 1 from public.matches m where m.status in ('accepted','connected') and
     ((m.user1_id = sender and m.user2_id = recipient) or (m.user2_id = sender and m.user1_id = recipient))) then
    raise exception 'Call unavailable' using errcode = '42501';
  end if;
  if signal = 'offer' then
    select jsonb_build_object('id',p.id,'name',coalesce(nullif(p.full_name,''),p.username,'Friend'),
      'username',p.username,'avatar_url',p.avatar_url,'is_online',true) into caller
      from public.profiles p where p.id = sender;
  end if;
  perform realtime.send(details || jsonb_build_object('from',sender,'callId',call_id,'fromPeer',caller),
    signal, 'ld-call-inbox:' || recipient::text, true);
end;
$$;
revoke all on function public.send_lovedove_call(uuid,uuid,text,jsonb) from public, anon;
grant execute on function public.send_lovedove_call(uuid,uuid,text,jsonb) to authenticated;
commit;

