'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Flame, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { celebrateWin } from '@/lib/winCelebrate';
import { PADS, GOAL, MAX_FRIES, LEVELS, SAFE_COMICS, FRY_COMICS } from './data';

type Phase = 'idle' | 'playing' | 'interlude' | 'won';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export default function DontFryPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [levelIdx, setLevelIdx] = useState(0);
  const [dove, setDove] = useState<0 | 1>(0);
  const [pos, setPos] = useState(0);
  const [safePad, setSafePad] = useState(1);
  const [fries, setFries] = useState(0);
  const [burst, setBurst] = useState<{ text: string; tone: 'safe' | 'fry' } | null>(null);
  const [justFried, setJustFried] = useState(false);
  const [landed, setLanded] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shake, setShake] = useState(0);

  const posRef = useRef(pos);
  const phaseRef = useRef(phase);
  const landedRef = useRef(false);
  const levelRef = useRef(levelIdx);
  const fryRef = useRef(fries);
  const doveRef = useRef(dove);

  // Render reads `landed`; timers and tap handlers read the ref mirror.
  const setLandedBoth = (value: boolean) => {
    landedRef.current = value;
    setLanded(value);
  };

  // Keep imperative mirrors in sync after render; timeouts and tap handlers
  // read these refs, but render itself must stay pure.
  useEffect(() => {
    posRef.current = pos;
    phaseRef.current = phase;
    levelRef.current = levelIdx;
    fryRef.current = fries;
    doveRef.current = dove;
  }, [pos, phase, levelIdx, fries, dove]);
  const burstTimer = useRef(0);
  const fryTimer = useRef(0);
  const fryLock = useRef(false);

  const level = LEVELS[levelIdx]!;

  const showBurst = (b: { text: string; tone: 'safe' | 'fry' }) => {
    window.clearTimeout(burstTimer.current);
    setBurst(b);
    burstTimer.current = window.setTimeout(() => setBurst(null), 1100);
  };

  const newAttempt = (d: 0 | 1, lv: number, resetFries: boolean) => {
    setDove(d);
    setLevelIdx(lv);
    setPos(0);
    setSafePad(pick(LEVELS[lv]!.safePads));
    if (resetFries) setFries(0);
    setCountdown(null);
    setJustFried(false);
    setLandedBoth(false);
    fryLock.current = false;
  };

  // Sizzle! One fry can only happen per attempt — fryLock guards double-fires
  // when a pending tap-timeout and the auto-miss-timeout overlap.
  const doFry = (comic?: string) => {
    if (fryLock.current || phaseRef.current !== 'playing') return;
    fryLock.current = true;
    setJustFried(true);
    setCountdown(null);
    setBurst({ text: comic ?? pick(FRY_COMICS), tone: 'fry' });
    setShake((s) => s + 1);
    const next = fryRef.current + 1;
    setFries(next);
    const d = doveRef.current;
    const lv = levelRef.current;
    fryTimer.current = window.setTimeout(() => {
      if (phaseRef.current !== 'playing') return;
      if (next >= MAX_FRIES) {
        // 3 frys total: the whole level restarts.
        newAttempt(0, lv, true);
        toast('Too crispy! The whole level restarts. 🐣', { icon: '🏠' });
        return;
      }
      if (d === 1) {
        // Dove 1 fried: back to the start, Dove 0 goes first.
        newAttempt(0, lv, false);
        toast('Sizzle! Back to the start — Dove 0 goes first. 😵', { icon: '🍳' });
        return;
      }
      newAttempt(0, lv, false);
      toast(`${next} of ${MAX_FRIES} frys used. Try the timing!`, { icon: '🔥' });
    }, 1000);
  };

  // Ticker: the dove hops one pad forward on a steady bounce.
  useEffect(() => {
    if (phase !== 'playing' || countdown !== null || justFried) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setPos((p) => Math.min(p + 1, GOAL));
    }, level.tickMs);
    return () => window.clearInterval(id);
  }, [phase, countdown, justFried, level.tickMs]);

  // Dove blew through the goal without landing on the safe pad -> auto-fry.
  // Safe landings set landedRef before pos reaches GOAL, so only real misses fire.
  useEffect(() => {
    if (phase !== 'playing' || pos !== GOAL || landedRef.current || justFried) return;
    const t = window.setTimeout(() => doFry('MISSED! 😳'), 300);
    return () => window.clearTimeout(t);
  }, [phase, pos, justFried]);

  // Big silly 3-2-1 when the dove lands safely at the goal.
  useEffect(() => {
    if (phase !== 'playing' || pos !== GOAL || !landedRef.current || justFried) return;
    setCountdown(3);
    const id = window.setInterval(() => {
      setCountdown((c) => (c === null || c <= 1 ? null : c - 1));
    }, 800);
    return () => window.clearInterval(id);
  }, [phase, pos, justFried]);

  // Countdown finished -> advance: next dove, next level, or win.
  useEffect(() => {
    if (phase !== 'playing' || countdown !== null || !landedRef.current) return;
    setLandedBoth(false);
    if (dove === 0) {
      newAttempt(1, levelIdx, false);
      toast(`${p2} is up! Both doves must cross. 🐣`, { icon: '🕊️' });
    } else if (levelIdx === LEVELS.length - 1) {
      setPhase('won');
      celebrateWin('Both doves landed — the kitchen survived!');
    } else {
      toast(`Level ${level.id} cleared — ${LEVELS[levelIdx + 1]!.name} incoming! 🔥`, { icon: '🍳' });
      setPhase('interlude');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, phase]);

  const jump = () => {
    if (phase !== 'playing' || countdown !== null || justFried) return;
    if (posRef.current >= GOAL || landedRef.current) return; // already saved — let it auto-advance
    const overSafe = posRef.current === safePad;
    setPos((p) => Math.min(p + 1, GOAL)); // the hop itself
    if (overSafe) {
      setLandedBoth(true);
      showBurst({ text: pick(SAFE_COMICS), tone: 'safe' });
    } else {
      window.setTimeout(doFry, 420); // let the hop land visually before the sizzle
    }
  };

  const resetAll = () => {
    newAttempt(0, 0, true);
    setPhase('playing');
    toast('New floor, new fates. Go! 🕊️', { icon: '🍓' });
  };

  const startGame = () => {
    newAttempt(0, 0, true);
    setPhase('playing');
  };

  const currentName = dove === 0 ? p1 : p2;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-20">
          <div className="flex justify-center gap-3 mb-6 text-4xl">
            {['🕊️', '🐣'].map((d, i) => (
              <motion.div key={i} animate={{ y: [0, -10, 0] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.3 }}>
                {d}
              </motion.div>
            ))}
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Don&apos;t Fry the Doves</h1>
          <p className="text-pink-700/80 mb-3 text-lg">
            Two doves. One very hot kitchen floor. Your dove bounces across the pads all by itself — tap{' '}
            <span className="font-bold">JUMP</span> the moment it&apos;s on the 💖 safe pad. Tap anywhere else and SIZZLE.
          </p>
          <p className="text-pink-700/70 mb-8 text-sm">
            3 sizzling levels, {MAX_FRIES} frys total per level. Both doves must cross. No burnt birds allowed. 🐣
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Dove 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Dove 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <motion.button
            onClick={startGame}
            whileTap={{ scale: 0.94 }}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Play size={20} /> Hop In
          </motion.button>
        </motion.div>
      )}

      {phase === 'playing' && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center">
          <div className="flex justify-between items-center mb-4">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">
              Level {level.id}: {level.name}
            </span>
            <span className="flex items-center gap-1 text-pink-700/80 bg-white border border-pink-200 px-3 py-2 rounded-full shadow-sm">
              <Flame size={16} className="text-orange-500" />
              {Array.from({ length: MAX_FRIES }, (_, i) => (
                <span key={i} className={i < fries ? 'opacity-100' : 'opacity-25'}>{i < fries ? '🔥' : '·'}</span>
              ))}
            </span>
          </div>

          {/* Dove cards — who&apos;s up */}
          <div className="flex justify-center gap-4 mb-3">
            {([0, 1] as const).map((d) => {
              const name = d === 0 ? p1 : p2;
              const active = dove === d && !justFried;
              const fried = dove === d && justFried;
              return (
                <motion.div
                  key={d}
                  animate={fried ? { rotate: [0, -6, 6, -4, 4, 0] } : active ? { scale: [1, 1.05, 1] } : {}}
                  transition={active ? { duration: 0.7, repeat: Infinity } : { duration: 0.4 }}
                  className={`w-28 rounded-2xl border-2 px-3 py-2 shadow-sm ${fried ? 'border-orange-300 bg-orange-100' : active ? 'border-pink-400 bg-pink-100' : 'border-pink-200 bg-white'}`}
                >
                  <div className="text-3xl mb-1">{d === 0 ? '🕊️' : '🐣'}</div>
                  <div className="text-pink-700 font-semibold text-sm truncate">{name}</div>
                  <div className="text-pink-700/60 text-xs">{fried ? 'CRISPY 😵' : active ? 'HOPPING!' : 'waiting...'}</div>
                </motion.div>
              );
            })}
          </div>

          <motion.div key={shake} animate={shake ? { x: [0, -8, 8, -6, 6, 0] } : {}} transition={{ duration: 0.4 }} className="select-none">
            {/* Pad strip */}
            <div className="relative bg-white border-2 border-pink-200 rounded-3xl p-4 shadow-sm mb-4">
              <div className="flex justify-between items-center gap-1.5">
                {Array.from({ length: PADS }, (_, i) => {
                  const atPos = i === pos;
                  const isSafe = i === safePad && !countdown && !justFried && !landed;
                  return (
                    <motion.div
                      key={i}
                      animate={isSafe ? { scale: [1, 1.18, 1] } : justFried && atPos ? { scale: [1, 1.2, 1] } : {}}
                      transition={{ duration: 0.45, repeat: isSafe ? Infinity : 0 }}
                      className={`flex-1 aspect-square rounded-2xl flex items-center justify-center text-lg md:text-2xl border-2 ${
                        i === GOAL
                          ? 'border-pink-400 bg-pink-100'
                          : isSafe
                            ? 'border-pink-400 bg-pink-200 shadow-md'
                            : 'border-pink-200 bg-white'
                      }`}
                    >
                      {atPos ? (justFried ? '💀' : landed ? (countdown !== null ? '✨' : dove === 0 ? '🕊️' : '🐣') : dove === 0 ? '🕊️' : '🐣') : i === GOAL ? '🏁' : isSafe ? '💖' : '🔥'}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>

          {/* Comic text burst */}
          <div className="h-14 flex items-center justify-center">
            <AnimatePresence>
              {burst && (
                <motion.div
                  key={`${burst.text}-${burst.tone}`}
                  initial={{ opacity: 0, scale: 0.3, rotate: -8 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 1.6 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                  className={`text-4xl font-black ${burst.tone === 'safe' ? 'text-pink-600' : 'text-orange-500'}`}
                >
                  {burst.text}
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {countdown !== null && !justFried && (
                <motion.div
                  key={`cd-${countdown}`}
                  initial={{ scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 1.8, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                  className="text-5xl font-black text-pink-600"
                >
                  {countdown}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.button
            onClick={jump}
            disabled={countdown !== null || justFried}
            whileTap={{ scale: 0.92 }}
            className="px-10 py-5 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-3xl text-2xl font-black shadow-lg disabled:opacity-40"
          >
            JUMP!
          </motion.button>
          <p className="text-pink-700/60 mt-3 text-sm">
            {currentName}&apos;s dove taps when it&apos;s on the 💖 pad. {level.tagline}
          </p>
        </motion.div>
      )}

      {phase === 'interlude' && (
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-20">
          <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 0.9, repeat: Infinity }} className="text-7xl mb-6">
            {dove === 0 ? '🕊️' : '🐣'}
          </motion.div>
          <h2 className="text-4xl font-bold text-pink-700 mb-2">{p2} is safe!</h2>
          <p className="text-pink-700/80 mb-4">Level {level.id} cleared with {fries} fry{fries === 1 ? '' : 's'}.</p>
          <div className="bg-white border border-pink-200 rounded-3xl p-6 mb-8 shadow-sm">
            <div className="text-3xl mb-2">🍳</div>
            <p className="text-pink-700 font-semibold">Next up: {LEVELS[levelIdx + 1]!.name}</p>
            <p className="text-pink-700/70 text-sm">{LEVELS[levelIdx + 1]!.tagline}</p>
          </div>
          <motion.button
            onClick={() => { newAttempt(0, levelIdx + 1, true); setPhase('playing'); }}
            whileTap={{ scale: 0.94 }}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Play size={20} /> Next Level
          </motion.button>
        </motion.div>
      )}

      {phase === 'won' && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-16">
          <motion.div animate={{ y: [0, -14, 0], rotate: [0, 6, -6, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>
            <Trophy className="w-24 h-24 text-amber-400 mx-auto mb-4" fill="currentColor" />
          </motion.div>
          <h2 className="text-4xl font-bold text-pink-700 mb-2">{p1} + {p2} cleared the kitchen!</h2>
          <Sparkles className="w-8 h-8 text-yellow-300 mx-auto mb-4" />
          <div className="bg-pink-100 rounded-3xl p-8 mb-8 border border-pink-200 shadow-sm">
            <div className="text-6xl font-bold text-pink-600">🏆</div>
            <p className="text-pink-700/80 mt-2">Not a single fry zone won. Two doves, zero sizzle.</p>
            <p className="text-pink-700/80 mt-1 italic">&ldquo;Love is a slow dance on a hot kitchen floor — timing is everything.&rdquo;</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={resetAll} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 shadow-lg">
              <RotateCcw size={18} /> Rematch
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl shadow-sm">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
