'use client';

/**
 * Love Dove — Messenger-style "who do you want to message?" picker.
 *
 * Step 1: "Who do you want to write to?" — your accepted friends, online
 * first. Step 2: "What do you want to say to @name?" — textarea + quick
 * replies + Send (optimistic "Sent ✓"). The message lands in the friend's
 * Messenger thread at /chat/friend/<id> via the friend_messages table
 * (a DB trigger notifies them in-app).
 *
 * Reusable: callers pass the already-loaded friend list so no extra
 * Supabase queries fire. With zero friends the original empty-state
 * links (Find my partner / Add a friend) are shown unchanged.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  MessageCircle, Heart, Users, Send, Loader2, ChevronLeft, Check, Wifi, WifiOff,
} from 'lucide-react';
import { useAuthStore } from '@/stores/useAuthStore';
import { sendFriendMessage } from '@/lib/friendMessages';

export interface MessengerPickFriend {
  id: string;
  name: string;
  username?: string;
  avatar_url?: string | null;
  is_online?: boolean;
}

const QUICK_REPLIES = [
  '❤️',
  'I miss you',
  "Let's play",
  'How are you?',
];

interface MessengerPickProps {
  /** Accepted friends to choose from — online ones sort to the top. */
  friends: MessengerPickFriend[];
  /** Compact = tighter spacing, fewer rows (used inside the home card). */
  compact?: boolean;
  /** Show the original "Find my partner / Add a friend" links when empty. */
  emptyLinks?: boolean;
}

