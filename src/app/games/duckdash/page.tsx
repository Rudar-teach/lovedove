'use client';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';
import {
  HIT_WORDS,
  LEVELS,
  OBSTACLE_EMOJI,
  PASS_WORDS,
  pickWord,
} from './data';

type Screen = 'idle' | 'countdown' | 'run' | 'levelbreak' | 'handoff' | 'finished';
type PlayerResult = { misses: number; timeMs: number };

/** Mutable per-level run state (updated by the rAF loop, read at render time). */
interface RunState {
  progress: number;
  lane: 0 | 1 | 2;
  combo: number;
  misses: number;
  timeMs: number;
  graceUntil: number;
  hit: Set<number>;
  passed: Set<number>;
  wiggleKey: number;
  paused: boolean;
  lastTs: number; // 0 = recompute on next frame
}

/** Immutable snapshot of RunState for rendering; the rAF loop owns the ref. */
interface RunView {
  progress: number;
  lane: 0 | 1 | 2;
  combo: number;
  misses: number;
  timeMs: number;
  graceUntil: number;
  hit: Set<number>;
  passed: Set<number>;
  wiggleKey: number;
}

const snapshotRun = (run: RunState): RunView => ({
  progress: run.progress,
  lane: run.lane,
  combo: run.combo,
  misses: run.misses,
  timeMs: run.timeMs,
  graceUntil: run.graceUntil,
  hit: new Set(run.hit),
  passed: new Set(run.passed),
  wiggleKey: run.wiggleKey,
});

const HIT_WIN = 3.2;
const DUCK_X = 18; // % — screen x where the duckling hovers
const K = 0.87; // dist-to-screen scale

const newRun = (carryCombo: number): RunState => ({
  progress: 0,
  lane: 1,
  combo: carryCombo,
  misses: 0,
  timeMs: 0,
  graceUntil: 0,
  hit: new Set(),
  passed: new Set(),
  wiggleKey: 0,
  paused: false,
  lastTs: 0,
});

interface Burst {
  id: number;
  text: string;
  kind: 'hit' | 'pass';
  x: number;
  lane: number;
}

