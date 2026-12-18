'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, type Transition } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { celebrateWin } from '@/lib/winCelebrate';
import {
  TURN_SECONDS,
  MET_PERIOD,
  GRAVITY,
  BALL_START_X,
  BALL_START_Y,
  VX_BASE,
  VX_PER,
  VY_BASE,
  VY_PER,
  RIM_Y,
  LANDING_Y,
  SWISH_DIST,
  MAKE_DIST,
  CLOSE_DIST,
  SWISH_POINTS,
  MAKE_POINTS,
  MAX_COMBO_MULT,
  HOOP_CX,
  HOOP_AMP,
  HOOP_BASE_FREQ,
  HOOP_FREQ_PER_SCORE,
  HOOP_MAX_FREQ,
  SWEET_MIN,
  SWEET_MAX,
  LAUNCH_WORDS,
  SWISH_WORDS,
  MAKE_WORDS,
  CLOSE_WORDS,
  MISS_WORDS,
  pick,
} from './data';

type Phase = 'idle' | 'countdown' | 'playing' | 'finished';

interface BallState {
  x: number;
  y: number;
  rot: number;
}

interface BallSim {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  active: boolean;
  resolved: boolean;
  counted: boolean;
}

interface Burst {
  id: number;
  text: string;
  x: number;
  particles: { dx: number; dy: number }[];
}

const spring: Transition = { type: 'spring', stiffness: 400, damping: 20 };

function freshBall(): BallSim {
  return {
    x: BALL_START_X,
    y: BALL_START_Y,
    vx: 0,
    vy: 0,
    rot: 0,
    spin: 0,
    active: false,
    resolved: false,
    counted: false,
  };
}

