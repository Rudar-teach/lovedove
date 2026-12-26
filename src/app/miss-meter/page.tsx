'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart, Send, Loader2, Users, Sparkles, X, Gift,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  getCoupleState,
  addMissedYouEntry,
  markEntriesRevealed,
  apartLabel,
} from '@/lib/couple';
import type { CoupleState, UnreadEntry } from '@/lib/couple';
import { fetchFriendRelations } from '@/lib/social';
import MessengerPick, { type MessengerPickFriend } from '@/components/MessengerPick';
import GiftAnimation from '@/components/gifts/GiftAnimation';
import {
  DEFAULT_GIFT_ANIMATION,
  MISS_METER_GIFT_ANIMATIONS,
  getGiftAnimation,
  normalizeGiftAnimationStyle,
  type GiftAnimationStyle,
} from '@/lib/giftAnimations';
import toast from 'react-hot-toast';

type Tab = 'meter' | 'wall' | 'live';

const QUICK_PHRASES = [
  'I miss your smile 😊',
  'Can’t stop thinking about you',
  'This day felt too long without you',
  'Counting the hours until I see you',
  'You’re on my mind, always 💕',
  'Wish you were here',
];

const seenGiftStorageKey = (userId: string) =>
  `lovedove:miss-meter:seen-gifts:${userId}`;

function readSeenGiftIds(userId: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(seenGiftStorageKey(userId));
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [],
    );
  } catch {
    return new Set();
  }
}

function rememberSeenGiftId(userId: string, id: string) {
  try {
    const ids = readSeenGiftIds(userId);
    ids.add(id);
    window.localStorage.setItem(
      seenGiftStorageKey(userId),
      JSON.stringify([...ids].slice(-100)),
    );
  } catch {
    // revealed_at in the database remains the durable fallback.
  }
}