export default function DuckDashPage() {
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [playerIdx, setPlayerIdx] = useState<0 | 1>(0);
  const [levelIdx, setLevelIdx] = useState(0);
  const [cd, setCd] = useState(3);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [paused, setPaused] = useState(false);
  const [results, setResults] = useState<[PlayerResult | null, PlayerResult | null]>([null, null]);
  const [runView, setRunView] = useState<RunView>(() => snapshotRun(newRun(0)));

  const g = useRef<RunState>(newRun(0));
  const carryCombo = useRef(0);
  const missTotal = useRef(0);
  const timeTotal = useRef(0);
  const burstId = useRef(0);
  const timeouts = useRef<number[]>([]);

  const names: [string, string] = [p1.trim() || 'Player 1', p2.trim() || 'Player 2'];
  const playerName = names[playerIdx];
  const level = LEVELS[levelIdx];

  const clearTimers = () => {
    timeouts.current.forEach((t) => window.clearTimeout(t));
    timeouts.current = [];
  };
  useEffect(() => () => clearTimers(), []);

  const addBurst = (kind: 'hit' | 'pass') => {
    const gg = g.current;
    const text = pickWord(kind === 'hit' ? HIT_WORDS : PASS_WORDS);
    const id = ++burstId.current;
    setBursts((prev) => [
      ...prev.slice(-2),
      { id, text, kind, x: DUCK_X, lane: gg.lane },
    ]);
    const t = window.setTimeout(
      () => setBursts((prev) => prev.filter((b) => b.id !== id)),
      900,
    );
    timeouts.current.push(t);
  };

  /** Move the duckling one lane up (-1) or down (+1) with a wiggle. */
  const moveLane = useCallback(
    (dir: -1 | 1) => {
      const gg = g.current;
      if (gg.paused) return;
      const next = Math.min(2, Math.max(0, gg.lane + dir)) as 0 | 1 | 2;
      if (next === gg.lane) return;
      gg.lane = next;
      gg.wiggleKey++;
      setRunView(snapshotRun(gg));
    },
    [],
  );

  const togglePause = useCallback(() => {
    const gg = g.current;
    const p = !gg.paused;
    gg.paused = p;
    if (!p) gg.lastTs = 0;
    setPaused(p);
  }, []);

  /* ---------- player / level lifecycle ---------- */

  const startPlayer = (who: 0 | 1) => {
    clearTimers();
    carryCombo.current = 0;
    missTotal.current = 0;
    timeTotal.current = 0;
    g.current = newRun(0);
    setRunView(snapshotRun(g.current));
    setPlayerIdx(who);
    setLevelIdx(0);
    setBursts([]);
    setPaused(false);
    setScreen('countdown');
  };

  const startNextLevel = (idx: number) => {
    g.current = newRun(carryCombo.current);
    setRunView(snapshotRun(g.current));
    setLevelIdx(idx);
    setPaused(false);
    setBursts([]);
    setScreen('countdown');
  };

  const finishLevel = () => {
    const gg = g.current;
    carryCombo.current = gg.combo;
    missTotal.current += gg.misses;
    timeTotal.current += gg.timeMs;
    if (levelIdx < LEVELS.length - 1) {
      setScreen('levelbreak');
      return;
    }
    const result: PlayerResult = { misses: missTotal.current, timeMs: timeTotal.current };
    setResults((prev) => {
      const next: [PlayerResult | null, PlayerResult | null] = [...prev];
      next[playerIdx] = result;
      return next;
    });
    if (playerIdx === 0) {
      setScreen('handoff');
    } else {
      const a = results[0];
      const b = result;
      let msg: string;
      if (a && (a.misses < b.misses || (a.misses === b.misses && a.timeMs <= b.timeMs))) {
        msg = `🦆 ${names[0]} is the MVP!`;
      } else {
        msg = `🦆 ${names[1]} is the MVP!`;
      }
      if (a && a.misses === b.misses && Math.abs(a.timeMs - b.timeMs) < 250) {
        msg = 'Dead-heat splashes! Two MVPs 💞';
      }
      setScreen('finished');
      celebrateWin(msg);
    }
  };

  /* ---------- countdown ---------- */

  useEffect(() => {
    if (screen !== 'countdown') return;
    setCd(3);
    const seq: Array<[number, () => void]> = [
      [650, () => setCd(2)],
      [1300, () => setCd(1)],
      [1950, () => setCd(0)],
      [2550, () => setScreen('run')],
    ];
    seq.forEach(([ms, fn]) => {
      const t = window.setTimeout(fn, ms);
      timeouts.current.push(t);
    });
    return () => {
      timeouts.current.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, levelIdx, playerIdx]);

  /* ---------- level break ---------- */

  useEffect(() => {
    if (screen !== 'levelbreak') return;
    const t = window.setTimeout(() => startNextLevel(levelIdx + 1), 1500);
    timeouts.current.push(t);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, levelIdx]);

  /* ---------- keyboard + visibility ---------- */

  useEffect(() => {
    if (screen !== 'run') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        moveLane(1);
      } else if (e.key === 'Escape') {
        togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    const onVis = () => {
      if (document.hidden) {
        g.current.paused = true;
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [screen, moveLane, togglePause]);

  /* ---------- the tiny real-time loop ---------- */

  useEffect(() => {
    if (screen !== 'run') return;
    let raf = 0;
    const step = (ts: number) => {
      const gg = g.current;
      if (gg.lastTs === 0) gg.lastTs = ts;
      const dt = Math.min(ts - gg.lastTs, 50) / 1000;
      gg.lastTs = ts;
      if (!gg.paused) {
        gg.progress = Math.min(100, gg.progress + level.speed * dt);
        gg.timeMs += dt * 1000;
        const obstacles = level.obstacles;
        for (let i = 0; i < obstacles.length; i++) {
          const o = obstacles[i];
          if (gg.hit.has(i)) continue;
          const rel = o.dist - gg.progress;
          if (
            rel <= HIT_WIN &&
            rel >= -HIT_WIN &&
            o.lane === gg.lane &&
            gg.timeMs >= gg.graceUntil
          ) {
            gg.hit.add(i);
            // swallow the whole same-lane cluster under the splash
            for (let j = 0; j < obstacles.length; j++) {
              if (
                j !== i &&
                !gg.hit.has(j) &&
                obstacles[j].lane === o.lane &&
                Math.abs(obstacles[j].dist - o.dist) < HIT_WIN * 2
              ) {
                gg.hit.add(j);
              }
            }
            gg.misses++;
            gg.combo = 0;
            gg.graceUntil = gg.timeMs + 550;
            addBurst('hit');
          } else if (rel < -HIT_WIN && !gg.passed.has(i)) {
            gg.passed.add(i);
            gg.combo++;
            if (gg.combo % 2 === 0) addBurst('pass');
          }
        }
        if (gg.progress >= 100) {
          finishLevel();
          return;
        }
      }
      setRunView(snapshotRun(gg));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  /* ---------- winner math ---------- */

  const winner: 0 | 1 | undefined = (() => {
    const a = results[0];
    const b = results[1];
    if (!a || !b) return undefined;
    if (a.misses !== b.misses) return a.misses < b.misses ? 0 : 1;
    return a.timeMs <= b.timeMs ? 0 : 1;
  })();
  const isTie =
    winner !== undefined &&
    results[0] !== null &&
    results[1] !== null &&
    results[0]!.misses === results[1]!.misses &&
    Math.abs(results[0]!.timeMs - results[1]!.timeMs) < 250;

  const fmtTime = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

  /* ---------- track taps ---------- */

  const onTrackPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    moveLane(e.clientY < rect.top + rect.height / 2 ? -1 : 1);
  };

  const laneTop = (l: number) => `${l * (100 / 3) + 100 / 6}%`;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {/* shared keyframes for the stream */}
      <style>{`
        @keyframes dd-flow { from { transform: translateX(0); } to { transform: translateX(-48px); } }
      `}</style>

      {/* ---------------- IDLE ---------------- */}
      {screen === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-14">
          <div className="relative h-28 mb-6 overflow-hidden rounded-3xl bg-sky-100 border-2 border-sky-200 shadow-inner">
            {[0, 1, 2].map((l) => (
              <div key={l} className="absolute left-0 right-0 border-t border-dashed border-sky-200" style={{ top: laneTop(l) }} />
            ))}
            <div className="absolute text-4xl" style={{ left: `${DUCK_X}%`, top: laneTop(1), transform: 'translate(-50%,-50%)' }}>
              <motion.span animate={{ rotate: [0, -10, 10, 0], y: [0, -4, 0] }} transition={{ duration: 0.9, repeat: Infinity }}>
                <span style={{ display: 'inline-block', transform: 'scaleX(-1)' }}>🦆</span>
              </motion.span>
            </div>
            {(['leaf', 'cap', 'fish'] as const).map((k, i) => (
              <motion.span
                key={k}
                initial={{ x: 0 }}
                animate={{ x: 340 }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'linear', delay: i * 1.4 }}
                className="absolute text-2xl"
                style={{ left: -40, top: laneTop((i * 2 + 1) % 3) }}
              >
                {OBSTACLE_EMOJI[k]}
              </motion.span>
            ))}
            <div className="absolute right-2 text-3xl" style={{ top: '50%', transform: 'translateY(-50%)' }}>🪺</div>
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Duckling Dash</h1>
          <p className="text-pink-700/80 mb-2 text-lg">
            Steer your duckling down the stream, dodge the bloopery bits, and reach the nest first!
          </p>
          <p className="text-sm text-pink-500/80 mb-8">
            4 handcrafted levels, pass-and-play. Fewer splats wins — on a tie, the faster duckling takes it.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={() => startPlayer(0)} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg">
            <Play size={20} /> Start the Dash
          </button>
          <p className="mt-4 text-xs text-gray-400">Arrow keys / W S, tap the top or bottom of the stream, or use the big buttons.</p>
        </motion.div>
      )}

      {/* ---------------- GAME SHELL (countdown / run / levelbreak / handoff / finished) ---------------- */}
      {(screen === 'countdown' || screen === 'run' || screen === 'levelbreak') && (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto">
          {/* HUD */}
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full text-sm shadow-sm">
              Level {levelIdx + 1}/{LEVELS.length} · {level.name}
            </span>
            <span className={`px-4 py-2 rounded-full text-sm font-semibold text-white shadow-md ${playerIdx === 0 ? 'bg-pink-500' : 'bg-rose-500'}`}>
              {playerName}&apos;s run
            </span>
            <button
              onClick={togglePause}
              disabled={screen !== 'run'}
              className="w-10 h-10 rounded-full bg-white border border-pink-200 text-pink-500 shadow-sm flex items-center justify-center hover:border-pink-400 disabled:opacity-40"
              aria-label={paused ? 'Resume' : 'Pause'}
            >
              <Pause size={18} />
            </button>
          </div>

          {/* progress + stats strip */}
          <div className="flex items-center gap-3 mb-3 text-sm">
            <div className="flex-1 h-3 rounded-full bg-sky-100 border border-sky-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-pink-400 to-rose-400 rounded-full transition-[width] duration-100"
                style={{ width: `${runView.progress}%` }}
              />
            </div>
            <span className="bg-white border border-pink-200 px-3 py-1 rounded-full text-pink-700 shadow-sm tabular-nums">
              ⏱ {(runView.timeMs / 1000).toFixed(1)}s
            </span>
            <span className="bg-white border border-pink-200 px-3 py-1 rounded-full text-pink-700 shadow-sm">
              💦 {runView.misses}
            </span>
            <AnimatePresence>
              {runView.combo >= 2 && (
                <motion.span
                  key={runView.combo}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, rotate: [0, -8, 8, 0] }}
                  exit={{ scale: 0, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 400 }}
                  className="bg-gradient-to-r from-amber-400 to-orange-400 text-white px-3 py-1 rounded-full font-bold shadow-md flex items-center gap-1"
                >
                  <Zap size={12} /> x{runView.combo}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          {/* THE STREAM */}
          <div
            className="relative h-64 rounded-3xl bg-sky-100 border-2 border-sky-300 shadow-lg overflow-hidden select-none touch-none"
            onPointerDown={onTrackPointer}
          >
            {/* flowing water stripes */}
            {[0, 1, 2].map((l) => (
              <div key={l} className="absolute left-0 right-0 overflow-hidden" style={{ top: `${l * 33.333}%`, height: '33.333%' }}>
                <div
                  className="h-full w-[calc(100%+48px)]"
                  style={{
                    background: l === 1 ? 'rgba(125, 211, 252, 0.35)' : 'rgba(56, 189, 248, 0.18)',
                    animation: 'dd-flow 1.1s linear infinite',
                  }}
                />
                <div className="absolute left-0 right-0 border-t border-dashed border-sky-300/60" />
              </div>
            ))}

            {/* nest, approaching as the duckling advances */}
            <div
              className="absolute z-[5] pointer-events-none text-4xl"
              style={{
                left: `${DUCK_X + (100 - runView.progress) * K}%`,
                top: '50%',
                transform: 'translate(-50%,-50%)',
              }}
            >
              <motion.span
                initial={false}
                animate={{ scale: runView.progress > 85 ? [1, 1.25, 1] : 1 }}
                transition={{ duration: 0.6, repeat: runView.progress > 85 ? Infinity : 0 }}
                className="inline-block"
              >
                🪺
              </motion.span>
            </div>

            {/* obstacles scrolling past */}
            {level.obstacles.map((o, i) => {
              const rel = o.dist - runView.progress;
              if (isOffscreen(rel) || runView.hit.has(i)) return null;
              return (
                <div
                  key={`${playerIdx}-${levelIdx}-${i}`}
                  className="absolute text-2xl"
                  style={{
                    left: `${DUCK_X + rel * K}%`,
                    top: laneTop(o.lane),
                    transform: 'translate(-50%,-50%)',
                    filter: runView.passed.has(i) ? 'opacity(0.4)' : undefined,
                  }}
                >
                  <motion.span
                    animate={{
                      rotate:
                        o.kind === 'leaf' ? [0, 18, -18, 0]
                        : o.kind === 'fish' ? [0, 12, -12, 0]
                        : 0,
                    }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  >
                    {OBSTACLE_EMOJI[o.kind]}
                  </motion.span>
                </div>
              );
            })}

            {/* comic bursts */}
            <AnimatePresence>
              {bursts.map((b) => (
                <motion.div
                  key={b.id}
                  initial={{ scale: 0, rotate: -12, opacity: 0 }}
                  animate={{ scale: [0.4, 1.25, 1], rotate: b.kind === 'hit' ? -14 : 10, opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 15, duration: 0.45 }}
                  className="absolute z-10 font-black text-lg pointer-events-none"
                  style={{ left: `${b.x}%`, top: laneTop(b.lane) }}
                >
                  <div style={{ transform: 'translate(-50%,-100%)' }}>
                    {b.kind === 'hit' ? '💦 ' : ''}
                    <span className={b.kind === 'hit' ? 'text-rose-500' : 'text-sky-600'}>{b.text}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* the duckling */}
            <div
              className="absolute z-10"
              style={{
                left: `${DUCK_X}%`,
                top: laneTop(runView.lane),
                transform: 'translate(-50%,-50%)',
                opacity: runView.timeMs < runView.graceUntil ? 0.55 : 1,
              }}
            >
              <motion.div
                key={`${playerIdx}-${levelIdx}-${runView.wiggleKey}`}
                initial={{ scale: 1, rotate: -14 }}
                animate={{ scale: [1, 0.8, 1.1, 1], rotate: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 12 }}
              >
                <span className="block text-4xl drop-shadow-sm" style={{ transform: 'scaleX(-1)' }}>
                  🦆
                </span>
                <span
                  className={`block mt-1 text-[10px] font-bold text-white rounded-full px-2 py-0.5 shadow ${playerIdx === 0 ? 'bg-pink-500' : 'bg-rose-500'}`}
                >
                  {playerName.slice(0, 10)}
                </span>
              </motion.div>
            </div>

            {/* countdown overlay */}
            {screen === 'countdown' && (
              <div className="absolute inset-0 z-20 bg-white/70 flex flex-col items-center justify-center gap-2">
                <span className="text-sm font-bold text-pink-500 uppercase tracking-widest">
                  Level {levelIdx + 1} — {level.name}
                </span>
                <AnimatePresence mode="popLayout">
                  <motion.div
                    key={cd}
                    initial={{ scale: 1.8, opacity: 0, rotate: -12 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    className={cd === 0 ? 'text-6xl font-black text-rose-500' : 'text-8xl font-black text-pink-600'}
                  >
                    {cd === 0 ? 'DASH!' : cd}
                  </motion.div>
                </AnimatePresence>
                <span className="text-xs text-gray-500">Tap top or bottom of the stream to swim up / down</span>
              </div>
            )}

            {/* paused overlay */}
            {paused && screen === 'run' && (
              <button
                onClick={() => {
                  g.current.paused = false;
                  g.current.lastTs = 0;
                  setPaused(false);
                }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/80"
              >
                <motion.span animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.2, repeat: Infinity }} className="text-4xl mb-2">
                  ⏸️
                </motion.span>
                <span className="font-bold text-pink-700">Paused — tap to dive back in</span>
              </button>
            )}

            {/* level break splash */}
            {screen === 'levelbreak' && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-sky-400/30">
                <motion.div
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                  className="bg-white rounded-3xl border-2 border-pink-200 shadow-xl px-8 py-5 text-center"
                >
                  <div className="text-4xl mb-1">💦</div>
                  <div className="text-xl font-black text-pink-700">Level {levelIdx + 1} splashed through!</div>
                  {levelIdx + 1 < LEVELS.length && (
                    <div className="text-sm text-pink-500 font-semibold mt-1">
                      Next: {LEVELS[levelIdx + 1].name} — hold your beak tight!
                    </div>
                  )}
                </motion.div>
              </div>
            )}
          </div>

          {/* lane buttons */}
          <div className="flex items-center justify-center gap-4 mt-4">
            <motion.button
              whileTap={{ scale: 0.88, rotate: -4 }}
              onClick={() => moveLane(-1)}
              disabled={screen !== 'run' || paused}
              className="flex items-center gap-1 px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl font-semibold shadow-sm disabled:opacity-40"
            >
              <ChevronUp size={20} /> Up
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.88, rotate: 4 }}
              onClick={() => moveLane(1)}
              disabled={screen !== 'run' || paused}
              className="flex items-center gap-1 px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl font-semibold shadow-sm disabled:opacity-40"
            >
              <ChevronDown size={20} /> Down
            </motion.button>
          </div>
          <p className="text-center text-xs text-gray-400 mt-3">W / S or ↑ / ↓ also swim · Esc pauses</p>
        </motion.div>
      )}

      {/* ---------------- HANDOFF ---------------- */}
      {screen === 'handoff' && results[0] && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center">
          <div className="bg-white rounded-3xl p-8 shadow-lg border-2 border-pink-200">
            <div className="text-5xl mb-3">🦆</div>
            <h2 className="text-3xl font-bold text-pink-700 mb-2">{names[0]} splashed through!</h2>
            <div className="flex justify-center gap-3 mb-6 text-sm">
              <span className="bg-sky-100 border border-sky-200 text-sky-700 px-4 py-2 rounded-full font-semibold">
                💦 {results[0].misses} splat{results[0].misses === 1 ? '' : 's'}
              </span>
              <span className="bg-sky-100 border border-sky-200 text-sky-700 px-4 py-2 rounded-full font-semibold">
                ⏱ {fmtTime(results[0].timeMs)}
              </span>
            </div>
            <p className="text-pink-700/80 mb-6">Now hand the screen over — same four levels, same stream.</p>
            <button
              onClick={() => startPlayer(1)}
              className="px-8 py-4 bg-gradient-to-r from-rose-500 to-pink-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
            >
              <Play size={20} /> I&apos;m {names[1]} — start my run!
            </button>
          </div>
        </motion.div>
      )}

      {/* ---------------- FINISHED ---------------- */}
      {screen === 'finished' && results[0] && results[1] && (
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }} className="max-w-2xl mx-auto text-center mt-10">
          <motion.div
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 14, delay: 0.15 }}
            className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-amber-300 to-orange-400 border-4 border-white shadow-xl flex items-center justify-center mb-4"
          >
            {isTie ? (
              <span className="text-4xl">💞</span>
            ) : (
              <Trophy className="w-12 h-12 text-white" />
            )}
          </motion.div>
          <h2 className="text-4xl font-bold text-pink-700 mb-2">
            {isTie ? "It's a Splash Tie!" : `${names[winner!]} wins the Dash!`}
          </h2>
          <p className="text-pink-700/80 mb-8">
            {isTie
              ? 'Same splats, same heartbeat — split the nest and the bragging rights.'
              : winner === 0
                ? `${names[1]} was brave for a second, but ${names[0]} reached the nest first.`
                : `${names[0]} was brave for a second, but ${names[1]} reached the nest first.`}
          </p>

          <div className="grid grid-cols-2 gap-4 mb-8">
            {([0, 1] as const).map((i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.15, type: 'spring', stiffness: 220 }}
                className={`rounded-3xl p-6 border-2 shadow-sm ${
                  winner === i && !isTie
                    ? 'bg-amber-50 border-amber-300'
                    : i === 0
                      ? 'bg-pink-50 border-pink-200'
                      : 'bg-rose-50 border-rose-200'
                }`}
              >
                <div className="text-3xl mb-1">{winner === i && !isTie ? '👑' : i === 0 ? '🩷' : '🩷'}</div>
                <div className="font-bold text-pink-700 mb-3">{names[i]}</div>
                <div className="text-sm text-pink-700/70 space-y-1 text-left">
                  <div className="flex justify-between">
                    <span>💦 Splat{results[i]!.misses === 1 ? '' : 's'}</span>
                    <span className="font-semibold">{results[i]!.misses}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>⏱ Time</span>
                    <span className="font-semibold">{fmtTime(results[i]!.timeMs)}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={() => startPlayer(0)} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 shadow-md">
              <RotateCcw size={18} /> Rematch
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl shadow-sm flex items-center gap-2">
              <Sparkles size={18} /> More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}

/** Hide obstacles that are off-screen on either side of the view. */
function isOffscreen(rel: number): boolean {
  return DUCK_X + rel * K < -6 || DUCK_X + rel * K > 106;
}
