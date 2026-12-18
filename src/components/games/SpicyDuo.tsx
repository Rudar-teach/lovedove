'use client';

// Spicy Duo — the two-device live-answer flow.
//
// BOTH partners open this (on their own devices/accounts), each taps one of
// the options for the SAME question, and each screen shows "they picked
// <option>" the instant the other taps. When both have answered, the screen
// reveals match / mismatch + a spicy one-liner and auto-advances. The end
// screen shows your sync %.
//
// It owns its own `ld-spicy-duo-<pair>` broadcast channel, its own presence,
// and its own partner-name fetch (auth is resolved here or handed in as `myId`),
// so the EXACT SAME component renders from:
//   - /games/spicy/spicy_duo?pair=<a>:<b>   (spicy hub, dark card)
//   - /play-together/<matchId>?g=spicy_duo  (friend-play room, light card)

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Loader2, UserCheck, WifiOff, Sparkles, HeartHandshake, PartyPopper } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { SPICY_DUO_QUESTIONS } from '@/lib/spicyGames';
import { useSpicyDuo } from './spicySync';

type Props = {
  /** The sorted '<a>:<b>' pair key, or null when not yet known. */
  pair: string | null;
  /** The hosting page's already-resolved my id (skip the auth call). */
  myId?: string | null;
  /** Render the light card (fits the light play-together room). Default dark. */
  light?: boolean;
};

