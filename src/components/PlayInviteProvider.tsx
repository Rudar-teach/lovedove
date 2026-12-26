'use client';

/**
 * Love Dove — Play Invite Notifications
 *
 * Mounted once in the root layout. Watches for play invites addressed to the
 * signed-in user and raises them two ways:
 *
 *   1. A browser (Web Notification) alert, so the user hears about the invite
 *      even while they are on a different tab.
 *   2. A dismissible in-page banner at the bottom of the screen.
 *
 * Realtime INSERT is the fast path. Pending invites are also fetched on
 * mount, subscription, and tab wake so an invite created while this provider
 * was not subscribed is not lost. UPDATE events clear stale banners. The
 * banner appears immediately with a placeholder name; the sender profile is
 * filled in asynchronously and cannot overwrite a newer invite.
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { inviteGameDestination } from '@/lib/playInviteRoute';
import { respondToPlayInvite, pairId } from '@/lib/social';
import { BellRing, Check, X, Loader2 } from 'lucide-react';

type IncomingInvite = {
  id: string;
  from_user_id: string;
  game_slug: string;
  senderName: string;
  created_at?: string;
};

type InviteContextValue = {
  pending: IncomingInvite | null;
  accept: () => Promise<void>;
  decline: () => Promise<void>;
  notificationsEnabled: boolean;
  enableNotifications: () => Promise<void>;
};

const InviteContext = createContext<InviteContextValue>({
  pending: null,
  accept: async () => {},
  decline: async () => {},
  notificationsEnabled: false,
  enableNotifications: async () => {},
});

export const usePlayInvites = () => useContext(InviteContext);

const GAME_NAMES: Record<string, string> = {
  love_compatibility: 'Love Compatibility',
  truthordare: 'Truth or Dare',
  tictactoe: 'Tic-Tac-Toe',
  couplequiz: 'Couple Quiz',
};

function gameLabel(slug: string): string {
  return GAME_NAMES[slug] || slug.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function PlayInviteProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [pending, setPending] = useState<IncomingInvite | null>(null);
  const [busy, setBusy] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const pendingRef = useRef<IncomingInvite | null>(null);

  const setPendingInvite = useCallback((invite: IncomingInvite | null) => {
    pendingRef.current = invite;
    setPending(invite);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (alive) setUserId(session?.user?.id ?? null);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (alive) setUserId(session?.user?.id ?? null);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    setNotificationsEnabled(Notification.permission === 'granted');
  }, []);

  const enableNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'granted') {
      setNotificationsEnabled(true);
      return;
    }
    const result = await Notification.requestPermission();
    setNotificationsEnabled(result === 'granted');
  }, []);

  const showInvite = useCallback((row: any, notify: boolean) => {
    if (!row?.id || row.status !== 'pending') return;
    const createdAt = typeof row.created_at === 'string' ? row.created_at : new Date().toISOString();
    const current = pendingRef.current;
    // Newest invite wins; a slow fetch/profile lookup for an older invite
    // must not replace a newer banner.
    if (current && current.id !== row.id && current.created_at && createdAt < current.created_at) return;

    const invite: IncomingInvite = {
      id: row.id,
      from_user_id: row.from_user_id,
      game_slug: row.game_slug,
      senderName: current && current.id === row.id ? current.senderName : 'Someone',
      created_at: createdAt,
    };
    setPendingInvite(invite);

    void (async () => {
      let senderName = invite.senderName;
      try {
        const { data } = await supabase
          .from('profiles')
          .select('full_name, username')
          .eq('id', row.from_user_id)
          .maybeSingle();
        if (data) senderName = data.full_name || data.username || senderName;
      } catch {
        // A missing name should not stop the invite from showing.
      }
      const currentInvite = pendingRef.current;
      if (!currentInvite || currentInvite.id !== row.id) return;
      if (senderName !== currentInvite.senderName) {
        setPendingInvite({ ...currentInvite, senderName });
      }
      if (!notify) return;
      try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('Love Dove — Play invite 💕', {
            body: `${senderName} wants to play ${gameLabel(row.game_slug)} with you!`,
            icon: '/favicon.ico',
            tag: `invite-${row.id}`,
          });
        }
      } catch {
        // Some browsers require a service worker; the banner still shows.
      }
    })();
  }, [setPendingInvite]);

  useEffect(() => {
    if (!userId) {
      setPendingInvite(null);
      return;
    }
    let alive = true;
    const fetchPending = async () => {
      try {
        const { data } = await supabase
          .from('play_invites')
          .select('id, from_user_id, game_slug, status, created_at')
          .eq('to_user_id', userId)
          .eq('status', 'pending')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (alive && data) showInvite(data, false);
      } catch {
        // Realtime remains the fast path if this recovery fetch fails.
      }
    };
    const onVisibility = () => {
      if (!document.hidden) void fetchPending();
    };

    const channel = supabase
      .channel(`play-invites-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'play_invites', filter: `to_user_id=eq.${userId}` },
        (payload: any) => showInvite(payload.new, true),
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'play_invites', filter: `to_user_id=eq.${userId}` },
        (payload: any) => {
          const row = payload.new;
          if (!row?.id) return;
          if (row.status === 'pending') showInvite(row, false);
          else if (pendingRef.current?.id === row.id) setPendingInvite(null);
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void fetchPending();
      });

    void fetchPending();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibility);
      void supabase.removeChannel(channel);
    };
  }, [userId, showInvite, setPendingInvite]);

  const accept = useCallback(async () => {
    if (!pending || !userId) return;
    const invite = pending;
    if (pendingRef.current?.id === invite.id) setPendingInvite(null);
    // Enter the room immediately instead of waiting on the acceptance write;
    // the write (with one retry) continues in the background and is what
    // releases the inviter from their waiting state.
    router.push(inviteGameDestination(pairId(invite.from_user_id, userId), invite.game_slug));
    void (async () => {
      const first = await respondToPlayInvite(invite.id, true).catch(() => null);
      if (!first?.ok) await respondToPlayInvite(invite.id, true).catch(() => null);
    })();
  }, [pending, router, userId, setPendingInvite]);

  const decline = useCallback(async () => {
    if (!pending) return;
    const invite = pending;
    setBusy(true);
    try {
      const result = await respondToPlayInvite(invite.id, false);
      if (result.ok && pendingRef.current?.id === invite.id) setPendingInvite(null);
    } finally {
      setBusy(false);
    }
  }, [pending, setPendingInvite]);

  return (
    <InviteContext.Provider value={{ pending, accept, decline, notificationsEnabled, enableNotifications }}>
      {children}
      {pending && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-[100] animate-in slide-in-from-bottom-4 duration-300">
          <div className="bg-white rounded-2xl shadow-2xl border-2 border-rose-200 p-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center shrink-0">
                <BellRing className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900 text-sm">Play invite!</p>
                <p className="text-sm text-gray-600 mt-0.5">
                  <span className="font-semibold text-gray-900">{pending.senderName}</span> wants to play{' '}
                  <span className="font-semibold text-rose-600">{gameLabel(pending.game_slug)}</span> with you.
                </p>
                <div className="flex gap-2 mt-3">
                  <button onClick={accept} disabled={busy} className="flex-1 bg-gradient-to-r from-pink-500 to-rose-500 text-white py-2 rounded-xl text-sm font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5 disabled:opacity-60">
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    Accept
                  </button>
                  <button onClick={decline} disabled={busy} className="px-4 bg-gray-100 text-gray-700 py-2 rounded-xl text-sm font-bold hover:bg-gray-200 transition-colors flex items-center gap-1.5 disabled:opacity-60">
                    <X className="w-4 h-4" />
                    Later
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {userId && !notificationsEnabled && !pending && typeof window !== 'undefined' && typeof Notification !== 'undefined' && Notification.permission === 'default' && (
        <button onClick={enableNotifications} className="fixed bottom-4 right-4 z-[90] bg-white shadow-xl border border-rose-200 rounded-full px-4 py-2.5 text-sm font-semibold text-gray-700 hover:text-rose-600 hover:border-rose-300 transition-colors flex items-center gap-2">
          <BellRing className="w-4 h-4 text-rose-500" />
          Turn on game alerts
        </button>
      )}
    </InviteContext.Provider>
  );
}