export default function MessengerPick({ friends, compact = false, emptyLinks = true }: MessengerPickProps) {
  const user = useAuthStore((s) => s.user);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Online first, keep partner/name stable within each bucket.
  const sorted = useMemo(
    () => [...friends].sort((a, b) => Number(b.is_online ?? false) - Number(a.is_online ?? false)),
    [friends]
  );
  const limit = compact ? 5 : 10;
  const picked = sorted.find((f) => f.id === pickedId) ?? null;

  const send = async () => {
    if (!user || !picked || !body.trim() || sending) return;
    setSending(true);
    setError(null);
    const res = await sendFriendMessage(user.id, picked.id, body);
    setSending(false);
    if (res.ok) {
      // Optimistic: show "Sent ✓" instantly; the thread has the real row.
      setSent(picked.id);
      setBody('');
    } else {
      setError(res.error || 'Could not send the message');
    }
  };

  const reset = () => {
    setPickedId(null);
    setBody('');
    setSent(null);
    setError(null);
  };

  if (sorted.length === 0) {
    if (!emptyLinks) return null;
    return (
      <div className="flex gap-2 justify-center">
        <Link
          href="/add-friends"
          className="px-4 py-2 bg-gradient-to-r from-pink-500 to-purple-500 text-white text-xs font-bold rounded-xl shadow hover:scale-105 transition-transform"
        >
          Add a friend
        </Link>
        <Link
          href="/find-partner"
          className="px-4 py-2 bg-pink-50 text-pink-600 text-xs font-bold rounded-xl border border-pink-100 hover:bg-pink-100 transition-colors"
        >
          <Heart className="w-3 h-3 inline mr-1" fill="currentColor" /> Find partner
        </Link>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border border-pink-100 bg-white shadow-lg ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <h4 className="text-sm font-bold text-gray-900 flex items-center gap-2 mb-3">
        <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center shadow">
          <MessageCircle className="w-4 h-4 text-white" />
        </span>
        Send a message 💬
      </h4>

      {sent ? (
        /* ── Done: optimistic "Sent ✓" + jump into the thread ───────── */
        <div className="text-center py-2">
          <div className="w-12 h-12 mx-auto rounded-full bg-green-50 border border-green-200 flex items-center justify-center mb-2">
            <Check className="w-6 h-6 text-green-500" />
          </div>
          <p className="text-sm font-bold text-gray-800">Sent ✓</p>
          <p className="text-xs text-gray-400 mb-3">
            Your friend will see it the moment they open the site.
          </p>
          <div className="flex gap-2 justify-center">
            <Link
              href={`/chat/friend/${sent}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-pink-500 to-purple-500 text-white text-xs font-bold rounded-xl shadow hover:scale-105 transition-transform"
            >
              <MessageCircle className="w-3.5 h-3.5" /> Open Messenger
            </Link>
            <button
              onClick={reset}
              className="px-4 py-2 bg-pink-50 text-pink-600 text-xs font-bold rounded-xl border border-pink-100 hover:bg-pink-100 transition-colors"
            >
              Write another
            </button>
          </div>
        </div>
      ) : picked ? (
        /* ── Step 2: what do you want to say? ─────────────────────── */
        <div>
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={reset}
              className="w-7 h-7 rounded-full bg-pink-50 border border-pink-100 flex items-center justify-center hover:bg-pink-100 transition-colors"
              aria-label="Back to friend list"
            >
              <ChevronLeft className="w-4 h-4 text-pink-500" />
            </button>
            <p className="text-xs font-bold text-gray-700">
              What do you want to say to{' '}
              <span className="text-pink-600">
                {picked.username ? `@${picked.username}` : picked.name}
              </span>
              ?
            </p>
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={compact ? 2 : 3}
            placeholder={`Write to ${picked.name}…`}
            className="w-full bg-pink-50/50 border border-pink-100 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-pink-400 resize-none"
          />
          <div className="flex flex-wrap gap-1.5 my-2.5">
            {QUICK_REPLIES.map((q) => (
              <button
                key={q}
                onClick={() => setBody(q)}
                className="px-2.5 py-1 bg-white border border-pink-200 rounded-full text-[11px] text-gray-600 hover:bg-pink-50 transition-all"
              >
                {q}
              </button>
            ))}
          </div>
          {error && <p className="text-xs text-rose-500 mb-2">{error}</p>}
          <div className="flex items-center gap-2">
            <button
              onClick={send}
              disabled={sending || !body.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-pink-500 to-purple-500 text-white text-xs font-bold rounded-xl shadow hover:scale-105 transition-transform disabled:opacity-40 disabled:scale-100"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send
            </button>
            <p className="text-[10px] text-gray-400">
              Lands in your shared Messenger thread.
            </p>
          </div>
        </div>
      ) : (
        /* ── Step 1: who do you want to write to? ────────────────── */
        <div>
          <p className="text-xs font-bold text-gray-700 mb-2">Who do you want to write to?</p>
          <div className="space-y-1.5">
            {sorted.slice(0, limit).map((f) => (
              <button
                key={f.id}
                onClick={() => { setPickedId(f.id); setError(null); }}
                className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-pink-50 transition-colors text-left"
              >
                <div className="relative flex-shrink-0">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white font-black text-sm shadow">
                    {f.avatar_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={f.avatar_url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={36}
                        height={36}
                        className="w-9 h-9 rounded-full object-cover"
                      />
                    ) : (
                      f.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${
                      f.is_online ? 'bg-green-400' : 'bg-gray-300'
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 truncate">{f.name}</p>
                  <p className="text-[10px] text-gray-400 flex items-center gap-1">
                    {f.is_online ? (
                      <><Wifi className="w-3 h-3 text-green-500" /> online now</>
                    ) : (
                      <><WifiOff className="w-3 h-3" /> offline</>
                    )}
                    {f.username && <span className="font-mono">@{f.username}</span>}
                  </p>
                </div>
              </button>
            ))}
          </div>
          {sorted.length > limit && (
            <p className="text-xs text-gray-400 mt-2 text-center">
              +{sorted.length - limit} more friends
            </p>
          )}
          <p className="text-[10px] text-gray-400 mt-2 flex items-center gap-1">
            <Users className="w-3 h-3" /> {sorted.length} friend{sorted.length > 1 ? 's' : ''} ready to chat
          </p>
        </div>
      )}
    </motion.div>
  );
}