export default function HoopBattlePage() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [turn, setTurn] = useState<0 | 1>(0);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TURN_SECONDS);
  const [count, setCount] = useState(3);
  const [ball, setBall] = useState<BallState>({ x: BALL_START_X, y: BALL_START_Y, rot: 0 });
  const [meter, setMeter] = useState(0);
  const [hoopX, setHoopX] = useState(HOOP_CX);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [shooter, setShooter] = useState(false);

  const ballSimRef = useRef<BallSim>(freshBall());
  const meterRef = useRef(0);
  const hoopXRef = useRef(HOOP_CX);
  const tRef = useRef(0);
  const scoreRef = useRef<[number, number]>([0, 0]);
  const streakRef = useRef(0);
  const turnRef = useRef<0 | 1>(0);
  const burstIdRef = useRef(0);

  const namesRef = useRef<[string, string]>([p1, p2]);
  const names: [string, string] = [p1.trim() || 'Player 1', p2.trim() || 'Player 2'];
  useEffect(() => {
    namesRef.current = names;
  }, [names]);

  const spawnBurst = useCallback((text: string, particles: number) => {
    const id = burstIdRef.current++;
    const parts = Array.from({ length: particles }, (_, i) => {
      const a = (i / particles) * Math.PI * 2 + Math.random() * 0.8;
      const d = 34 + Math.random() * 34;
      return { dx: Math.cos(a) * d, dy: Math.sin(a) * d - 14 };
    });
    setBursts((b) => [...b.slice(-2), { id, text, x: hoopXRef.current, particles: parts }]);
    window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 950);
  }, []);

  // Keep scoreRef in sync for the physics loop / winner check (side-effect-free).
  useEffect(() => {
    scoreRef.current = scores;
  }, [scores]);

  const finishTurn = useCallback(() => {
    const s = scoreRef.current;
    if (turn === 0) {
      turnRef.current = 1;
      setTurn(1);
      streakRef.current = 0;
      setStreak(0);
      setTimeLeft(TURN_SECONDS);
      setPhase('countdown');
    } else {
      setPhase('finished');
      if (s[0] !== s[1]) {
        const champ = s[0] > s[1] ? namesRef.current[0] : namesRef.current[1];
        celebrateWin(`${champ} wins Hoop Battle!`);
      }
    }
    ballSimRef.current = freshBall();
    setBall({ x: BALL_START_X, y: BALL_START_Y, rot: 0 });
  }, [turn]);

  // Countdown 3-2-1 -> playing
  useEffect(() => {
    if (phase !== 'countdown') return;
    let n = 3;
    setCount(3);
    const iv = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        window.clearInterval(iv);
        setPhase('playing');
      } else {
        setCount(n);
      }
    }, 850);
    return () => window.clearInterval(iv);
  }, [phase]);

  // Turn timer (pauses while the tab is hidden)
  useEffect(() => {
    if (phase !== 'playing') return;
    let t = TURN_SECONDS;
    setTimeLeft(TURN_SECONDS);
    const iv = window.setInterval(() => {
      if (document.hidden) return;
      t -= 1;
      if (t <= 0) {
        window.clearInterval(iv);
        finishTurn();
      } else {
        setTimeLeft(t);
      }
    }, 1000);
    return () => window.clearInterval(iv);
  }, [phase, finishTurn]);

  // Physics + meter + hoop sway loop (tiny, capped, pauses when hidden)
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'countdown') return;
    let raf = 0;
    let last = performance.now();

    const resolveShot = (kind: 'swish' | 'make' | 'close' | 'land') => {
      const sim = ballSimRef.current;
      if (kind === 'swish' || kind === 'make') {
        const comboMult = Math.min(1 + streakRef.current, MAX_COMBO_MULT);
        const pts = (kind === 'swish' ? SWISH_POINTS : MAKE_POINTS) * comboMult;
        const t = turnRef.current;
        streakRef.current += 1;
        setStreak(streakRef.current);
        setScores((prev) => {
          const next: [number, number] = [...prev] as [number, number];
          next[t] += pts;
          return next;
        });
        spawnBurst(`${kind === 'swish' ? pick(SWISH_WORDS) : pick(MAKE_WORDS)} +${pts}`, kind === 'swish' ? 8 : 5);
        sim.resolved = true;
        sim.vy = 60; // drop through the net
        sim.vx = 0;
        return;
      }
      if (kind === 'close') {
        sim.vy = 42; // bounces off the rim, falling
        sim.vx = (sim.x < hoopXRef.current ? -1 : 1) * (7 + Math.random() * 5);
        sim.spin = Math.max(-300, Math.min(300, -sim.spin));
        streakRef.current = 0;
        setStreak(0);
        sim.counted = true;
        spawnBurst(pick(CLOSE_WORDS), 0);
        return;
      }
      // 'land' — either a clean make landing below the rim or a whiff hitting the floor
      if (!sim.counted && !sim.resolved) {
        streakRef.current = 0;
        setStreak(0);
        spawnBurst(pick(MISS_WORDS), 0);
        sim.counted = true;
      }
      sim.active = false;
      sim.x = BALL_START_X;
      sim.y = BALL_START_Y;
      sim.vx = 0;
      sim.vy = 0;
      sim.rot = 0;
      sim.spin = 0;
      sim.resolved = false;
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!document.hidden) {
        tRef.current += dt;
        // oscillating power meter
        meterRef.current = 0.5 - 0.5 * Math.cos((Math.PI * 2 * tRef.current) / MET_PERIOD);
        setMeter(meterRef.current);
        // swaying hoop — speeds up as the active score climbs
        const myScore = scoreRef.current[turnRef.current];
        const freq = Math.min(HOOP_BASE_FREQ + HOOP_FREQ_PER_SCORE * myScore, HOOP_MAX_FREQ);
        hoopXRef.current = HOOP_CX + HOOP_AMP * Math.sin(2 * Math.PI * freq * tRef.current);
        setHoopX(hoopXRef.current);
        // ball
        const b = ballSimRef.current;
        if (b.active) {
          const prevY = b.y;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vy += GRAVITY * dt;
          b.rot += b.spin * dt;
          if (prevY < RIM_Y && b.y >= RIM_Y && b.vy > 0) {
            const d = Math.abs(b.x - hoopXRef.current);
            if (d <= SWISH_DIST) resolveShot('swish');
            else if (d <= MAKE_DIST) resolveShot('make');
            else if (d <= CLOSE_DIST) {
              resolveShot('close');
            } else {
              b.counted = false; // far off the rim — will land as a miss
            }
          }
          if (b.y >= LANDING_Y && b.active) resolveShot('land');
          setBall({ x: b.x, y: b.y, rot: b.rot });
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, spawnBurst]);

  const shoot = useCallback(() => {
    if (phase !== 'playing') return;
    const sim = ballSimRef.current;
    if (sim.active) return;
    const power = meterRef.current;
    sim.active = true;
    sim.resolved = false;
    sim.counted = false;
    sim.vx = VX_BASE + VX_PER * power;
    sim.vy = -(VY_BASE + VY_PER * power);
    sim.spin = Math.min(360, sim.vx * 5);
    spawnBurst(pick(LAUNCH_WORDS), 0);
    setShooter(true);
    window.setTimeout(() => setShooter(false), 180);
  }, [phase, spawnBurst]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        shoot();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shoot]);

  const startGame = () => {
    setScores([0, 0]);
    scoreRef.current = [0, 0];
    streakRef.current = 0;
    setStreak(0);
    setTurn(0);
    turnRef.current = 0;
    setTimeLeft(TURN_SECONDS);
    setBursts([]);
    ballSimRef.current = freshBall();
    setBall({ x: BALL_START_X, y: BALL_START_Y, rot: 0 });
    setPhase('countdown');
  };

  const winner: 'p1' | 'p2' | 'tie' =
    scores[0] > scores[1] ? 'p1' : scores[1] > scores[0] ? 'p2' : 'tie';

  return (
    <div className="min-h-screen p-4 md:p-8">
      <Link
        href="/games"
        className="inline-flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-4"
      >
        <ArrowLeft size={20} /> Back to Games
      </Link>

      {phase === 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-lg mx-auto text-center mt-16"
        >
          <div className="text-5xl mb-3">🏀</div>
          <h1 className="text-4xl font-black text-pink-700 mb-3">Hoop Battle</h1>
          <p className="text-pink-700/80 mb-2 text-lg">
            Tap to time your shot, arc it over the swaying hoop, and out-score your partner!
          </p>
          <p className="text-pink-700/60 text-sm mb-6">
            Swish = 3 pts · Bucket = 2 pts · Streaks stack up to x3. {TURN_SECONDS}s each.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder="Player 1 name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder="Player 2 name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
          </div>
          <button
            onClick={startGame}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Play size={20} /> Tip Off!
          </button>
        </motion.div>
      )}

      {(phase === 'countdown' || phase === 'playing') && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg mx-auto"
        >
          {/* HUD */}
          <div className="flex justify-between items-center mb-3 gap-2 flex-wrap">
            <div
              className={`px-4 py-2 rounded-full font-bold shadow-md transition-colors ${
                turn === 0
                  ? 'bg-pink-500 text-white'
                  : 'bg-white border border-pink-200 text-pink-700'
              }`}
            >
              {names[0]}: {scores[0]}
            </div>
            <div className="flex items-center gap-2">
              {streak >= 2 && (
                <motion.span
                  key={streak}
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={spring}
                  className="bg-amber-100 border border-amber-300 text-amber-700 px-3 py-1.5 rounded-full text-sm font-bold"
                >
                  🔥 x{Math.min(streak + 1, MAX_COMBO_MULT)} STREAK
                </motion.span>
              )}
              <span
                className={`px-4 py-2 rounded-full font-black text-lg shadow-md ${
                  timeLeft <= 5
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-white border border-pink-200 text-pink-700'
                }`}
              >
                {timeLeft}s
              </span>
            </div>
            <div
              className={`px-4 py-2 rounded-full font-bold shadow-md transition-colors ${
                turn === 1
                  ? 'bg-rose-500 text-white'
                  : 'bg-white border border-pink-200 text-pink-700'
              }`}
            >
              {names[1]}: {scores[1]}
            </div>
          </div>

          {/* Court */}
          <div
            className="relative w-full aspect-[5/4] rounded-3xl overflow-hidden cursor-pointer select-none shadow-lg bg-gradient-to-b from-white via-pink-50 to-pink-100 border-2 border-pink-200"
            onClick={shoot}
          >
            {/* floor line */}
            <div
              className="absolute left-0 right-0 h-1 bg-pink-200/80 rounded-full"
              style={{ top: `${LANDING_Y + 4}%` }}
            />

            {/* hoop */}
            <div
              className="absolute"
              style={{ left: `${hoopX}%`, top: `${RIM_Y}%`, transform: 'translate(-50%,-100%)' }}
            >
              <div className="relative flex flex-col items-center">
                <div className="w-2 h-16 bg-white border-2 border-pink-300 rounded-md shadow-sm" />
                <div className="w-12 h-2 bg-gradient-to-r from-orange-400 to-orange-500 rounded-full -mt-1 shadow" />
                <div
                  className="w-10 h-8 -mt-0.5"
                  style={{
                    background:
                      'repeating-linear-gradient(65deg, transparent 0 3px, rgba(236,72,153,0.55) 3px 4.5px), repeating-linear-gradient(-65deg, transparent 0 3px, rgba(236,72,153,0.45) 3px 4.5px)',
                    clipPath: 'polygon(0 0, 100% 0, 72% 100%, 28% 100%)',
                  }}
                />
              </div>
            </div>

            {/* ball */}
            <div
              className="absolute w-7 h-7 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${ball.x}%`, top: `${ball.y}%` }}
            >
              <motion.div
                animate={shooter ? { scale: [1, 0.8, 1.05] } : { scale: 1 }}
                transition={{ duration: 0.18 }}
                className="w-full h-full"
              >
                <div
                  className="w-full h-full rounded-full bg-gradient-to-br from-orange-300 to-orange-500 shadow-md relative"
                  style={{ transform: `rotate(${ball.rot}deg)` }}
                >
                  <div className="absolute inset-x-0 top-1/2 h-px bg-white/70" />
                  <div className="absolute inset-y-0 left-1/2 w-px bg-white/70" />
                </div>
              </motion.div>
            </div>

            {/* comic text bursts */}
            <AnimatePresence>
              {bursts.map((b) => (
                <motion.div
                  key={b.id}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, y: -28, scale: 0.9 }}
                  transition={{ ...spring, opacity: { duration: 0.15 } }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ left: `${b.x}%`, top: '16%' }}
                >
                  <span className="font-black text-xl md:text-2xl text-pink-600 bg-white/90 px-2 py-0.5 rounded-xl border border-pink-200">
                    {b.text}
                  </span>
                  {b.particles.map((p, i) => (
                    <motion.span
                      key={i}
                      initial={{ x: 0, y: 0, opacity: 1, scale: 0.8 }}
                      animate={{ x: p.dx, y: p.dy, opacity: 0, scale: 1.3 }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className="absolute text-lg pointer-events-none"
                    >
                      💖
                    </motion.span>
                  ))}
                </motion.div>
              ))}
            </AnimatePresence>

            {/* countdown overlay */}
            <AnimatePresence>
              {phase === 'countdown' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-white/70 backdrop-blur-[2px] flex flex-col items-center justify-center rounded-3xl"
                >
                  <p className="text-pink-500 font-bold mb-2">
                    {turn === 0 ? names[0] : names[1]}'s turn!
                  </p>
                  <motion.div
                    key={count}
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={spring}
                    className="text-7xl font-black text-pink-600"
                  >
                    {count}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* power meter + shoot */}
          <div className="mt-4 flex flex-col items-center gap-2">
            <div className="relative w-64 h-5 bg-white border-2 border-pink-200 rounded-full shadow-inner">
              <div
                className="absolute top-0 bottom-0 rounded-full bg-amber-100"
                style={{ left: `${SWEET_MIN * 100}%`, width: `${(SWEET_MAX - SWEET_MIN) * 100}%` }}
              />
              <motion.div
                className="absolute inset-y-0.5 left-0.5 rounded-full bg-gradient-to-r from-pink-400 to-rose-500"
                animate={{ width: `${meter * 100}%` }}
                transition={{ duration: 0, ease: 'linear' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white border-4 border-pink-500 shadow-md"
                style={{ left: `calc(${meter * 100}% - 12px)` }}
              />
            </div>
            <motion.button
              onClick={shoot}
              whileTap={{ scale: 0.94 }}
              className="px-10 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-black text-lg shadow-lg flex items-center gap-2"
            >
              <Heart size={18} fill="currentColor" /> SHOOT!
            </motion.button>
            <p className="text-pink-700/60 text-xs">
              Tap the court, hit SHOOT, or press Space — the meter moves fast, sweet zone is gold!
            </p>
          </div>
        </motion.div>
      )}

      {phase === 'finished' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={spring}
          className="max-w-lg mx-auto text-center mt-10"
        >
          <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-4" />
          <h2 className="text-4xl font-black text-pink-700 mb-2">
            {winner === 'tie' ? 'Dead Even!' : `${winner === 'p1' ? names[0] : names[1]} Wins!`}
          </h2>
          <p className="text-pink-700/70 mb-6 text-lg">
            {winner === 'tie' ? 'Two hoops, zero chill. Run it back?' : 'What a match!'}
          </p>
          <div className="flex justify-center items-center gap-4 mb-8">
            <motion.div
              initial={{ x: -30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={spring}
              className={`px-6 py-4 rounded-3xl ${
                winner === 'p1'
                  ? 'bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-xl'
                  : 'bg-white border-2 border-pink-200 text-pink-700'
              }`}
            >
              <div className="text-sm font-semibold opacity-80">{names[0]}</div>
              <div className="text-4xl font-black">{scores[0]}</div>
            </motion.div>
            <span className="text-3xl font-black text-pink-400">vs</span>
            <motion.div
              initial={{ x: 30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={spring}
              className={`px-6 py-4 rounded-3xl ${
                winner === 'p2'
                  ? 'bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-xl'
                  : 'bg-white border-2 border-pink-200 text-pink-700'
              }`}
            >
              <div className="text-sm font-semibold opacity-80">{names[1]}</div>
              <div className="text-4xl font-black">{scores[1]}</div>
            </motion.div>
          </div>
          {winner !== 'tie' && <Sparkles className="w-8 h-8 text-amber-400 mx-auto mb-6" />}
          <div className="flex gap-4 justify-center flex-wrap">
            <button
              onClick={startGame}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 shadow-lg"
            >
              <RotateCcw size={18} /> Rematch
            </button>
            <Link
              href="/games"
              className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl font-semibold hover:bg-pink-50"
            >
              Back to Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
