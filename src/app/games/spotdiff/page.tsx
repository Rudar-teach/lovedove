'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, Pause, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { celebrateWin } from '@/lib/winCelebrate';
import { COLS, DIFF_COUNT, ROWS, SCENES } from './data';

const ROUND_SECONDS = 45;

type Phase = 'idle' | 'countdown' | 'play' | 'roundEnd' | 'matchEnd';
type Player = 1 | 2;

interface RoundResult {
  found: number;
  wrong: number;
  bestStreak: number;
}

interface Feedback {
  cell: number;
  kind: 'found' | 'wrong';
  text: string;
  id: number;
}

const FOUND_BURSTS = ['YEET! 🔥', 'NICE EYE! 👀', 'ZAP! ⚡', 'BOOM! 💥', 'OMG! 🤩', 'SPOTTED! 📍'];
const WRONG_BURSTS = ['OOPS! 💨', 'SO CLOSE! 🙈', 'WHOA! 😵', 'SNIFF! 👃', 'BONK! 🫸'];

/** Deterministic Fisher–Yates shuffle so P1/P2 see the same scene order. */
function shuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s ^ (s >>> 15), s | 1) ^ (s + (s >>> 4))) >>> 0;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function SpotDiffPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [sceneOrder, setSceneOrder] = useState<number[]>([]);
  const [round, setRound] = useState(1);
  const [active, setActive] = useState<Player>(1);
  const [found, setFound] = useState<number[]>([]);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [countdown, setCountdown] = useState(3);
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);
  const [totals, setTotals] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [paused, setPaused] = useState(false);

  const deadlineRef = useRef(0);
  const phaseRef = useRef<Phase>('idle');
  const foundRef = useRef<number[]>([]);
  const wrongRef = useRef(0);
  const streakRef = useRef(0);
  const bestStreakRef = useRef(0);
  const fbTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scene = SCENES[sceneOrder[round - 1] ?? 0];
  const name = (pl: Player) => (pl === 1 ? p1 : p2);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  /* ---------- round flow ---------- */
  const beginCountdown = useCallback(() => {
    foundRef.current = [];
    wrongRef.current = 0;
    streakRef.current = 0;
    bestStreakRef.current = 0;
    setFound([]);
    setStreak(0);
    setFeedback(null);
    setTimeLeft(ROUND_SECONDS);
    setPaused(false);
    setCountdown(3);
    setPhase('countdown');
  }, []);

  const startMatch = useCallback(() => {
    setSceneOrder(shuffle(SCENES.map((s, i) => i), Math.floor(Math.random() * 1e9)));
    setTotals({ p1: 0, p2: 0 });
    setRound(1);
    setActive(1);
    setRoundResult(null);
    beginCountdown();
  }, [beginCountdown]);

  useEffect(() => {
    if (phase !== 'countdown' || countdown <= 0) return;
    const t = setTimeout(() => {
      if (countdown === 1) {
        deadlineRef.current = Date.now() + ROUND_SECONDS * 1000;
        setPhase('play');
      } else {
        setCountdown((c) => c - 1);
      }
    }, 850);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  const endRound = useCallback(() => {
    if (phaseRef.current !== 'play') return; // guard: timer + tap can race
    const allFound = foundRef.current.length === DIFF_COUNT;
    const result: RoundResult = {
      found: foundRef.current.length,
      wrong: wrongRef.current,
      bestStreak: bestStreakRef.current,
    };
    setRoundResult(result);
    setTotals((t) => ({
      p1: t.p1 + (active === 1 ? result.found : 0),
      p2: t.p2 + (active === 2 ? result.found : 0),
    }));
    if (allFound) celebrateWin(`${active === 1 ? p1 : p2} spotted every single one!`);
    const target: Phase = round >= SCENES.length ? 'matchEnd' : 'roundEnd';
    phaseRef.current = target; // sync guard so a pending timer tick can't fire this twice
    setPhase(target);
  }, [active, p1, p2, round]);

  /* ---------- 45s timer: one tiny 1s interval, pauses when tab is hidden ---------- */
  useEffect(() => {
    if (phase !== 'play' || paused) return;
    const id = setInterval(() => {
      const rem = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setTimeLeft(rem);
      if (rem <= 0) endRound();
    }, 1000);
    return () => clearInterval(id);
  }, [phase, paused, endRound]);

  /* pause the round when the tab goes hidden */
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        setPaused(true);
        deadlineRef.current = Date.now() + timeLeft * 1000;
      } else {
        setPaused(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [timeLeft]);

  /* ---------- tapping the spy panel ---------- */
  const showFeedback = (cell: number, kind: 'found' | 'wrong') => {
    const pool = kind === 'found' ? FOUND_BURSTS : WRONG_BURSTS;
    setFeedback({ cell, kind, text: pool[Math.floor(Math.random() * pool.length)], id: Date.now() });
    if (fbTimer.current) clearTimeout(fbTimer.current);
    fbTimer.current = setTimeout(() => setFeedback(null), 750);
  };

  const tap = (i: number) => {
    if (phase !== 'play' || paused) return;
    if (scene.diffAt[i] === -1) {
      wrongRef.current += 1;
      streakRef.current = 0;
      setStreak(0);
      showFeedback(i, 'wrong');
      return;
    }
    if (found.includes(i)) return;
    const nf = [...found, i];
    foundRef.current = nf;
    setFound(nf);
    streakRef.current += 1;
    bestStreakRef.current = Math.max(bestStreakRef.current, streakRef.current);
    setStreak(streakRef.current);
    showFeedback(i, 'found');
    if (nf.length === DIFF_COUNT) endRound();
  };

  const next = () => {
    if (round >= SCENES.length) return;
    setRound((r) => r + 1);
    setActive((a) => (a === 1 ? 2 : 1));
    beginCountdown();
  };

  /* ---------- match-end toast + celebration (fires exactly once) ---------- */
  useEffect(() => {
    if (phase !== 'matchEnd') return;
    const winner = totals.p1 === totals.p2 ? 0 : totals.p1 > totals.p2 ? 1 : 2;
    if (winner === 0) {
      toast.success('Perfectly matched — a tie of the cozy gaze! 🧡');
      celebrateWin('A perfectly synced duo!');
    } else {
      toast.success(`🏆 ${winner === 1 ? p1 : p2} is the difference-maker!`);
      celebrateWin(`${winner === 1 ? p1 : p2} takes the cozy gaze crown!`);
    }
  }, [phase, totals.p1, totals.p2, p1, p2]);

  /* ---------- derived ---------- */
  const matchWinner: Player | 0 = totals.p1 === totals.p2 ? 0 : totals.p1 > totals.p2 ? 1 : 2;
  const lowTime = timeLeft <= 10;

  const tileFilter = (i: number): string | undefined => {
    const di = scene.diffAt[i];
    if (di === -1) return undefined;
    return scene.diffs[di].bFilter;
  };

  const justWrongCell = feedback?.kind === 'wrong' ? feedback.cell : -1;

  /* ---------- render ---------- */
  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {/* ---------- IDLE ---------- */}
      {phase === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-16">
          <div className="grid grid-cols-3 gap-2 max-w-[180px] mx-auto mb-6">
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">🕊️</div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">🌸</div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">💗</div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">🌷</div>
            <div className="aspect-square bg-pink-100 border border-pink-300 rounded-xl flex items-center justify-center text-3xl shadow-sm relative">
              🔍
              <div className="absolute inset-0 border-2 border-pink-400 rounded-xl pointer-events-none" />
            </div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">🐣</div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">💗</div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">☀️</div>
            <div className="aspect-square bg-white border border-pink-200 rounded-xl flex items-center justify-center text-3xl shadow-sm">🕊️</div>
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Spot the Difference 🔍</h1>
          <p className="text-pink-700/80 mb-3 text-lg">
            Two cozy scenes — <b>7 sneaky differences</b> are hiding in the spy panel!
          </p>
          <p className="text-pink-700/60 mb-8 text-sm">
            {SCENES.length} scenes × {ROUND_SECONDS}s each, pass-and-play. Most differences found wins!
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={startMatch} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg">
            <Play size={20} /> Peek-A-Boo! Start
          </button>
        </motion.div>
      )}

      {/* ---------- COUNTDOWN + PLAY ---------- */}
      {(phase === 'countdown' || phase === 'play') && (
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto relative">
          <div className="flex justify-between items-center mb-3">
            <span className="bg-pink-100 border border-pink-200 text-pink-700 px-4 py-2 rounded-full text-sm font-semibold">
              Round {round}/{SCENES.length} · {scene.icon} {scene.title}
            </span>
            <span className={`px-4 py-2 rounded-full font-semibold text-white shadow-md text-sm ${active === 1 ? 'bg-pink-500' : 'bg-rose-500'}`}>
              {name(active)} is peeking
            </span>
          </div>

          <div className="flex justify-center gap-3 mb-3">
            <div className={`px-4 py-1.5 rounded-full text-sm shadow ${totals.p1 >= totals.p2 ? 'bg-pink-500 text-white' : 'bg-white border border-pink-200 text-pink-700'}`}>
              <b>{p1}:</b> {totals.p1}
            </div>
            <div className="px-4 py-1.5 rounded-full text-sm bg-white border border-pink-200 text-pink-700 shadow-sm">
              <b className="text-pink-600">Found:</b> {found.length}/{DIFF_COUNT}
            </div>
            <div className={`px-4 py-1.5 rounded-full text-sm shadow ${totals.p2 >= totals.p1 ? 'bg-rose-500 text-white' : 'bg-white border border-pink-200 text-pink-700'}`}>
              <b>{p2}:</b> {totals.p2}
            </div>
          </div>

          {streak >= 2 && phase === 'play' && (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex justify-center mb-2">
              <span className="bg-amber-100 border border-amber-300 text-amber-700 px-4 py-1 rounded-full text-sm font-bold flex items-center gap-1">
                <Zap size={14} /> {streak} in a row!
              </span>
            </motion.div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {/* reference panel */}
            <div>
              <div className="text-center text-xs font-bold text-pink-700/70 mb-1.5 tracking-widest">ORIGINAL</div>
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
                {Array.from({ length: ROWS * COLS }, (_, i) => (
                  <div key={i} className="aspect-square rounded-lg bg-white border border-pink-200 flex items-center justify-center text-lg md:text-2xl select-none shadow-sm">
                    {scene.grid[i]}
                  </div>
                ))}
              </div>
            </div>
            {/* spy panel — the one you tap */}
            <div>
              <div className="text-center text-xs font-bold text-rose-600/80 mb-1.5 tracking-widest">
                SPY PANEL 🔍
              </div>
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
                {scene.bGrid.map((emoji, i) => {
                  const isFound = found.includes(i);
                  const isDiff = scene.diffAt[i] !== -1 && !isFound;
                  return (
                    <motion.button
                      key={i}
                      onClick={() => tap(i)}
                      disabled={phase !== 'play'}
                      whileTap={isDiff ? { scale: 0.7, rotate: -8 } : { scale: 0.85 }}
                      animate={
                        justWrongCell === i
                          ? { x: [0, -6, 6, -4, 4, 0], scale: 1 }
                          : isFound
                            ? { scale: 1.06 }
                            : { scale: 1 }
                      }
                      transition={
                        justWrongCell === i
                          ? { duration: 0.45 }
                          : { type: 'spring', stiffness: 300, damping: 14 }
                      }
                      className={`relative aspect-square rounded-lg flex items-center justify-center text-lg md:text-2xl select-none border-2 shadow-sm transition-colors ${
                        isFound
                          ? 'bg-green-100 border-green-400'
                          : isDiff
                            ? 'bg-white border-pink-200 hover:border-pink-300 hover:bg-pink-50'
                            : 'bg-white border-pink-100'
                      }`}
                    >
                      <span style={tileFilter(i) ? { filter: tileFilter(i) } : undefined}>{emoji || '·'}</span>
                      {isFound && (
                        <motion.span
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 12 }}
                          className="absolute -top-1.5 -right-1.5 bg-green-400 text-white text-[9px] rounded-full w-4 h-4 flex items-center justify-center font-bold shadow"
                        >
                          ✓
                        </motion.span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* comic text burst over the panels */}
          <AnimatePresence>
            {feedback && (
              <motion.div
                key={feedback.id}
                initial={{ opacity: 0, scale: 0.4, y: 8, x: '-50%' }}
                animate={{ opacity: 1, scale: [0.4, 1.25, 1], y: 0, x: '-50%' }}
                exit={{ opacity: 0, scale: 1.4, y: -14, x: '-50%' }}
                transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                className={`pointer-events-none absolute left-1/2 top-[42%] z-20 px-4 py-1.5 rounded-2xl font-black text-xl shadow-lg ${
                  feedback.kind === 'found' ? 'bg-green-400 text-white' : 'bg-red-400 text-white'
                }`}
                style={{ rotate: feedback.kind === 'found' ? -4 : 5 }}
              >
                {feedback.text}
              </motion.div>
            )}
          </AnimatePresence>

          {/* big juicy timer */}
          <div className="mt-4 flex items-center justify-center gap-3">
            <motion.div
              animate={lowTime ? { scale: [1, 1.12, 1] } : { scale: 1 }}
              transition={lowTime ? { duration: 0.6, repeat: Infinity } : undefined}
              className={`text-4xl font-black tabular-nums rounded-3xl px-6 py-2 shadow-md ${
                lowTime ? 'bg-red-500 text-white' : 'bg-white border border-pink-200 text-pink-700'
              }`}
            >
              {fmtTime(timeLeft)}
            </motion.div>
            <div className="w-32 h-3 bg-pink-100 rounded-full overflow-hidden border border-pink-200">
              <motion.div
                className={`h-full rounded-full ${lowTime ? 'bg-red-500' : 'bg-pink-500'}`}
                animate={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
                transition={{ ease: 'linear' }}
              />
            </div>
          </div>

          {/* countdown overlay */}
          {phase === 'countdown' && (
            <div className="absolute inset-0 z-30 bg-white/85 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={countdown}
                  initial={{ scale: 0.3, opacity: 0, rotate: -12 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  exit={{ scale: 1.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                  className="text-7xl font-black text-pink-600"
                >
                  {countdown}
                </motion.div>
              </AnimatePresence>
              <p className="text-pink-700/70 font-semibold mt-2">
                {name(active)} — find all {DIFF_COUNT}!
              </p>
            </div>
          )}

          {/* paused overlay */}
          {paused && (
            <div className="absolute inset-0 z-40 bg-white/90 backdrop-blur rounded-3xl flex flex-col items-center justify-center">
              <Pause className="w-12 h-12 text-pink-400 mb-3" />
              <p className="text-pink-700 font-bold text-xl">Paused 🙈</p>
              <p className="text-pink-700/60 text-sm">Come back to the tab to keep peeking!</p>
            </div>
          )}
        </motion.div>
      )}

      {/* ---------- ROUND END ---------- */}
      {phase === 'roundEnd' && roundResult && (
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-12">
          <AnimatePresence>
            {roundResult.found === DIFF_COUNT && (
              <motion.div
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: [0.4, 1.4, 1] }}
                exit={{ opacity: 0 }}
                className="text-6xl mb-2"
              >
                🎉
              </motion.div>
            )}
          </AnimatePresence>
          <h2 className="text-4xl font-black text-pink-700 mb-2">
            {roundResult.found === DIFF_COUNT ? 'EVERY ONE! 🏆' : roundResult.found >= 4 ? 'SHARP EYES! 👀' : 'SO CLOSE! 💥'}
          </h2>
          <p className="text-pink-700/80 mb-6">
            {name(active)} spotted <b>{roundResult.found}</b> of {DIFF_COUNT} in {scene.icon} {scene.title}
            {roundResult.bestStreak >= 3 && <> · best streak <b>{roundResult.bestStreak} 🔥</b></>}
            {roundResult.wrong > 0 && <> · {roundResult.wrong} oops{roundResult.wrong > 1 ? 'es' : ''}</>}
          </p>
          <div className="grid grid-cols-2 gap-4 mb-8">
            {([1, 2] as const).map((pl) => (
              <div key={pl} className={`rounded-3xl p-6 border-2 shadow-sm ${pl === active ? 'bg-pink-100 border-pink-300' : 'bg-white border-pink-100'}`}>
                <p className="text-pink-700 font-bold text-lg truncate">{name(pl)}</p>
                <p className="text-4xl font-black text-pink-600 mt-1">{pl === 1 ? totals.p1 : totals.p2}</p>
                <p className="text-pink-700/60 text-xs mt-1">total found</p>
              </div>
            ))}
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={next} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 shadow-lg">
              <Play size={18} />
              {active === 1 ? `${p2}'s turn!` : `${p1}'s turn!`}
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl font-semibold">
              Back to Games
            </Link>
          </div>
        </motion.div>
      )}

      {/* ---------- MATCH END ---------- */}
      {phase === 'matchEnd' && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-12">
          <motion.div
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 14 }}
            className="inline-block mb-4"
          >
            {matchWinner === 0 ? (
              <Heart className="w-20 h-20 text-pink-400 mx-auto" fill="currentColor" />
            ) : (
              <Trophy className="w-20 h-20 text-amber-400 mx-auto" />
            )}
          </motion.div>
          <h2 className="text-4xl font-black text-pink-700 mb-2">
            {matchWinner === 0 ? "It's a Tie! 🧡" : `${name(matchWinner)} Wins!`}
          </h2>
          {matchWinner !== 0 && <Sparkles className="w-8 h-8 text-yellow-300 mx-auto mb-4" />}
          <div className="bg-pink-100 rounded-3xl p-8 mb-8 border border-pink-200 shadow-sm">
            <div className="text-6xl font-black text-pink-600">
              {totals.p1} — {totals.p2}
            </div>
            <p className="text-pink-700/80 mt-2">
              {p1} vs {p2} · {SCENES.length} scenes · {DIFF_COUNT * SCENES.length} differences in total
            </p>
            <p className="text-pink-700/70 mt-3 italic">
              {matchWinner === 0
                ? '"Two cozy hearts, one sharp gaze — perfectly in sync!"'
                : '"The difference-maker takes the crown of the cozy gaze!"'}
            </p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={startMatch} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 shadow-lg">
              <RotateCcw size={18} /> Rematch!
            </button>
            <button onClick={() => setPhase('idle')} className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl font-semibold">
              Change Names
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl font-semibold">
              More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
