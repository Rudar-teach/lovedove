'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { resolvePartner, type PartnerInfo } from '@/lib/couple';

/**
 * Resolves "your partner" once (cached per user in module memory) and then
 * polls their live `is_online` presence every 15s so the navbar pill can
 * show "X is online now" without hammering the DB.
 *
 * Returns { partner, isOnline, lastSeen }. All null/false until resolved.
 */

type PresenceRow = {
  id?: string;
  is_online?: boolean | null;
  last_seen?: string | null;
};

type PresenceListener = (row: PresenceRow) => void;

/**
 * One realtime channel per userId, shared by every component that mounts
 * this hook (navbar PartnerPill + dashboard PartnerActivityFeed).
 *
 * Two things matter here:
 * 1. The single `postgres_changes` callback is registered BEFORE
 *    `subscribe()` and dispatches to a listener set. Adding a callback to
 *    an already-subscribed channel throws "cannot add `postgres_changes`
 *    callbacks ... after `subscribe()`", which crashed /dashboard when
 *    both components mounted.
 * 2. The topic carries a unique suffix. `supabase.channel(name)` returns
 *    the existing channel for a name already in use, so reusing the plain
 *    `partner-presence-${userId}` name after a previous mount (or while
 *    `removeChannel` is still in flight) hands back a subscribed channel
 *    and hits the same throw. The map above still guarantees only one
 *    live channel per user.
 */
const presenceChannels = new Map<
  string,
  { channel: ReturnType<typeof supabase.channel>; listeners: Set<PresenceListener> }
>();

function subscribeToPartnerPresence(userId: string, listener: PresenceListener) {
  let entry = presenceChannels.get(userId);
  if (!entry) {
    const listeners = new Set<PresenceListener>();
    const channel = supabase
      .channel(`partner-presence-${userId}-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const row = payload.new as PresenceRow;
          listeners.forEach((l) => l(row));
        }
      );
    entry = { channel, listeners };
    presenceChannels.set(userId, entry);
    void channel.subscribe();
  }
  entry.listeners.add(listener);

  return () => {
    entry.listeners.delete(listener);
    if (entry.listeners.size === 0) {
      if (presenceChannels.get(userId) === entry) {
        presenceChannels.delete(userId);
      }
      void supabase.removeChannel(entry.channel);
    }
  };
}

export function usePartnerPresence(userId: string | null | undefined) {
  const [partner, setPartner] = useState<PartnerInfo | null>(null);
  const [isOnline, setIsOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  const partnerRef = useRef<PartnerInfo | null>(null);

  useEffect(() => {
    partnerRef.current = partner;
  }, [partner]);

  useEffect(() => {
    if (!userId) return;
    let mounted = true;

    // resolvePartner carries its own 60s TTL cache, so bootstrapping and the
    // periodic re-resolve below collapse to one lookup per minute total.
    const bootstrap = async () => {
      const p = await resolvePartner(userId);
      if (!mounted) return;
      setPartner(p);
      if (p) {
        const { data } = await supabase
          .from('profiles')
          .select('is_online, last_seen')
          .eq('id', p.id)
          .maybeSingle();
        if (mounted && data) {
          setIsOnline(Boolean(data.is_online));
          setLastSeen((data.last_seen as string) || null);
        }
      }
    };

    const poll = async () => {
      const p = await resolvePartner(userId);
      if (!p) return;
      const { data } = await supabase
        .from('profiles')
        .select('is_online, last_seen')
        .eq('id', p.id)
        .maybeSingle();
      if (mounted && data) {
        setIsOnline(Boolean(data.is_online));
        setLastSeen((data.last_seen as string) || null);
      }
    };

    void bootstrap();
    const iv = setInterval(() => { void poll(); }, 15_000);

    // Refresh instantly when a presence change lands via realtime.
    const unsubscribe = subscribeToPartnerPresence(userId, (row) => {
      if (!mounted) return;
      const p = partnerRef.current;
      if (p && row.id === p.id) {
        setIsOnline(Boolean(row.is_online));
        setLastSeen(row.last_seen || null);
      }
    });

    return () => {
      mounted = false;
      clearInterval(iv);
      unsubscribe();
    };
  }, [userId]);

  return { partner, isOnline, lastSeen };
}
