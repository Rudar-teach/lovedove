'use client';

// Spicy Duo — the two-device live-answer flow.
//
// BOTH partners open this (on their own devices/accounts), each taps one of
// the four options for the SAME question, and each screen shows "they picked
// <option>" the instant the other taps. When both have answered, the screen
// reveals match / mismatch + a spicy one-liner and auto-advances. The end
// screen shows your sync %.
//
// Fully self-contained: it owns its own auth lookup, its own
// `ld-spicy-duo-<pair>` broadcast channel, its own presence, and its own
// partner-name fetch. That lets the exact same component render from
//   - /games/spicy/spicy_duo?pair=<a>:<b>   (spicy hub)
//   - /play-together/<matchId>?g=spicy_duo  (friend-play room)
// without either entry having to duplicate the sync logic.

import { useEffect, useState } from 'react';
import { Link } from 'next/link';
import { motion } from 'framer-motion';
import { Loader2, UserCheck, WifiOff, Sparkles, HeartHandshake, PartyPopper } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SPICY_DUO_QUESTIONS } from '@/lib/spicyGames';
import { useSpicyDuo } from './spicySync';

export default function SpicyDuo({ pairId }: { pairId: string | null }) {
  const duo = useSpicyDuo(pairId);
  const [friendName, setFriendName] = useState('your partner');

  // Partner display name (best-effort, never blocks the room).
  useEffect(() => {
    if (!duo.partnerId) return;
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, username')
        .eq('id', duo.partnerId)
        .maybeSingle();
      if (alive) setFriendName(data?.full_name || data?.username || 'your partner');
    })();
    return () => { alive = false; };
  }, [duo.partnerId]);

  const q = SPICY_DUO_QUESTIONS[duo.qIndex];
  const finished = duo.qIndex >= SPICY_DUO_QUESTIONS.length;

  // Auto-advance once both have answered the current question.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => { setRevealed(false); }, [duo.qIndex]);
  useEffect(() => {
    if (!duo.bothAnswered || finished) return;
    setRevealed(true);
    const t = window.setTimeout(() => duo.next(), 1600);
    return () => window.clearTimeout(t);
  }, [duo.bothAnswered, duo.qIndex, finished, duo.next]);

  // ── Loading / not-signed-in / no-pair gate ─────────────────────────────
  if (duo.myId === null) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center rounded-2xl border-2 border-purple-900/40 bg-white/5 px-8 py-10 text-white">
          <Loader2 className="w-8 h-8 text-pink-400 animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-purple-200">Setting up your live room…</p>
        </div>
      </div>
    );
  }

  if (!duo.partnerId) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center rounded-2xl border-2 border-purple-900/40 bg-white/5 px-8 py-10 text-white">
          <WifiOff className="w-8 h-8 text-purple-400 mx-auto mb-3" />
          <p className="text-sm font-bold text-purple-200">No partner in this room yet.</p>
          <p className="text-xs text-purple-400 mt-1 mb-4">Invite your partner to the Spicy Duo room first.</p>
          <Link href="/games/spicy" className="inline-block text-xs font-bold text-pink-400 hover:text-pink-300">← Back to Spicy</Link>
        </div>
      </div>
    );
  }

  // ── End screen ────────────────────────────────────────────────────────
  if (finished) {
    // Sync % over every question both of you answered.
    let answered = 0, matches = 0;
    SPICY_DUO_QUESTIONS.forEach((_, i) => {
      const mine = duo.myAnswers[i], theirs = duo.partnerAnswers[i];
      if (mine !== undefined && theirs !== undefined) {
        answered += 1;
        if (mine === theirs) matches += 1;
      }
    });
    const pct = answered ? Math.round((matches / answered) * 100) : 0;
    const verdict =
      pct >= 85 ? 'In perfect sync — total chemistry 🔥' :
      pct >= 60 ? 'Mostly on the same page 💕' :
      pct >= 40 ? 'A fun mismatch — go deeper' :
      'Wildly different — so hot 😏';

    return (
      <div className="rounded-3xl border border-purple-500/30 bg-gradient-to-br from-gray-900 via-purple-950 to-black p-8 text-center text-white">
        <PartyPopper className="w-14 h-14 text-yellow-400 mx-auto mb-4" />
        <h2 className="text-2xl font-black mb-1">Sync: <span className="bg-gradient-to-r from-pink-400 to-rose-400 bg-clip-text text-transparent">{pct}%</span></h2>
        <p className="text-purple-300 text-sm mb-6">{verdict}</p>
        <div className="flex flex-col gap-3 max-w-xs mx-auto">
          <button
            onClick={() => duo.restart()}
            disabled={!duo.partnerPresent}
            className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-xl font-bold hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Play again (both of you)
          </button>
          {duo.partnerPresent && (
            <p className="text-[11px] text-purple-300">Tapping resets both screens the moment {friendName}&apos;s screen is open too.</p>
          )}
          <Link href="/games/spicy" className="px-6 py-3 bg-white/10 text-white rounded-xl font-bold hover:bg-white/20 transition-all">All Spicy Games</Link>
        </div>
      </div>
    );
  }

  // ── Waiting for partner to join ───────────────────────────────────────
  if (!duo.partnerPresent) {
    return (
      <div className="rounded-3xl border border-purple-500/30 bg-gradient-to-br from-gray-900 via-purple-950 to-black p-10 text-center text-white">
        <motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} className="text-5xl mb-4">💞</motion.div>
        <h2 className="text-xl font-black mb-2">Waiting for {friendName} to join…</h2>
        <p className="text-sm text-purple-300 flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4" /> They just need to open the same Spicy Duo room.
        </p>
      </div>
    );
  }

  // ── Live question screen ──────────────────────────────────────────────
  const myPick = duo.myAnswers[duo.qIndex];
  const partnerPick = duo.partnerAnswers[duo.qIndex];
  const isMatch = myPick !== undefined && partnerPick !== undefined && myPick === partnerPick;

  return (
    <div className="rounded-3xl border border-purple-500/30 bg-gradient-to-br from-gray-900 via-purple-950 to-black p-6 sm:p-8 text-white">
      {/* header: presence + progress */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-xs font-bold text-purple-300">
          <UserCheck className="w-4 h-4 text-green-400" /> {friendName} is in the room
        </div>
        <div className="text-xs font-bold text-purple-300">
          <span className="text-pink-400">{duo.qIndex + 1}</span> / {duo.total}
        </div>
      </div>
      <div className="mb-5 h-1.5 bg-white/10 rounded-full overflow-hidden">
        <motion.div className="h-full bg-gradient-to-r from-pink-500 to-rose-500" animate={{ width: `${(duo.qIndex / duo.total) * 100}%` }} />
      </div>

      <div className="flex items-start gap-2 mb-4">
        <Sparkles className="w-5 h-5 text-pink-400 mt-0.5" />
        <p className="text-lg sm:text-xl font-bold leading-snug">{q.q}</p>
      </div>

      {/* options — tappable while I have not answered this question */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
        {q.options.map((opt, oi) => {
          const iPicked = myPick === oi;
          const pPicked = partnerPick === oi;
          let cls = 'bg-white/10 border-purple-500/30 hover:bg-white/20';
          if (revealed) {
            if (iPicked && pPicked) cls = 'bg-green-500/30 border-green-400 text-green-100';
            else if (iPicked && !pPicked) cls = 'bg-amber-500/30 border-amber-400 text-amber-100';
            else if (!iPicked && pPicked) cls = 'bg-pink-500/30 border-pink-400 text-pink-100';
            else cls = 'bg-white/5 border-white/10 text-purple-300';
          } else if (iPicked) cls = 'bg-pink-500/40 border-pink-400';
          return (
            <button
              key={oi}
              onClick={() => duo.answer(oi)}
              disabled={myPick !== undefined}
              className={`p-3.5 rounded-xl border text-left text-sm font-medium transition-all ${cls} ${myPick === undefined ? 'cursor-pointer hover:scale-[1.01]' : 'cursor-default'}`}
            >
              <span>{opt}</span>
              {iPicked && <span className="ml-2 text-[10px] font-bold text-pink-300 uppercase">you</span>}
              {pPicked && <span className="ml-2 text-[10px] font-bold text-green-300 uppercase">they</span>}
            </button>
          );
        })}
      </div>

      {/* live "they picked" readout */}
      <div className="min-h-[52px] mb-4 rounded-xl bg-white/5 border border-purple-500/20 p-3 text-sm">
        {partnerPick !== undefined ? (
          <span className="text-pink-300 font-bold flex items-center gap-1.5">
            <HeartHandshake className="w-4 h-4" /> They picked: <span className="text-white">"{q.options[partnerPick]}"</span>
          </span>
        ) : myPick !== undefined ? (
          <span className="text-purple-300 flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Waiting for {friendName} to answer…
          </span>
        ) : (
          <span className="text-purple-400">Tap one — and watch theirs appear live.</span>
        )}
      </div>

      {/* reveal: match / mismatch + spicy line */}
      {revealed && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-xl p-4 text-sm font-bold ${isMatch ? 'bg-green-500/20 border border-green-400/40 text-green-100' : 'bg-amber-500/20 border border-amber-400/40 text-amber-100'}`}
        >
          {isMatch ? '✅ Match — you two are on the same page!' : '⚡ Mismatch — different sparks!'}
          <p className="mt-1 font-normal text-xs opacity-90">{isMatch ? q.matchLine : q.mismatchLine}</p>
          <p className="mt-2 text-[11px] text-purple-300 flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Advancing…</p>
        </motion.div>
      )}
    </div>
  );
}
