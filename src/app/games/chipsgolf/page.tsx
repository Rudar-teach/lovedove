'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { celebrateWin } from '@/lib/winCelebrate';
import {
  BOUNCE_WORDS,
  CHIP_R,
  CLOSE_WORDS,
  COURSE_H,
  COURSE_W,
  COURSES,
  FRICTION,
  HOLE_R,
  HOLED_WORDS,
  MAX_FRAMES,
  MAX_SPEED,
  MIN_SPEED,
  PIT_WORDS,
  LAUNCH_WORDS,
  STOP_SPEED,
  WALL,
  WALL_REST,
  PICKLE_REST,
  pick,
} from './data';

type Phase = 'idle' | 'countdown' | 'aiming' | 'powering' | 'rolling' | 'courseDone' | 'finished';

const SLOTS = COURSES.length * 2; // both players putt each course: P1 then P2, course by course

export default function ChipsGolfPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [names, setNames] = useState<[string, string]>(['Player 1', 'Player 2']);
  const [slot, setSlot] = useState(0); // 0..5 → course = slot/2, player = slot%2
  const [strokes, setStrokes] = useState<[number, number]>([0, 0]);
  const [chip, setChip] = useState(COURSES[0].tee);
  const [angle, setAngle] = useState(-Math.PI / 3); // aim up-right-ish, radians
  const [power, setPower] = useState(0); // 0..100
  const [burst, setBurst] = useState<{ text: string; key: number } | null>(null);
  const [countdown, setCountdown] = useState(3);
  const [pittedFlash, setPittedFlash] = useState(false);

  const simRef = useRef({ raf: 0, x: 0, y: 0, vx: 0, vy: 0, frames: 0, pitHit: false, pickleHit: false });
  const powerRef = useRef(0);
  const timeoutsRef = useRef<number[]>([]);

  // track every gameplay setTimeout so an unmount mid-shot can't fire it
  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  };

  const courseIdx = Math.floor(slot / 2);
  const player = (slot % 2) as 0 | 1;
  const course = COURSES[courseIdx];
  const lastSlot = slot === SLOTS - 1;
  const inBounds = courseIdx < COURSES.length;

  const startSlot = (s: number) => {
    const c = COURSES[Math.floor(s / 2)];
    setSlot(s);
    setChip(c.tee);
    setAngle(-Math.PI / 4); // aim up-right — toward the flag, roughly
    setPower(0);
    setBurst(null);
    setPittedFlash(false);
    setCountdown(3);
    setPhase('countdown');
  };

  const startGame = () => {
    const n1 = p1.trim() || 'Player 1';
    const n2 = p2.trim() || 'Player 2';
    setNames([n1, n2]);
    setStrokes([0, 0]);
    startSlot(0);
    toast.success(`${n1} tees off first — good luck, cuties! 🥔`);
  };

  // ---- big playful countdown 3-2-1-GO ----
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      const t = setTimeout(() => setPhase('aiming'), 450);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 750);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // ---- long-press power: hold to charge up to 100, release anywhere fires the chip ----
  const launchRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (phase !== 'powering') return;
    let p = 0;
    powerRef.current = 0;
    setPower(0);
    const id = window.setInterval(() => {
      p += 1.6;
      if (p >= 100) {
        p = 100;
        window.clearInterval(id);
      }
      powerRef.current = p;
      setPower(Math.round(p));
    }, 16);
    const onRelease = () => launchRef.current();
    window.addEventListener('pointerup', onRelease);
    window.addEventListener('pointercancel', onRelease);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pointerup', onRelease);
      window.removeEventListener('pointercancel', onRelease);
    };
  }, [phase]);

  // ---- launch + tiny capped sim loop (friction, wall & pickle bounces) ----
  const launch = () => {
    if (phase !== 'powering' || !inBounds) return;
    const s = simRef.current;
    const p = Math.round(powerRef.current);
    setPower(p);
    const speed = MIN_SPEED + (p / 100) * (MAX_SPEED - MIN_SPEED);
    s.x = chip.x;
    s.y = chip.y;
    s.vx = Math.cos(angle) * speed;
    s.vy = Math.sin(angle) * speed;
    s.frames = 0;
    s.pitHit = false;
    s.pickleHit = false;
    setPhase('rolling');
    setBurst({ text: pick(LAUNCH_WORDS), key: Date.now() });

    const c = COURSES[courseIdx];
    const innerL = WALL + CHIP_R;
    const innerR = COURSE_W - WALL - CHIP_R;
    const innerT = WALL + CHIP_R;
    const innerB = COURSE_H - WALL - CHIP_R;

    const step = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        s.raf = requestAnimationFrame(step); // parked while hidden; sim resumes on return
        return;
      }
      s.frames += 1;
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= FRICTION;
      s.vy *= FRICTION;

      // walls
      if (s.x < innerL) { s.x = innerL; s.vx = -s.vx * WALL_REST; }
      else if (s.x > innerR) { s.x = innerR; s.vx = -s.vx * WALL_REST; }
      if (s.y < innerT) { s.y = innerT; s.vy = -s.vy * WALL_REST; }
      else if (s.y > innerB) { s.y = innerB; s.vy = -s.vy * WALL_REST; }

      // pickle slices (bounce off, keep some energy)
      for (const pkl of c.pickles) {
        const dx = s.x - pkl.x;
        const dy = s.y - pkl.y;
        const d = Math.hypot(dx, dy);
        const min = pkl.r + CHIP_R;
        if (d < min && d > 0.0001) {
          const nx = dx / d;
          const ny = dy / d;
          s.x = pkl.x + nx * min;
          s.y = pkl.y + ny * min;
          const dot = s.vx * nx + s.vy * ny;
          s.vx = (s.vx - 2 * dot * nx) * PICKLE_REST;
          s.vy = (s.vy - 2 * dot * ny) * PICKLE_REST;
          s.pickleHit = true;
        }
      }

      // cheese pits (passing over costs +1 stroke, once per shot)
      for (const p of c.pits) {
        if (!s.pitHit && Math.hypot(s.x - p.x, s.y - p.y) < p.r + CHIP_R) {
          s.pitHit = true;
        }
      }

      setChip({ x: s.x, y: s.y });

      const speedNow = Math.hypot(s.vx, s.vy);
      const nearHole = Math.hypot(s.x - c.hole.x, s.y - c.hole.y) < HOLE_R;
      const stopped = speedNow < STOP_SPEED;

      if (nearHole || stopped || s.frames >= MAX_FRAMES) {
        cancelAnimationFrame(s.raf);
        settleShot(nearHole);
        return;
      }
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  };
  // Keep launch reachable from the window-level release listener without
  // stale closures. Effects run only after a committed render, so this
  // latest-handler ref never captures a render React discarded.
  useEffect(() => {
    launchRef.current = launch;
  });

  // ---- called when the chip settles ----
  const settleShot = (holed: boolean) => {
    const s = simRef.current;
    const c = COURSES[courseIdx];
    const extra = s.pitHit ? 1 : 0;
    const shotStrokes = 1 + extra;
    let message: string;
    if (holed) {
      message = pick(HOLED_WORDS);
      if (shotStrokes === 1) toast(`Birdie! ${names[player]} in one 🐦`);
    } else if (s.pitHit) {
      message = pick(PIT_WORDS);
    } else if (s.pickleHit) {
      message = pick(BOUNCE_WORDS);
    } else {
      const dist = Math.hypot(s.x - c.hole.x, s.y - c.hole.y);
      message = dist < HOLE_R * 3.5 ? pick(CLOSE_WORDS) : 'CHIP SHOT!';
    }
    setBurst({ text: message, key: Date.now() });
    if (s.pitHit) {
      setPittedFlash(true);
      schedule(() => setPittedFlash(false), 900);
      toast('The chip crossed a cheese pit: +1 stroke 🧀');
    }
    const nextStrokes: [number, number] = [...strokes];
    nextStrokes[player] += shotStrokes;
    setStrokes(nextStrokes);

    if (holed) {
      setPhase('courseDone');
      if (lastSlot) {
        const w = nextStrokes[0] === nextStrokes[1] ? -1 : nextStrokes[0] < nextStrokes[1] ? 0 : 1;
        setTimeout(() => {
          setPhase('finished');
          if (w !== -1) {
            celebrateWin(`${names[w]} wins the chip-putt with ${nextStrokes[w]} strokes! 🥔🏆`);
            toast.success(`${names[w]} takes the trophy — ${nextStrokes[w]} vs ${nextStrokes[1 - w]} strokes.`);
          } else {
            toast(`Perfectly matched: ${nextStrokes[0]} strokes each. Rematch?! 💞`);
          }
        }, 1200);
      }
      return;
    }

    // not holed: chip stays where it stopped — re-aim from there
    setTimeout(() => {
      setAngle(-Math.PI / 4);
      setPower(0);
      setCountdown(3);
      setPhase('countdown');
    }, 1300);
  };

  const nextCourse = () => startSlot(slot + 1);

  const rematch = () => {
    setStrokes([0, 0]);
    startSlot(0);
    toast(`Rematch! ${names[0]} goes first again — fresh chips, same chaos 🥔`);
  };

  // clean up on unmount
  useEffect(() => {
    const pending = timeoutsRef.current;
    const raf = simRef.current.raf;
    return () => {
      cancelAnimationFrame(raf);
      pending.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const winner = strokes[0] === strokes[1] ? -1 : strokes[0] < strokes[1] ? 0 : 1;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-16">
          <motion.div
            animate={{ rotate: [0, -10, 10, -6, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2 }}
            className="text-7xl mb-4 inline-block"
          >
            🥔
          </motion.div>
          <h1 className="text-5xl font-bold text-pink-700 mb-3">Chips Golf</h1>
          <p className="text-pink-700/80 mb-2 text-lg">Aim the potato chip, blast the power meter, sink it in fewer strokes than your partner.</p>
          <p className="text-pink-600/70 text-sm mb-8">3 kawaii courses · pickle slices BOUNCE 🥒 · cheese pits cost +1 stroke 🧀</p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <motion.button
            onClick={startGame}
            whileTap={{ scale: 0.94 }}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Play size={20} /> Tee Off!
          </motion.button>
        </motion.div>
      )}

      {(phase === 'countdown' || phase === 'aiming' || phase === 'powering' || phase === 'rolling' || phase === 'courseDone') && inBounds && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto">
          {/* live scoreboard */}
          <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm font-semibold text-sm">
              Hole {courseIdx + 1}/{COURSES.length} · {course.emoji} {course.name}
            </span>
            <AnimatePresence mode="popLayout">
              <motion.span
                key={`${courseIdx}-${player}`}
                initial={{ y: -12, opacity: 0, scale: 0.9 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 12, opacity: 0, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className={`px-4 py-2 rounded-full font-bold text-white shadow-md ${player === 0 ? 'bg-pink-500' : 'bg-rose-500'}`}
              >
                {names[player]}'s putt
              </motion.span>
            </AnimatePresence>
            <div className="flex gap-2">
              <span className={`px-3 py-2 rounded-full text-sm font-bold ${player === 0 ? 'bg-pink-500 text-white' : 'bg-white border border-pink-200 text-pink-700'}`}>
                {names[0]}: {strokes[0]}
              </span>
              <span className={`px-3 py-2 rounded-full text-sm font-bold ${player === 1 ? 'bg-rose-500 text-white' : 'bg-white border border-pink-200 text-pink-700'}`}>
                {names[1]}: {strokes[1]}
              </span>
            </div>
          </div>

          {/* the course */}
          <div className="relative mx-auto">
            <svg viewBox={`0 0 ${COURSE_W} ${COURSE_H}`} className="w-full max-w-[340px] rounded-3xl shadow-lg border-4 border-pink-200 bg-white">
              <rect x={0} y={0} width={COURSE_W} height={COURSE_H} rx={16} fill={course.tint} />
              <rect x={WALL} y={WALL} width={COURSE_W - WALL * 2} height={COURSE_H - WALL * 2} rx={10} fill="none" stroke="#fbcfe8" strokeWidth={2} strokeDasharray="6 5" />
              {course.decos.map((d, i) => (
                <text key={i} x={d.x} y={d.y} fontSize={d.size} textAnchor="middle" transform={`rotate(${d.rot} ${d.x} ${d.y})`}>{d.emoji}</text>
              ))}
              {/* cheese pits */}
              {course.pits.map((p, i) => (
                <g key={i} opacity={0.92}>
                  <circle cx={p.x} cy={p.y} r={p.r} fill="#fde68a" stroke="#f59e0b" strokeWidth={2.5} strokeDasharray={pittedFlash ? '0' : '5 4'} />
                  <circle cx={p.x - 6} cy={p.y - 4} r={2.2} fill="#f59e0b" opacity={0.55} />
                  <circle cx={p.x + 7} cy={p.y + 5} r={2.6} fill="#f59e0b" opacity={0.55} />
                  <circle cx={p.x + 2} cy={p.y - 7} r={1.6} fill="#f59e0b" opacity={0.45} />
                  <text x={p.x} y={p.y + p.r + 12} textAnchor="middle" fontSize={11} fontWeight={800} fill="#b45309">+1 🧀</text>
                </g>
              ))}
              {/* pickle slices */}
              {course.pickles.map((pk, i) => (
                <g key={i} opacity={0.95}>
                  <circle cx={pk.x} cy={pk.y} r={pk.r} fill="#d9f99d" stroke="#84cc16" strokeWidth={3} />
                  <circle cx={pk.x - pk.r * 0.35} cy={pk.y - pk.r * 0.3} r={2.4} fill="#65a30d" />
                  <circle cx={pk.x + pk.r * 0.3} cy={pk.y + pk.r * 0.25} r={2.8} fill="#65a30d" />
                  <circle cx={pk.x + pk.r * 0.1} cy={pk.y - pk.r * 0.45} r={1.8} fill="#65a30d" />
                  <text x={pk.x} y={pk.y + pk.r + 11} textAnchor="middle" fontSize={10} fontWeight={700} fill="#65a30d">PICKLE BOING</text>
                </g>
              ))}
              {/* hole + flag */}
              <circle cx={course.hole.x} cy={course.hole.y} r={HOLE_R} fill="#1f2937" />
              <circle cx={course.hole.x} cy={course.hole.y} r={HOLE_R - 4} fill="#374151" />
              <line x1={course.hole.x} y1={course.hole.y - HOLE_R - 14} x2={course.hole.x} y2={course.hole.y - HOLE_R} stroke="#be123c" strokeWidth={3} />
              <path d={`M ${course.hole.x} ${course.hole.y - HOLE_R - 14} h 11 l -3.5 4 h 3.5 l -4.5 4 h 4 l -7 5 z`} fill="#f43f5e" stroke="#be123c" strokeWidth={0.8} />
              {/* aim guide */}
              {(phase === 'aiming' || phase === 'powering') && (
                <g opacity={0.8}>
                  <line
                    x1={chip.x} y1={chip.y}
                    x2={chip.x + Math.cos(angle) * 60} y2={chip.y + Math.sin(angle) * 60}
                    stroke={player === 0 ? '#ec4899' : '#f43f5e'} strokeWidth={3} strokeDasharray="7 5" strokeLinecap="round"
                  />
                  <circle cx={chip.x + Math.cos(angle) * 60} cy={chip.y + Math.sin(angle) * 60} r={4} fill={player === 0 ? '#ec4899' : '#f43f5e'} />
                </g>
              )}
              {/* kawaii chip */}
              <g style={{ transform: `translate(${chip.x}px, ${chip.y}px)` }}>
                <circle r={CHIP_R} fill="#f5d39a" stroke="#d4a85f" strokeWidth={2.5} />
                <circle cx={-3.5} cy={-3} r={1.4} fill="#c9955c" />
                <circle cx={3.5} cy={2} r={1.7} fill="#c9955c" />
                <circle cx={-2.8} cy={1} r={1.1} fill="#7c5a2e" />
                <circle cx={2.8} cy={1} r={1.1} fill="#7c5a2e" />
                <path d="M -1.5 3.4 q 1.5 1.4 3 0" stroke="#7c5a2e" strokeWidth={0.9} fill="none" />
              </g>
            </svg>

            {/* comic text bursts */}
            <AnimatePresence>
              {burst && (
                <motion.div
                  key={burst.key}
                  initial={{ scale: 0.3, opacity: 0, rotate: -14 }}
                  animate={{ scale: 1.1, opacity: 1, rotate: 6 }}
                  exit={{ opacity: 0, y: -30 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 14 }}
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                >
                  <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-rose-500 drop-shadow-[0_2px_0_rgba(255,255,255,0.95)]">
                    {burst.text}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* big playful countdown */}
            <AnimatePresence>
              {phase === 'countdown' && (
                <motion.div className="absolute inset-0 flex items-center justify-center bg-white/50 rounded-3xl">
                  <motion.div
                    key={countdown}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1.25, opacity: 1 }}
                    exit={{ scale: 1.9, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 12 }}
                    className="text-7xl font-black text-pink-600 drop-shadow-lg"
                  >
                    {countdown > 0 ? countdown : 'GO!'}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* controls */}
          <div className="mt-4 min-h-[72px]">
            {phase === 'aiming' && (
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <motion.button
                  onClick={() => setAngle((a) => a - Math.PI / 24)}
                  whileTap={{ scale: 0.85, rotate: -8 }}
                  className="bg-white border-2 border-pink-200 rounded-2xl p-3 shadow-sm text-pink-600"
                >
                  <ChevronLeft size={24} strokeWidth={3} />
                </motion.button>
                <div className="bg-white border border-pink-200 rounded-2xl px-4 py-3 shadow-sm text-pink-700 font-bold min-w-[100px] text-center">
                  🎯 {Math.round(((angle * 180) / Math.PI + 360) % 360)}°
                </div>
                <motion.button
                  onClick={() => setAngle((a) => a + Math.PI / 24)}
                  whileTap={{ scale: 0.85, rotate: 8 }}
                  className="bg-white border-2 border-pink-200 rounded-2xl p-3 shadow-sm text-pink-600"
                >
                  <ChevronRight size={24} strokeWidth={3} />
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9, rotate: 4 }}
                  onPointerDown={() => setPhase('powering')}
                  className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold shadow-lg flex items-center gap-2"
                >
                  <Play size={18} /> Hold for Power
                </motion.button>
              </div>
            )}

            {phase === 'powering' && (
              <div className="space-y-3">
                <div className="h-6 rounded-full bg-white border-2 border-pink-200 overflow-hidden shadow-inner">
                  <div
                    className={`h-full rounded-full transition-none ${power > 70 ? 'bg-gradient-to-r from-rose-400 to-red-400' : 'bg-gradient-to-r from-pink-400 to-rose-400'}`}
                    style={{ width: `${power}%` }}
                  />
                </div>
                <div className="flex items-center justify-center gap-4 flex-wrap">
                  <span className="text-3xl font-black text-pink-600 w-24 text-center">{power}%</span>
                  <motion.div
                    animate={{ scale: [1, 1.05, 1] }}
                    transition={{ duration: 0.6, repeat: Infinity }}
                    className="px-10 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-black text-lg shadow-lg select-none"
                  >
                    {power >= 100 ? 'MAX CHIP!' : 'RELEASE!'} 🥔
                  </motion.div>
                </div>
                <p className="text-center text-pink-500/70 text-xs">Hold anywhere to charge — release to fire the chip!</p>
              </div>
            )}

            {phase === 'rolling' && (
              <div className="text-center text-pink-500/80 font-semibold animate-pulse">Chip&apos;s rolling… watch out for pickles! 🥒</div>
            )}

            {phase === 'courseDone' && (
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-center gap-3 flex-wrap">
                <span className="text-pink-600 font-bold">
                  {lastSlot ? 'Final hole sunk! Tallying the chip score…' : `Sunk it! Next: ${COURSES[courseIdx + 1].emoji} ${COURSES[courseIdx + 1].name}`}
                </span>
                {!lastSlot && (
                  <motion.button
                    onClick={nextCourse}
                    whileTap={{ scale: 0.9 }}
                    className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold shadow-md flex items-center gap-2"
                  >
                    <Play size={18} /> Next Hole
                  </motion.button>
                )}
              </motion.div>
            )}
          </div>
        </motion.div>
      )}

      {phase === 'finished' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 16 }}
          className="max-w-2xl mx-auto text-center mt-8"
        >
          {winner === -1 ? (
            <div className="text-7xl mb-4">🤝</div>
          ) : (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 10 }}>
              <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-4" fill="currentColor" />
            </motion.div>
          )}
          <h2 className="text-4xl font-bold text-pink-700 mb-3">
            {winner === -1 ? 'Dead Even!' : `${names[winner]} Wins the Chip-Putt!`}
          </h2>
          <div className="bg-white border-2 border-pink-200 rounded-3xl p-6 mb-6 shadow-md max-w-sm mx-auto">
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className={`rounded-2xl p-4 ${winner === 0 ? 'bg-pink-100 border border-pink-300' : 'bg-pink-50'}`}>
                <div className="text-4xl font-black text-pink-600">{strokes[0]}</div>
                <div className="text-pink-600 font-semibold truncate">{names[0]}</div>
              </div>
              <div className={`rounded-2xl p-4 ${winner === 1 ? 'bg-rose-100 border border-rose-300' : 'bg-pink-50'}`}>
                <div className="text-4xl font-black text-rose-500">{strokes[1]}</div>
                <div className="text-rose-500 font-semibold truncate">{names[1]}</div>
              </div>
            </div>
            <p className="text-pink-700/70 text-sm">
              {winner === -1
                ? `Perfectly matched at ${strokes[0]} strokes each — love means even chaos.`
                : `${names[winner]} sunk the chip with ${strokes[winner]} strokes vs ${strokes[1 - winner as 0 | 1]}. Purely chip-tastic!`}
            </p>
            <p className="mt-3 text-pink-700/60 italic text-xs">
              &ldquo;Great chip-putters practice together&rdquo; — probably every couple
            </p>
          </div>
          <div className="flex gap-3 justify-center flex-wrap">
            <motion.button
              onClick={rematch}
              whileTap={{ scale: 0.93 }}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold shadow-md flex items-center gap-2"
            >
              <RotateCcw size={18} /> Rematch
            </motion.button>
            <motion.button
              onClick={() => router.push('/games')}
              whileTap={{ scale: 0.95 }}
              className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl font-semibold shadow-sm flex items-center gap-2"
            >
              <Sparkles size={18} /> More Games
            </motion.button>
          </div>
          <div className="mt-6 text-sm text-pink-500/70">
            <Link href="/games" className="underline decoration-pink-300 underline-offset-4 hover:text-pink-600">Back to all couple games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