export default function MissMeterPage() {
  const [tab, setTab] = useState<Tab>('meter');
  const [state, setState] = useState<CoupleState | null>(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<{ id: string } | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [history, setHistory] = useState<UnreadEntry[]>([]);
  const [wallOpen, setWallOpen] = useState(false);
  const [pickFriends, setPickFriends] = useState<MessengerPickFriend[]>([]);
  const [pickLoaded, setPickLoaded] = useState(false);
  const [animationStyle, setAnimationStyle] = useState<GiftAnimationStyle>(DEFAULT_GIFT_ANIMATION);
  const [giftFriendId, setGiftFriendId] = useState<string | null>(null);
  const selectedGiftFriend = pickFriends.find((f) => f.id === giftFriendId) ?? pickFriends[0] ?? null;
  const explicitGiftFriend = giftFriendId ? pickFriends.find((f) => f.id === giftFriendId) ?? null : null;
  const [showGiftPreview, setShowGiftPreview] = useState(false);
  const [giftQueue, setGiftQueue] = useState<UnreadEntry[]>([]);
  const queuedGiftIdsRef = useRef<Set<string>>(new Set());
  const seenGiftIdsRef = useRef<Set<string>>(new Set());
  const seenLoadedForRef = useRef<string | null>(null);
  const closingGiftIdsRef = useRef<Set<string>>(new Set());

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id ?? null;
    setMe(userId ? { id: userId } : null);
    if (!userId) { setLoading(false); return; }

    if (seenLoadedForRef.current !== userId) {
      seenGiftIdsRef.current = readSeenGiftIds(userId);
      seenLoadedForRef.current = userId;
    }

    const s = await getCoupleState(userId);
    const alreadySeen = s.unread.filter((entry) => seenGiftIdsRef.current.has(entry.id));
    const fresh = s.unread.filter(
      (entry) => !seenGiftIdsRef.current.has(entry.id) && !queuedGiftIdsRef.current.has(entry.id),
    );

    if (fresh.length > 0) {
      fresh.forEach((entry) => queuedGiftIdsRef.current.add(entry.id));
      setGiftQueue((prev) => [...prev, ...fresh]);
    }
    if (alreadySeen.length > 0) {
      void markEntriesRevealed(userId, alreadySeen.map((entry) => entry.id));
    }

    const visibleUnread = s.unread.filter((entry) => !seenGiftIdsRef.current.has(entry.id));
    setState({ ...s, unread: visibleUnread, unreadCount: visibleUnread.length });

    // My own past "missed you" notes (last 10), including their gift style.
    const historyResult = await supabase
      .from('missed_you_entries')
      .select('id, sender_id, partner_id, message, photo_url, animation_style, created_at')
      .eq('sender_id', userId)
      .order('created_at', { ascending: false })
      .limit(10);
    const historyRows = historyResult.error
      ? (await supabase
          .from('missed_you_entries')
          .select('id, sender_id, partner_id, message, photo_url, created_at')
          .eq('sender_id', userId)
          .order('created_at', { ascending: false })
          .limit(10)).data
      : historyResult.data;
    setHistory(
      (historyRows || []).map((row: any) => ({
        ...row,
        animation_style: row.animation_style ?? DEFAULT_GIFT_ANIMATION,
      })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000); // presence + meter stay fresh
    return () => clearInterval(t);
  }, [load]);

  // Realtime makes a new gift appear immediately; the 30-second poll above
  // remains the fallback after reconnects or a sleeping tab.
  useEffect(() => {
    if (!me?.id) return;
    const userId = me.id;
    const channel = supabase
      .channel(`miss-meter-gifts-${userId}-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'missed_you_entries',
          filter: `partner_id=eq.${userId}`,
        },
        (payload: any) => {
          const row = payload.new as Record<string, unknown>;
          if (typeof row.id !== 'string') return;
          const entry: UnreadEntry = {
            id: row.id,
            sender_id: typeof row.sender_id === 'string' ? row.sender_id : undefined,
            partner_id: typeof row.partner_id === 'string' ? row.partner_id : undefined,
            message: typeof row.message === 'string' ? row.message : '',
            photo_url: typeof row.photo_url === 'string' ? row.photo_url : null,
            animation_style: normalizeGiftAnimationStyle(
              typeof row.animation_style === 'string' ? row.animation_style : null,
            ),
            created_at: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
            revealed_at: typeof row.revealed_at === 'string' ? row.revealed_at : null,
          };
          if (seenGiftIdsRef.current.has(entry.id) || queuedGiftIdsRef.current.has(entry.id)) return;
          queuedGiftIdsRef.current.add(entry.id);
          setGiftQueue((prev) => [...prev, entry]);
          setState((prev) => {
            if (!prev) return prev;
            const unread = [entry, ...prev.unread.filter((item) => item.id !== entry.id)];
            return { ...prev, unread, unreadCount: unread.length };
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [me?.id]);

  // One extra query for the "no partner" empty state: if the user HAS
  // accepted friends, offer the Messenger picker instead of the links.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId || cancelled) { setPickLoaded(true); return; }
      try {
        const { friends } = await fetchFriendRelations(userId);
        if (cancelled) return;
        setPickFriends(
          friends
            .map((r) => r.friend)
            .filter((p) => Boolean(p))
            .map((p) => ({
              id: p.id,
              name: p.full_name || p.username || 'Friend',
              username: p.username || '',
              avatar_url: p.avatar_url,
              is_online: p.is_online,
            })),
        );
      } catch {
        /* degrade: keep the original empty-state links */
      } finally {
        if (!cancelled) setPickLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const sendNote = async () => {
    if (!me || !state?.partner || !message.trim()) return;
    const text = message.trim();
    // Optimistic: the note appears in "your past notes" the instant you send.
    const temp = {
      id: `local-${crypto.randomUUID()}`,
      sender_id: me.id,
      partner_id: state.partner.id,
      message: text,
      photo_url: null,
      animation_style: animationStyle,
      created_at: new Date().toISOString(),
    };
    setHistory((prev) => [temp as unknown as UnreadEntry, ...prev].slice(0, 10));
    setMessage('');
    setSending(true);
    const res = await addMissedYouEntry(me.id, state.partner.id, text, animationStyle);
    setSending(false);
    if (res.ok) {
      toast.success(`${getGiftAnimation(animationStyle).label} sent to ${state.partner.full_name || state.partner.username} 💕`);
      // Reconcile in the background; the temp row gets replaced by the real one.
      void load();
    } else {
      setHistory((prev) => prev.filter((e) => e.id !== temp.id));
      setMessage(text); // restore the draft so nothing is lost
      toast.error(res.error || 'Could not send your note');
    }
  };

  // Top-of-page gift send: works for a linked partner OR any accepted
  // friend (missed_you_entries RLS only requires auth.uid() = sender_id,
  // and the recipient's unread query + realtime queue pick it up even
  // without a partner link).
  const sendGift = async () => {
    if (!me || sending) return;
    const recipient = explicitGiftFriend
      ? { id: explicitGiftFriend.id, name: explicitGiftFriend.name }
      : state?.partner
        ? { id: state.partner.id, name: state.partner.full_name || state.partner.username }
        : selectedGiftFriend
          ? { id: selectedGiftFriend.id, name: selectedGiftFriend.name }
          : null;
    if (!recipient) {
      toast.error('Add a friend first, then send them a gift 💕');
      return;
    }
    const text = message.trim() || 'I miss you 💕';
    setSending(true);
    const res = await addMissedYouEntry(me.id, recipient.id, text, animationStyle);
    setSending(false);
    if (res.ok) {
      setMessage('');
      toast.success(`${getGiftAnimation(animationStyle).label} sent to ${recipient.name} 💕`);
      void load();
    } else {
      toast.error(res.error || 'Could not send your gift');
    }
  };

  const closeActiveGift = useCallback(async () => {
    const gift = giftQueue[0];
    if (!gift || !me || closingGiftIdsRef.current.has(gift.id)) return;
    closingGiftIdsRef.current.add(gift.id);
    seenGiftIdsRef.current.add(gift.id);
    rememberSeenGiftId(me.id, gift.id);
    queuedGiftIdsRef.current.delete(gift.id);
    setGiftQueue((prev) => prev.slice(1));
    setState((prev) => {
      if (!prev) return prev;
      const unread = prev.unread.filter((entry) => entry.id !== gift.id);
      return { ...prev, unread, unreadCount: unread.length };
    });
    try {
      await markEntriesRevealed(me.id, [gift.id]);
    } finally {
      closingGiftIdsRef.current.delete(gift.id);
    }
  }, [giftQueue, me]);

  const replayGift = useCallback((entry: UnreadEntry) => {
    if (queuedGiftIdsRef.current.has(entry.id)) return;
    queuedGiftIdsRef.current.add(entry.id);
    setGiftQueue((prev) => [entry, ...prev]);
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-pink-400 border-t-transparent rounded-full" />
      </div>
    );
  }

  const partner = state?.partner;
  const meterPct = state?.meterPct ?? 0;
  const daysApart = state?.daysApart ?? 0;
  const bothOnline = state?.bothOnlineNow ?? false;
  const activeGift = giftQueue[0] ?? null;
  const activeGiftSender = activeGift ? pickFriends.find((f) => f.id === activeGift.sender_id) ?? null : null;
  const activeGiftRecipient = activeGift ? pickFriends.find((f) => f.id === activeGift.partner_id) ?? null : null;

  const fillLabel =
    meterPct >= 100 ? 'Overflowing — I miss you more than words' :
    daysApart === 0 ? 'Full of togetherness' :
    Math.round(meterPct) + '% missed you';

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-rose-50 to-purple-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-pink-600 mb-4">
          ← Home
        </Link>

        {/* Hero */}
        <div className="text-center mb-6">
          <div className="text-6xl mb-3">{bothOnline ? '💞' : '💔'}</div>
          <h1 className="text-3xl sm:text-4xl font-display font-black text-gray-900">
            {partner ? `Miss Meter` : 'Miss Meter'}
          </h1>
          {partner ? (
            <p className="text-gray-500 mt-1">
              {bothOnline
                ? `You and ${partner.full_name || partner.username} are both here right now 💞`
                : `for ${partner.full_name || partner.username} · ${apartLabel(daysApart)}`}
            </p>
          ) : (
            <p className="text-gray-500 mt-1">Connect with your partner to start your miss meter.</p>
          )}
        </div>

        {/* Gift animations — always visible, sendable to partner or friend */}
        <div className="bg-white rounded-3xl shadow-lg border border-pink-100 p-5 mb-6 text-left">
          <p className="mb-1 flex items-center gap-1.5 text-sm font-black text-gray-900">
            <Gift className="h-4 w-4 text-pink-500" /> Send a gift animation 🎁
          </p>
          <p className="mb-3 text-xs text-gray-500">Pick an animation, choose who it is for, and send it — they see it play when they open Miss Meter.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Gift animation">
            {MISS_METER_GIFT_ANIMATIONS.map((animation) => {
              const selected = animationStyle === animation.id;
              return (
                <button key={animation.id} type="button" role="radio" aria-checked={selected} onClick={() => { setAnimationStyle(animation.id); setShowGiftPreview(true); }} className={`rounded-2xl border-2 p-3 text-left transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-pink-200 ${selected ? 'border-pink-500 bg-pink-50 shadow-md' : 'border-pink-100 bg-white hover:border-pink-300'}`}>
                  <span className="block text-2xl">{animation.id === 'digital-rose' ? '🌹' : animation.id === 'heart-constellation' ? '✨' : '🌸'}</span>
                  <span className="mt-1 block text-sm font-black text-gray-800">{animation.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">{animation.description}</span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => setShowGiftPreview((value) => !value)} className="mt-3 text-sm font-bold text-pink-600 hover:underline">
            {showGiftPreview ? 'Hide preview' : 'Preview animation'}
          </button>
          <AnimatePresence>
            {showGiftPreview && (
              <motion.div key={animationStyle} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <div className="pt-4">
                  <GiftAnimation style={animationStyle} message={message.trim() || 'I miss you 💕'} recipientName={explicitGiftFriend?.name || partner?.full_name || partner?.username || selectedGiftFriend?.name} senderName="You" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <p className="mt-4 mb-2 text-xs font-bold uppercase tracking-widest text-gray-400">Who is it for?</p>
          {!me ? (
            <Link href="/auth/login" className="text-sm font-bold text-pink-600 hover:underline">Sign in to send a gift</Link>
          ) : !pickLoaded && !partner ? (
            <p className="text-xs text-gray-400 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading your friends…</p>
          ) : pickFriends.length === 0 && !partner ? (
            <Link href="/add-friends" className="inline-flex px-4 py-2 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-bold rounded-xl shadow-md">Add a friend first</Link>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {partner && (
                <button type="button" onClick={() => setGiftFriendId(null)} className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${!explicitGiftFriend ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-gray-600 border-pink-200 hover:bg-pink-50'}`}>
                  💕 {partner.full_name || partner.username}
                </button>
              )}
              {pickFriends.slice(0, 10).map((f) => (
                <button key={f.id} type="button" onClick={() => setGiftFriendId(f.id)} className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${(explicitGiftFriend?.id ?? (!partner ? selectedGiftFriend?.id : null)) === f.id ? 'bg-pink-500 text-white border-pink-500' : 'bg-white text-gray-600 border-pink-200 hover:bg-pink-50'}`}>
                  {f.is_online ? '🟢 ' : ''}{f.name}
                </button>
              ))}
            </div>
          )}
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={2} placeholder="Add a message with your gift… (optional)" className="mt-3 w-full bg-pink-50/50 border border-pink-100 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 resize-none" />
          <button type="button" onClick={() => void sendGift()} disabled={sending || !me || (!partner && !selectedGiftFriend)} className="mt-3 inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold rounded-xl shadow-md disabled:opacity-40 transition-all">
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send {getGiftAnimation(animationStyle).label} to {explicitGiftFriend?.name || partner?.full_name || partner?.username || selectedGiftFriend?.name || 'a friend'}
          </button>
        </div>

        {partner ? (
          <>
            {/* Tabs */}
            <div className="grid grid-cols-3 gap-2 mb-6">
              {([
                ['meter', 'Miss Meter', Sparkles],
                ['wall', `Love Wall${state?.unreadCount ? ` (${state.unreadCount})` : ''}`, Heart],
                ['live', 'Live Presence', Users],
              ] as [Tab, string, typeof Sparkles][]).map(([id, label, Icon]) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    tab === id
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-lg'
                      : 'bg-white text-gray-600 hover:bg-pink-50 border border-pink-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {/* ── Tab 1: The Meter ── */}
            {tab === 'meter' && (
              <div className="bg-white rounded-3xl shadow-lg border border-pink-100 p-6 sm:p-8 text-center">
                <div className="relative w-44 h-44 mx-auto mb-6">
                  <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                    <circle cx="50" cy="50" r="44" fill="none" stroke="#fce7f3" strokeWidth="10" />
                    <circle
                      cx="50" cy="50" r="44" fill="none"
                      stroke="url(#meterGrad)" strokeWidth="10" strokeLinecap="round"
                      strokeDasharray={`${(meterPct / 100) * 276.46} 276.46`}
                      className="transition-all duration-1000"
                    />
                    <defs>
                      <linearGradient id="meterGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#ec4899" />
                        <stop offset="100%" stopColor="#f43f5e" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-black text-gray-900">{Math.round(meterPct)}%</span>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">missed you</span>
                  </div>
                </div>
                <p className="font-bold text-gray-800 mb-1">{fillLabel}</p>
                <p className="text-xs text-gray-400 mb-6">
                  {meterPct >= 100
                    ? 'The meter is full — reunite and it will start filling with joy instead.'
                    : daysApart === 0
                      ? 'You were together today. The meter resets while you’re apart.'
                      : `Fills up the longer you’re apart (caps at 7 days). It resets to 0 the moment you’re back together.`}
                </p>

                {bothOnline ? (
                  <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-2xl p-4 mb-4">
                    <p className="font-bold text-emerald-700 mb-1">🎉 You are both online right now</p>
                    <p className="text-xs text-emerald-600 mb-3">Reunite — play a game together and reset this meter to togetherness.</p>
                    <Link
                      href={`/games/bollywood?friend=1`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-bold rounded-xl shadow-md"
                    >
                      <Users className="w-4 h-4" /> Reunite &amp; play
                    </Link>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 mb-4">
                    When {partner.full_name || partner.username} comes back online, they’ll see this same meter:
                    <span className="font-semibold text-gray-600"> “{apartLabel(daysApart)} — missed you {meterPct}%.”</span>
                  </p>
                )}

                <p className="text-xs text-gray-400 mb-3">Send them the meter so they see how much you miss them:</p>
                <button
                  onClick={() => {
                    const url = `${window.location.origin}/miss-meter`;
                    navigator.clipboard?.writeText(url).catch(() => {});
                    toast.success('Link copied! Send it to ' + (partner.full_name || partner.username) + ' so they can see how much you missed them. 💕');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold rounded-xl shadow-md hover:shadow-lg transition-all"
                >
                  <Send className="w-4 h-4" /> Copy “I missed you” link
                </button>
              </div>
            )}

            {/* ── Tab 2: Love Wall ── */}
            {tab === 'wall' && (
              <div className="space-y-4">
                {state && state.unread.length > 0 && (
                  <div className="bg-gradient-to-r from-pink-50 to-rose-50 border border-pink-200 rounded-2xl p-4">
                    <p className="font-bold text-pink-700 mb-2 text-sm">
                      💕 {partner.full_name || partner.username} missed you — {state.unread.length} note{state.unread.length > 1 ? 's' : ''}
                    </p>
                    <div className="space-y-2">
                      {state.unread.map((e) => (
                        <div key={e.id} className="bg-white rounded-xl p-3 shadow-sm">
                          {e.photo_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={e.photo_url} alt="shared memory" loading="lazy" decoding="async" width={800} height={600} className="max-h-40 max-w-full w-full rounded-lg object-cover mb-2" />
                          )}
                          <p className="text-sm text-gray-700">{e.message}</p>
                          <div className="mt-2 flex items-center justify-between gap-3">
                            <span className="text-[10px] text-gray-400">
                              {new Date(e.created_at).toLocaleString()} · {getGiftAnimation(e.animation_style).label}
                            </span>
                            <button type="button" onClick={() => replayGift(e)} className="rounded-full bg-pink-50 px-3 py-1.5 text-[11px] font-bold text-pink-600 hover:bg-pink-100">
                              Open gift
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-3xl shadow-lg border border-pink-100 p-5">
                  <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-3">Leave a note on your Love Wall</p>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={3}
                    placeholder={`Tell ${partner.full_name || partner.username} how much you miss them...`}
                    className="w-full bg-pink-50/50 border border-pink-100 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 resize-none"
                  />
                  <div className="flex flex-wrap gap-1.5 my-3">
                    {QUICK_PHRASES.map((p) => (
                      <button key={p} onClick={() => setMessage(p)}
                        className="px-2.5 py-1 bg-white border border-pink-200 rounded-full text-[11px] text-gray-600 hover:bg-pink-50 transition-all">
                        {p}
                      </button>
                    ))}
                  </div>

                  {/* Gift animation picker */}
                  <div className="mb-4 text-left">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gray-400">
                      <Gift className="h-3.5 w-3.5 text-pink-500" /> Choose their gift animation
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Gift animation">
                      {MISS_METER_GIFT_ANIMATIONS.map((animation) => {
                        const selected = animationStyle === animation.id;
                        return (
                          <button
                            key={animation.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => { setAnimationStyle(animation.id); setShowGiftPreview(true); }}
                            className={`rounded-2xl border-2 p-3 text-left transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-pink-200 ${selected ? 'border-pink-500 bg-pink-50 shadow-md' : 'border-pink-100 bg-white hover:border-pink-300'}`}
                          >
                            <span className="block text-2xl">{animation.id === 'digital-rose' ? '🌹' : animation.id === 'heart-constellation' ? '✨' : '🌸'}</span>
                            <span className="mt-1 block text-sm font-black text-gray-800">{animation.label}</span>
                            <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">{animation.description}</span>
                          </button>
                        );
                      })}
                    </div>
                    <button type="button" onClick={() => setShowGiftPreview((value) => !value)} className="mt-3 text-sm font-bold text-pink-600 hover:underline">
                      {showGiftPreview ? 'Hide preview' : 'Preview animation'}
                    </button>
                    <AnimatePresence>
                      {showGiftPreview && (
                        <motion.div
                          key={animationStyle}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-4">
                            <GiftAnimation
                              style={animationStyle}
                              message={message.trim() || 'I miss you.'}
                              recipientName={partner.full_name || partner.username}
                              senderName="You"
                            />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <button
                    onClick={sendNote}
                    disabled={sending || !message.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold rounded-xl shadow-md disabled:opacity-40 transition-all"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Send to {partner.full_name || partner.username}
                  </button>
                  <p className="text-[11px] text-gray-400 mt-2">
                    Notes are private to the two of you. Your partner sees the animation you picked when they open Miss Meter.
                  </p>
                </div>

                {history.length > 0 && (
                  <div className="bg-white/60 rounded-2xl border border-pink-100 p-4">
                    <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">Your past notes</p>
                    <div className="space-y-1.5">
                      {history.map((e) => (
                        <div key={e.id} className="flex items-center justify-between gap-3 text-xs text-gray-500">
                          <span className="min-w-0">
                            <span className="block truncate">{e.message}</span>
                            <span className="text-[10px] font-bold text-pink-500">{getGiftAnimation(e.animation_style).label}</span>
                          </span>
                          <span className="flex flex-shrink-0 items-center gap-2">
                            <span className="text-gray-300">{new Date(e.created_at).toLocaleDateString()}</span>
                            <button type="button" onClick={() => replayGift(e)} className="rounded-full bg-pink-50 px-2.5 py-1 font-bold text-pink-600 hover:bg-pink-100">
                              Replay
                            </button>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Tab 3: Live Presence ── */}
            {tab === 'live' && (
              <div className="bg-white rounded-3xl shadow-lg border border-pink-100 p-6 text-center">
                {bothOnline ? (
                  <motion.div
                    animate={{ scale: [1, 1.06, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                    className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-pink-400 to-rose-500 flex items-center justify-center text-5xl shadow-2xl shadow-pink-300/50 mb-4"
                  >
                    💞
                  </motion.div>
                ) : (
                  <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center text-4xl mb-4">
                    💭
                  </div>
                )}
                {bothOnline ? (
                  <>
                    <p className="text-xl font-black text-gray-900 mb-1">You&rsquo;re both here right now</p>
                    <p className="text-sm text-gray-500 mb-5">This is your moment — make it count.</p>
                    <Link
                      href="/games?friend=1"
                      className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold rounded-2xl shadow-lg hover:shadow-xl transition-all"
                    >
                      <Users className="w-4 h-4" /> Play together now
                    </Link>
                  </>
                ) : (
                  <>
                    <p className="text-xl font-black text-gray-900 mb-1">
                      {partner.full_name || partner.username} is offline
                    </p>
                    <p className="text-sm text-gray-500 mb-1">
                      {apartLabel(daysApart)} and counting…
                    </p>
                    <p className="text-xs text-gray-400 mb-5">
                      When they open the app, they&rsquo;ll see your meter and any Love Wall notes you leave.
                    </p>
                    <button onClick={() => setTab('wall')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-100 text-gray-700 font-bold text-sm rounded-xl hover:bg-pink-50 transition-all">
                      <Heart className="w-4 h-4 text-pink-500" /> Leave a missed-you note
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="bg-white rounded-3xl shadow-lg border border-pink-100 p-8 text-center">
            <div className="text-5xl mb-4">💌</div>
            <h2 className="text-xl font-black text-gray-900 mb-2">No partner linked yet</h2>
            <p className="text-sm text-gray-500 mb-6">
              Connect with your partner first — then the miss meter, love wall and live
              togetherness moments unlock automatically.
            </p>
            {pickLoaded && pickFriends.length > 0 ? (
              /* Already have friends → Messenger-style "who do you want to message?" */
              <div className="text-left">
                <MessengerPick friends={pickFriends} />
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link href="/find-partner" className="px-5 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold rounded-xl shadow-md">
                  Find my partner
                </Link>
                <Link href="/add-friends" className="px-5 py-3 bg-white border border-pink-200 text-pink-600 text-sm font-bold rounded-xl hover:bg-pink-50 transition-all">
                  Add a friend
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>
        {activeGift && (
          <motion.div
            key="miss-meter-gift"
            className="fixed inset-0 z-50 overflow-y-auto bg-black/70 px-4 py-6 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-label={getGiftAnimation(activeGift.animation_style).label}
          >
            <motion.div
              className="relative mx-auto w-full max-w-md"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
            >
              <div className="mb-3 flex items-center justify-between gap-3 text-white">
                <p className="font-black">
                  {activeGift.sender_id === me?.id
                    ? 'Your gift preview'
                    : activeGiftSender
                      ? `A gift from ${activeGiftSender.name}`
                      : partner
                        ? `A gift from ${partner.full_name || partner.username}`
                        : 'A gift for you'}
                </p>
                <button type="button" onClick={() => void closeActiveGift()} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 focus:outline-none focus-visible:ring-4 focus-visible:ring-pink-300" aria-label="Close gift">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <GiftAnimation
                key={activeGift.id}
                style={activeGift.animation_style}
                message={activeGift.message}
                recipientName={activeGift.sender_id === me?.id ? activeGiftRecipient?.name || partner?.full_name || partner?.username : undefined}
                senderName={activeGift.sender_id === me?.id ? 'You' : activeGiftSender?.name || partner?.full_name || partner?.username}
              />
              <button type="button" onClick={() => void closeActiveGift()} className="mt-4 w-full rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-5 py-3 font-black text-white shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-pink-300">
                {giftQueue.length > 1 ? `Next gift (${giftQueue.length - 1} more)` : 'Close gift'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
