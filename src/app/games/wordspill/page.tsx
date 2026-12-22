'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Coffee, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin, playWinChime } from '@/lib/winCelebrate';
import { isValidGuess, pickRounds, SpillRound } from './data';

const TOTAL_ROUNDS = 8;
const ATTEMPT_SECONDS = 20;
const PUNISH_TENTHS = 20; // a wrong guess wastes 2s of coffee
const TICK_MS = 100;
const BASE_POINTS = 10;

const PRAISE = ['YEET!', 'NICE!', 'SO FAST!', 'SPLASH!', 'BINGO!', 'YIPPEE!'];
const OOPS = ['SO CLOSE!', 'SPILLY!', 'OH NO!', 'WOBBLY!', 'SLOSH!'];
const EXPIRED = ['IT SPILLED!', 'SPLASH!', 'DOWN THE DRAIN!'];

type Phase = 'idle' | 'playing' | 'finished';
type Burst = { text: string; kind: 'good' | 'bad'; id: number } | null;

interface GameState {
  rounds: SpillRound[];
  roundIdx: number;
  turn: 'p1' | 'p2';
  score: { p1: number; p2: number };
}

export default function WordSpillPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [g, setG] = useState<GameState>({ rounds: [], roundIdx: 0, turn: 'p1', score: { p1: 0, p2: 0 } });
  const [timeLeft, setTimeLeft] = useState(ATTEMPT_SECONDS * 10); // tenths
  const [input, setInput] = useState('');
  const [burst, setBurst] = useState<Burst>(null);
  const [shake, setShake] = useState(0);
  // Mirrors tickRef for rendering (the Go button's disabled state) —
  // refs don't tell React when they change.
  const [tickerRunning, setTickerRunning] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const gRef = useRef(g);
  const timeLeftRef = useRef(ATTEMPT_SECONDS * 10);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstSeq = useRef(0);

  useEffect(() => {
    gRef.current = g;
  }, [g]);

  const stopTicker = () => {
    if (tickRef.current) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    setTickerRunning(false);
  };
  const clearPending = () => {
    if (pendingRef.current) {
      clearTimeout(pendingRef.current);
      pendingRef.current = null;
    }
  };
  useEffect(() => () => {
    stopTicker();
    clearPending();
  }, []);

  const fireBurst = (kind: 'good' | 'bad', pool: string[]) => {
    burstSeq.current += 1;
    const id = burstSeq.current;
    setBurst({ text: pool[Math.floor(Math.random() * pool.length)], kind, id });
    window.setTimeout(() => setBurst((b) => (b && b.id === id ? null : b)), 900);
  };

  // Tiny 100ms loop, capped: only ever runs during 'playing', pauses while
  // the tab is hidden, and self-stops on expiry.
  const startTicker = (onExpire: () => void) => {
    stopTicker();
    tickRef.current = setInterval(() => {
      if (document.hidden) return;
      timeLeftRef.current = Math.max(0, timeLeftRef.current - 1);
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        stopTicker();
        onExpire();
      }
    }, TICK_MS);
    setTickerRunning(true);
  };

  const startAttempt = () => {
    timeLeftRef.current = ATTEMPT_SECONDS * 10;
    setInput('');
    setTimeLeft(timeLeftRef.current);
    startTicker(() => {
      fireBurst('bad', EXPIRED);
      setShake((k) => k + 1);
      pendingRef.current = setTimeout(() => advance(0), 1100);
    });
  };

  const advance = (points: number) => {
    clearPending();
    stopTicker();
    const cur = gRef.current;
    const newScore = { ...cur.score, [cur.turn]: cur.score[cur.turn] + points };
    const isLast = cur.turn === 'p2' && cur.roundIdx + 1 >= TOTAL_ROUNDS;
    setG((prev) => ({
      ...prev,
      score: newScore,
      roundIdx: isLast ? prev.roundIdx : prev.roundIdx + (cur.turn === 'p1' ? 0 : 1),
      turn: isLast ? prev.turn : cur.turn === 'p1' ? 'p2' : 'p1',
    }));
    if (isLast) {
      setPhase('finished');
      return;
    }
    pendingRef.current = setTimeout(startAttempt, 700);
  };

  const submit = () => {
    const guess = input.trim();
    if (!guess || !g.rounds[g.roundIdx] || tickRef.current === null) return;
    const round = g.rounds[g.roundIdx];
    if (isValidGuess(round, guess)) {
      const points = BASE_POINTS + Math.ceil(timeLeftRef.current / 10);
      fireBurst('good', PRAISE);
      advance(points);
    } else {
      fireBurst('bad', OOPS);
      setShake((k) => k + 1);
      setInput('');
      timeLeftRef.current = Math.max(0, timeLeftRef.current - PUNISH_TENTHS);
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        fireBurst('bad', EXPIRED);
        advance(0);
      }
    }
  };

  const startGame = () => {
    setG({ rounds: pickRounds(TOTAL_ROUNDS), roundIdx: 0, turn: 'p1', score: { p1: 0, p2: 0 } });
    setPhase('playing');
    startAttempt();
  };

  // Celebrate once when the match ends.
  useEffect(() => {
    if (phase !== 'finished') return;
    const { p1: a, p2: b } = gRef.current.score;
    if (a === b) {
      celebrateWin('A perfectly even pour!');
    } else {
      playWinChime();
      celebrateWin(`${a > b ? p1 || 'Player 1' : p2 || 'Player 2'} spilled the least!`);
    }
  }, [phase, p1, p2]);

  useEffect(() => {
    if (phase === 'playing') inputRef.current?.focus();
  }, [phase, g.turn, g.roundIdx]);

  const round = g.rounds[g.roundIdx];
  const activeName = g.turn === 'p1' ? p1 || 'P1' : p2 || 'P2';
  const winner: 'p1' | 'p2' | 'tie' =
    g.score.p1 === g.score.p2 ? 'tie' : g.score.p1 > g.score.p2 ? 'p1' : 'p2';
  const fillPct = Math.max(0, Math.min(100, (timeLeft / (ATTEMPT_SECONDS * 10)) * 100));

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button
        onClick={() => router.push('/games')}
        className="mb-6 inline-flex items-center gap-2 text-pink-700/80 hover:text-pink-500 transition-colors"
      >
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="max-w-lg mx-auto text-center mt-14"
        >
          <motion.div
            animate={{ rotate: [0, -8, 8, -5, 5, 0] }}
            transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
            className="text-7xl mb-4"
          >
            ☕
          </motion.div>
          <h1 className="text-5xl font-bold text-pink-700 mb-3">Word Spill</h1>
          <p className="text-pink-700/80 mb-8 text-lg">
            Type a real word with the shown syllable before the coffee spills!
          </p>
          <div className="max-w-xs mx-auto mb-4 space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder="Player 1 name"
              maxLength={14}
              className="w-full bg-white border border-pink-200 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none focus:border-pink-400 transition-colors text-center shadow-sm"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder="Player 2 name"
              maxLength={14}
              className="w-full bg-white border border-pink-200 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none focus:border-pink-400 transition-colors text-center shadow-sm"
            />
          </div>
          <p className="text-sm text-pink-500 mb-6">
            {TOTAL_ROUNDS} rounds · {ATTEMPT_SECONDS}s each · a wrong guess wastes 2s · faster word = more points
          </p>
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={startGame}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg shadow-pink-200"
          >
            <Play size={20} /> Start Spilling
          </motion.button>
        </motion.div>
      )}

      {phase === 'playing' && round && (
        <motion.div
          key={`attempt-${g.roundIdx}-${g.turn}`}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24 }}
          className="max-w-lg mx-auto text-center"
        >
          <div className="flex justify-between items-center mb-4">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm text-sm font-semibold">
              Round {g.roundIdx + 1} / {TOTAL_ROUNDS}
            </span>
            <span
              className={`px-4 py-2 rounded-full font-semibold text-white shadow-md text-sm ${
                g.turn === 'p1' ? 'bg-pink-500' : 'bg-rose-500'
              }`}
            >
              {activeName}&apos;s pour
            </span>
          </div>

          <div className="flex justify-center gap-4 mb-4">
            <div
              className={`px-4 py-2 rounded-full text-white shadow-md transition-colors ${
                g.turn === 'p1' ? 'bg-pink-500 ring-4 ring-pink-200' : 'bg-pink-300'
              }`}
            >
              <span className="font-bold">{p1 || 'P1'}:</span> {g.score.p1}
            </div>
            <div
              className={`px-4 py-2 rounded-full text-white shadow-md transition-colors ${
                g.turn === 'p2' ? 'bg-rose-500 ring-4 ring-rose-200' : 'bg-rose-300'
              }`}
            >
              <span className="font-bold">{p2 || 'P2'}:</span> {g.score.p2}
            </div>
          </div>

          {/* spill meter: a coffee cup that drains as time runs out */}
          <motion.div
            key={`cup-${shake}`}
            animate={shake ? { x: [0, -7, 7, -5, 5, 0], rotate: [0, -4, 4, -2, 2, 0] } : { x: 0, rotate: 0 }}
            transition={{ duration: 0.45 }}
            className="relative mx-auto mb-1 w-16 h-20"
          >
            <div className="absolute inset-0 bg-white border-2 border-pink-200 rounded-b-2xl rounded-t-lg overflow-hidden shadow-sm">
              <motion.div
                className="absolute bottom-0 left-0 right-0 bg-gradient-to-b from-amber-500 to-amber-700"
                animate={{ height: `${fillPct}%` }}
                transition={{ duration: 0.1, ease: 'linear' }}
              />
            </div>
            <div className="absolute -right-3 top-3 w-4 h-8 border-2 border-pink-200 border-l-0 rounded-r-full" />
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex gap-1 text-amber-400 text-xs">
              <motion.span animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.4 }}>
                ~
              </motion.span>
              <motion.span animate={{ y: [-3, 1, -3], opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.4 }}>
                ~
              </motion.span>
            </div>
          </motion.div>

          <motion.div
            key={`count-${Math.ceil(timeLeft / 10)}`}
            initial={{ scale: 1.18 }}
            animate={{ scale: 1 }}
            className={`text-5xl font-black tabular-nums ${
              timeLeft <= 50 ? 'text-rose-500' : timeLeft <= 100 ? 'text-amber-500' : 'text-pink-500'
            }`}
          >
            {(timeLeft / 10).toFixed(1)}
          </motion.div>

          <div className="bg-white border-2 border-dashed border-pink-300 rounded-2xl py-4 px-6 mx-auto mb-4 shadow-sm">
            <p className="text-xs text-pink-400 font-semibold uppercase tracking-widest mb-1">word containing</p>
            <motion.p
              key={`syl-${round.syllable}`}
              initial={{ scale: 0.6, rotate: -6, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              className="text-4xl font-black text-pink-700 tracking-widest"
            >
              {round.syllable}
            </motion.p>
            <p className="text-xs text-pink-400 mt-1">at least {round.minLen} letters</p>
          </div>

          <div className="h-10 relative flex items-center justify-center mb-2">
            <AnimatePresence>
              {burst && (
                <motion.span
                  key={burst.id}
                  initial={{ scale: 0.3, rotate: -10, opacity: 0 }}
                  animate={{ scale: 1.15, rotate: burst.kind === 'good' ? 4 : -4, opacity: 1 }}
                  exit={{ scale: 1.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                  className={`text-3xl font-black ${burst.kind === 'good' ? 'text-pink-600' : 'text-rose-500'}`}
                >
                  {burst.text}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="flex gap-2 mb-3">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
              placeholder="type your word..."
              maxLength={12}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="flex-1 bg-white border-2 border-pink-200 focus:border-pink-400 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none uppercase font-bold tracking-widest text-center shadow-sm transition-colors"
            />
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={submit}
              disabled={!input.trim() || !tickerRunning}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold shadow-md shadow-pink-200 disabled:opacity-40 flex items-center gap-1"
            >
              <Coffee size={18} /> Go!
            </motion.button>
          </div>
          <p className="text-xs text-pink-500/80">
            Faster word = more points · a wrong guess wastes 2s of coffee
          </p>
        </motion.div>
      )}

      {phase === 'finished' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="max-w-lg mx-auto text-center mt-10"
        >
          <motion.div
            animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.12, 1] }}
            transition={{ repeat: Infinity, duration: 1.2 }}
            className="text-7xl mb-4"
          >
            {winner === 'tie' ? '🤝' : '👑'}
          </motion.div>
          <h2 className="text-4xl font-bold text-pink-700 mb-2">
            {winner === 'tie'
              ? "It's a tie!"
              : `${winner === 'p1' ? p1 || 'Player 1' : p2 || 'Player 2'} wins!`}
          </h2>
          <p className="text-pink-500 mb-6">
            {winner === 'tie' ? 'Both poured it perfectly — no spill, all love.' : 'The steadiest pour takes the cup!'}
          </p>
          <div className="bg-white border border-pink-200 rounded-3xl p-6 mb-6 shadow-md">
            <div className="flex justify-center gap-8">
              <div>
                <p className="text-4xl font-black text-pink-600 tabular-nums">{g.score.p1}</p>
                <p className="text-sm text-pink-400 font-semibold">{p1 || 'Player 1'}</p>
              </div>
              <div className="flex items-start pt-2 text-2xl text-pink-300 font-bold">vs</div>
              <div>
                <p className="text-4xl font-black text-rose-500 tabular-nums">{g.score.p2}</p>
                <p className="text-sm text-pink-400 font-semibold">{p2 || 'Player 2'}</p>
              </div>
            </div>
            <p className="mt-4 text-sm text-pink-500/80 italic">
              &ldquo;Love runs deep, coffee runs fast.&rdquo;
            </p>
          </div>
          <div className="flex gap-3 justify-center flex-wrap">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={startGame}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 font-semibold shadow-md shadow-pink-200"
            >
              <RotateCcw size={18} /> Rematch
            </motion.button>
            <Link
              href="/games"
              className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl flex items-center gap-2 shadow-sm"
            >
              <Sparkles size={18} /> More Games
            </Link>
          </div>
          <Trophy className="w-8 h-8 text-yellow-400 mx-auto mt-6" fill="currentColor" />
        </motion.div>
      )}
    </div>
  );
}