export default function SpicyDuo({ pair, myId, light = false }: Props) {
  const duo = useSpicyDuo(pair, myId);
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

  // Auto-advance once BOTH have answered the current question.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => { setRevealed(false); }, [duo.qIndex]);
  useEffect(() => {
    if (!duo.bothAnswered || finished) return;
    setRevealed(true);
    const t = window.setTimeout(() => duo.next(), 1600);
    return () => window.clearTimeout(t);
  }, [duo.bothAnswered, duo.qIndex, finished, duo.next]);

  // ── Theme (dark = spicy hub, light = play-together room) ──────────────
  const T = light ? {
    card: 'bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-6 text-gray-900',
    sub: 'text-gray-500',
    subtle: 'text-gray-400',
    optIdle: 'bg-pink-50 border-pink-200 text-gray-700 hover:bg-pink-100',
    optYou: 'bg-pink-500 border-pink-500 text-white',
    optIdleDim: 'bg-gray-50 border-gray-200 text-gray-500',
    optYouOnly: 'bg-amber-100 border-amber-300 text-amber-800',
    optTheyOnly: 'bg-pink-100 border-pink-300 text-pink-800',
    optMatch: 'bg-green-100 border-green-300 text-green-800',
    readout: 'bg-pink-50 border-pink-100',
    readoutText: 'text-pink-600',
    match: 'bg-green-50 border-green-200 text-green-800',
    mismatch: 'bg-amber-50 border-amber-200 text-amber-800',
    barBg: 'bg-pink-100',
    badgeYou: 'text-pink-500',
    badgeThey: 'text-rose-500',
    presentIcon: 'text-green-500',
    syncText: 'from-pink-500 to-rose-500',
    btn: 'bg-gradient-to-r from-pink-500 to-rose-500 text-white',
    back: 'text-pink-600 hover:text-rose-600',
  } : {
    card: 'rounded-3xl border border-purple-500/30 bg-gradient-to-br from-gray-900 via-purple-950 to-black p-6 text-white',
    sub: 'text-purple-300',
    subtle: 'text-purple-400',
    optIdle: 'bg-white/10 border-purple-500/30 text-white hover:bg-white/20',
    optYou: 'bg-pink-500/40 border-pink-400 text-white',
    optIdleDim: 'bg-white/5 border-white/10 text-purple-300',
    optYouOnly: 'bg-amber-500/30 border-amber-400 text-amber-100',
    optTheyOnly: 'bg-pink-500/30 border-pink-400 text-pink-100',
    optMatch: 'bg-green-500/30 border-green-400 text-green-100',
    readout: 'bg-white/5 border-purple-500/20',
    readoutText: 'text-pink-300',
    match: 'bg-green-500/20 border-green-400/40 text-green-100',
    mismatch: 'bg-amber-500/20 border-amber-400/40 text-amber-100',
    barBg: 'bg-white/10',
    badgeYou: 'text-pink-300',
    badgeThey: 'text-rose-300',
    presentIcon: 'text-green-400',
    syncText: 'from-pink-400 to-rose-400',
    btn: 'bg-gradient-to-r from-pink-500 to-rose-500 text-white',
    back: 'text-pink-400 hover:text-pink-300',
  };

  // ── Loading gate ───────────────────────────────────────────────────────
  if (duo.myId === null) {
    return (
      <div className={`${T.card} text-center`}>
        <Loader2 className="w-8 h-8 text-pink-400 animate-spin mx-auto mb-3" />
        <p className={`text-sm font-bold ${T.sub}`}>Setting up your live room…</p>
      </div>
    );
  }

  // ── No partner in the room yet ─────────────────────────────────────────
  if (!duo.partnerId) {
    return (
      <div className={`${T.card} text-center`}>
        <WifiOff className={`w-8 h-8 mx-auto mb-3 ${T.subtle}`} />
        <p className={`text-sm font-bold ${T.sub}`}>No partner in this room yet.</p>
        <p className={`text-xs ${T.subtle} mt-1 mb-4`}>Invite your partner to the Spicy Duo room first.</p>
        <Link href="/games/spicy" className={`inline-block text-xs font-bold ${T.back}`}>← Back to Spicy</Link>
      </div>
    );
  }

  // ── End screen: sync % over every question both of you answered ───────
  if (finished) {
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
      <div className={`${T.card} text-center`}>
        <PartyPopper className={`w-14 h-14 mx-auto mb-4 ${light ? 'text-amber-500' : 'text-yellow-400'}`} />
        <h2 className="text-2xl font-black mb-1">
          Sync: <span className={`bg-gradient-to-r ${T.syncText} bg-clip-text text-transparent`}>{pct}%</span>
        </h2>
        <p className={`${T.sub} text-sm mb-6`}>{verdict}</p>
        <div className="flex flex-col gap-3 max-w-xs mx-auto">
          <button
            onClick={() => duo.restart()}
            disabled={!duo.partnerPresent}
            className={`px-6 py-3 ${T.btn} rounded-xl font-bold hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Play again (both of you)
          </button>
          {duo.partnerPresent && (
            <p className={`text-[11px] ${T.subtle}`}>Resets both screens the moment {friendName}&apos;s screen is open too.</p>
          )}
          <Link href="/games/spicy" className={`px-6 py-3 rounded-xl font-bold transition-all ${light ? 'bg-pink-50 text-pink-700 border-2 border-pink-100 hover:bg-pink-100' : 'bg-white/10 text-white hover:bg-white/20'}`}>
            All Spicy Games
          </Link>
        </div>
      </div>
    );
  }

  // ── Waiting for partner to join ────────────────────────────────────────
  if (!duo.partnerPresent) {
    return (
      <div className={`${T.card} text-center py-10`}>
        <motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} className="text-5xl mb-4">💞</motion.div>
        <h2 className="text-xl font-black mb-2">Waiting for {friendName} to join…</h2>
        <p className={`text-sm ${T.sub} flex items-center justify-center gap-2`}>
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
    <div className={T.card}>
      {/* header: presence + progress */}
      <div className="flex items-center justify-between mb-4">
        <div className={`flex items-center gap-2 text-xs font-bold ${T.sub}`}>
          <UserCheck className={`w-4 h-4 ${T.presentIcon}`} /> {friendName} is in the room
        </div>
        <div className={`text-xs font-bold ${T.sub}`}>
          <span className={light ? 'text-pink-500' : 'text-pink-400'}>{duo.qIndex + 1}</span> / {duo.total}
        </div>
      </div>
      <div className={`mb-5 h-1.5 ${T.barBg} rounded-full overflow-hidden`}>
        <motion.div className="h-full bg-gradient-to-r from-pink-500 to-rose-500" animate={{ width: `${(duo.qIndex / duo.total) * 100}%` }} />
      </div>

      <div className="flex items-start gap-2 mb-4">
        <Sparkles className={`w-5 h-5 ${light ? 'text-pink-500' : 'text-pink-400'} mt-0.5`} />
        <p className="text-lg sm:text-xl font-bold leading-snug">{q.q}</p>
      </div>

      {/* options — tappable while I have not answered this question */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
        {q.options.map((opt, oi) => {
          const iPicked = myPick === oi;
          const pPicked = partnerPick === oi;
          let cls = T.optIdle;
          if (revealed) {
            if (iPicked && pPicked) cls = T.optMatch;
            else if (iPicked && !pPicked) cls = T.optYouOnly;
            else if (!iPicked && pPicked) cls = T.optTheyOnly;
            else cls = T.optIdleDim;
          } else if (iPicked) cls = T.optYou;
          return (
            <button
              key={oi}
              onClick={() => duo.answer(oi)}
              disabled={myPick !== undefined}
              className={`p-3.5 rounded-xl border text-left text-sm font-medium transition-all ${cls} ${myPick === undefined ? 'cursor-pointer hover:scale-[1.01]' : 'cursor-default'}`}
            >
              <span>{opt}</span>
              {iPicked && <span className={`ml-2 text-[10px] font-bold uppercase ${T.badgeYou}`}>you</span>}
              {pPicked && <span className={`ml-2 text-[10px] font-bold uppercase ${T.badgeThey}`}>they</span>}
            </button>
          );
        })}
      </div>

      {/* live "they picked" readout */}
      <div className={`min-h-[52px] mb-4 rounded-xl ${T.readout} p-3 text-sm`}>
        {partnerPick !== undefined ? (
          <span className={`font-bold flex items-center gap-1.5 ${T.readoutText}`}>
            <HeartHandshake className="w-4 h-4" /> They picked: <span className={light ? 'text-gray-900' : 'text-white'}>"{q.options[partnerPick]}"</span>
          </span>
        ) : myPick !== undefined ? (
          <span className={`flex items-center gap-1.5 ${T.sub}`}>
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Waiting for {friendName} to answer…
          </span>
        ) : (
          <span className={T.subtle}>Tap one — and watch theirs appear live.</span>
        )}
      </div>

      {/* reveal: match / mismatch + spicy line */}
      {revealed && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-xl p-4 text-sm font-bold ${isMatch ? T.match : T.mismatch}`}
        >
          {isMatch ? '✅ Match — you two are on the same page!' : '⚡ Mismatch — different sparks!'}
          <p className="mt-1 font-normal text-xs opacity-90">{isMatch ? q.matchLine : q.mismatchLine}</p>
          <p className={`mt-2 text-[11px] font-normal ${T.sub} flex items-center gap-1.5`}><Loader2 className="w-3 h-3 animate-spin" /> Advancing…</p>
        </motion.div>
      )}
    </div>
  );
}
