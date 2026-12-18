'use client';
import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Play, RotateCcw, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

// Co-op puzzle relay: an SVG string weaves through N loops. P1 and P2 alternate
// turns; each tap rotates one loop 90° until every loop's marker aligns with
// its target — the string unknots. Fewest-tap best score kept per level.

const VIEW_W = 400;
const VIEW_H = 300;

interface Loop {
  cx: number;
  cy: number;
  r: number;
}

const LEVELS: { name: string; loops: Loop[] }[] = [
  {
    name: 'First Tangle',
    loops: [
      { cx: 100, cy: 150, r: 36 },
      { cx: 200, cy: 110, r: 36 },
      { cx: 300, cy: 150, r: 36 },
    ],
  },
  {
    name: 'Lovestruck Tangle',
    loops: [
      { cx: 70, cy: 165, r: 30 },
      { cx: 140, cy: 95, r: 30 },
      { cx: 200, cy: 195, r: 30 },
      { cx: 268, cy: 100, r: 30 },
      { cx: 335, cy: 170, r: 30 },
    ],
  },
  {
    name: 'The Big Knot',
    loops: [
      { cx: 58, cy: 185, r: 27 },
      { cx: 100, cy: 85, r: 27 },
      { cx: 158, cy: 210, r: 27 },
      { cx: 205, cy: 105, r: 27 },
      { cx: 255, cy: 195, r: 27 },
      { cx: 310, cy: 85, r: 27 },
      { cx: 345, cy: 160, r: 27 },
    ],
  },
];

const BEST_KEY = 'ld-loveyouknot-best';

function loadBest(): Record<number, number> {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    return raw ? (JSON.parse(raw) as Record<number, number>) : {};
  } catch {
    return {};
  }
}

function saveBest(level: number, moves: number) {
  try {
    const b = loadBest();
    if (b[level] == null || moves < b[level]) {
      b[level] = moves;
      localStorage.setItem(BEST_KEY, JSON.stringify(b));
    }
  } catch {
    /* private mode — skip persistence */
  }
}

const QUARTERS = [0, 90, 180, 270];

interface LevelState {
  targets: number[];
  angles: number[];
}

function randomLevel(n: number): LevelState {
  const targets = LEVELS[n].loops.map(() => QUARTERS[Math.floor(Math.random() * 4)]);
  const angles = targets.map((t) => (t + QUARTERS[1 + Math.floor(Math.random() * 3)]) % 360);
  return { targets, angles };
}

function quarterDiff(a: number, t: number) {
  return ((a - t + 360) % 360) / 90; // 0..3 quarter turns away
}

function stringPath(loops: Loop[], wobble: number): string {
  // Smooth-ish cubic chain through the loop centers; wobble makes the control
  // points zig-zag so a high-tension string looks knotted, 0 looks unknotted.
  let d = `M ${loops[0].cx} ${loops[0].cy}`;
  for (let i = 1; i < loops.length; i++) {
    const a = loops[i - 1];
    const b = loops[i];
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const len = Math.hypot(dx, dy) || 1;
    // Perpendicular unit vector.
    const px = -dy / len;
    const py = dx / len;
    const s = i % 2 === 0 ? 1 : -1;
    const c1x = a.cx + dx * 0.4 + px * wobble * s;
    const c1y = a.cy + dy * 0.4 + py * wobble * s;
    const c2x = a.cx + dx * 0.6 + px * wobble * -s;
    const c2y = a.cy + dy * 0.6 + py * wobble * -s;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${b.cx} ${b.cy}`;
  }
  return d;
}

export default function LoveYouKnotPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [level, setLevel] = useState(0);
  const [lv, setLv] = useState<LevelState>(() => randomLevel(0));
  const [moves, setMoves] = useState(0);
  const [totalMoves, setTotalMoves] = useState(0);
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [justSolved, setJustSolved] = useState(false);
  const [best, setBest] = useState<Record<number, number>>(() => loadBest());
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const def = LEVELS[level];
  const tension = lv.angles.reduce((sum, a, i) => sum + quarterDiff(a, lv.targets[i]), 0);
  const aligned = lv.angles.filter((a, i) => a === lv.targets[i]).length;
  const wobble = Math.min(tension, 8) * 3;
  const solved = tension === 0;

  const startLevel = (n: number, carryTotal: number) => {
    setLevel(n);
    setLv(randomLevel(n));
    setMoves(0);
    setTotalMoves(carryTotal);
    setTurn('p1');
    setJustSolved(false);
  };

  const startGame = () => {
    startLevel(0, 0);
    setPhase('playing');
  };

  const rotateLoop = (idx: number) => {
    if (justSolved || phase !== 'playing') return;
    const angles = lv.angles.map((a, i) => (i === idx ? (a + 90) % 360 : a));
    setLv({ targets: lv.targets, angles });
    const newMoves = moves + 1;
    setMoves(newMoves);
    setTotalMoves((t) => t + 1);
    if (angles.every((a, i) => a === lv.targets[i])) {
      // Level solved!
      saveBest(level + 1, newMoves);
      setBest(loadBest());
      setJustSolved(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => {
        if (level + 1 >= LEVELS.length) {
          setPhase('done');
          celebrateWin(`${p1} & ${p2} untangled all ${LEVELS.length} knots in ${totalMoves + 1} moves!`);
        } else {
          setJustSolved(false);
          startLevel(level + 1, totalMoves + 1);
        }
      }, 1600);
    } else {
      setTurn(turn === 'p1' ? 'p2' : 'p1');
    }
  };

  const activeName = turn === 'p1' ? p1 : p2;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-4">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-14">
          <div className="w-24 h-24 mx-auto mb-6 rounded-3xl bg-white border-2 border-pink-300 shadow-sm flex items-center justify-center">
            <svg viewBox="0 0 64 64" className="w-16 h-16">
              <path d="M8 40 C 20 12, 30 52, 40 24 S 56 44, 56 28" fill="none" stroke="#f43f5e" strokeWidth="4" strokeLinecap="round" />
              <circle cx="24" cy="30" r="7" fill="#fff" stroke="#ec4899" strokeWidth="3.5" strokeDasharray="30 10" />
              <circle cx="40" cy="24" r="7" fill="#fff" stroke="#ec4899" strokeWidth="3.5" strokeDasharray="30 10" />
            </svg>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-pink-700 mb-3">Love Knot 🪢</h1>
          <p className="text-pink-700/80 mb-6 text-lg">
            A tangled string loops around {LEVELS[0].loops.length}, {LEVELS[1].loops.length} and {LEVELS[2].loops.length} hearts. Alternate turns, rotate one loop 90° at a time, and untangle all three knots together.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Play size={20} /> Untangle Together
          </button>
        </motion.div>
      )}

      {phase === 'playing' && (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center">
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-4">
            <span className="bg-pink-500 text-white px-4 py-2 rounded-full font-bold shadow-md">
              Level {level + 1}: {def.name}
            </span>
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full font-bold shadow-sm">
              Untangled {aligned}/{def.loops.length}
            </span>
            <span className={`px-4 py-2 rounded-full font-bold shadow-md ${turn === 'p1' ? 'bg-pink-500 text-white' : 'bg-rose-500 text-white'}`}>
              {activeName}&apos;s turn
            </span>
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full font-bold shadow-sm">
              Moves: {moves}
            </span>
            {best[level + 1] != null && (
              <span className="bg-amber-100 border border-amber-200 text-amber-700 px-4 py-2 rounded-full font-bold shadow-sm">
                Best L{level + 1}: {best[level + 1]}
              </span>
            )}
          </div>

          <div className="relative bg-white border-2 border-pink-200 rounded-3xl shadow-lg p-2 md:p-3">
            <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} className="w-full h-auto select-none">
              {/* The string: wobbly when tangled, smooth when untangled. */}
              <path
                d={stringPath(def.loops, wobble)}
                fill="none"
                stroke={solved ? '#34d399' : '#f43f5e'}
                strokeWidth="5"
                strokeLinecap="round"
                opacity="0.75"
                style={{ transition: 'stroke 400ms' }}
              />
              {solved && (
                <g>
                  <path
                    d="M 200 262 c -12 -14 -26 -4 -26 8 c 0 12 16 20 26 28 c 10 -8 26 -16 26 -28 c 0 -12 -14 -22 -26 -8 z"
                    fill="#ec4899"
                  />
                </g>
              )}

              {def.loops.map((loop, i) => {
                const isAligned = lv.angles[i] === lv.targets[i];
                const C = 2 * Math.PI * loop.r;
                const targetRad = ((lv.targets[i] - 90) * Math.PI) / 180;
                const mx = loop.cx + loop.r * Math.cos(targetRad);
                const my = loop.cy + loop.r * Math.sin(targetRad);
                return (
                  <g key={i}>
                    {/* Target marker (diamond) stays put */}
                    <rect
                      x={mx - 5.5}
                      y={my - 5.5}
                      width="11"
                      height="11"
                      rx="2.5"
                      fill={isAligned ? '#34d399' : '#f59e0b'}
                      stroke="#fff"
                      strokeWidth="2"
                      transform={`rotate(45 ${mx} ${my})`}
                    />
                    {/* Rotatable ring: gap + dot + face. */}
                    <g
                      onClick={() => rotateLoop(i)}
                      style={{
                        transform: `rotate(${lv.angles[i]}deg)`,
                        transformOrigin: `${loop.cx}px ${loop.cy}px`,
                        transition: 'transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                        cursor: 'pointer',
                      }}
                    >
                      <circle
                        cx={loop.cx}
                        cy={loop.cy}
                        r={loop.r}
                        fill="#fff"
                        stroke={isAligned ? '#34d399' : '#ec4899'}
                        strokeWidth="5"
                        strokeDasharray={`${C * 0.82} ${C * 0.18}`}
                        style={{ transition: 'stroke 300ms' }}
                      />
                      {/* Current-angle dot at the 12 o'clock position of the ring */}
                      <circle cx={loop.cx} cy={loop.cy - loop.r} r="7" fill={isAligned ? '#10b981' : '#ec4899'} stroke="#fff" strokeWidth="2.5" />
                      {/* Kawaii face */}
                      <circle cx={loop.cx - loop.r * 0.32} cy={loop.cy + 4} r="2.6" fill={isAligned ? '#059669' : '#9d174d'} />
                      <circle cx={loop.cx + loop.r * 0.32} cy={loop.cy + 4} r="2.6" fill={isAligned ? '#059669' : '#9d174d'} />
                      <path
                        d={isAligned ? `M ${loop.cx - 7} ${loop.cy + 14} Q ${loop.cx} ${loop.cy + 20} ${loop.cx + 7} ${loop.cy + 14}` : `M ${loop.cx - 6} ${loop.cy + 15} Q ${loop.cx} ${loop.cy + 11} ${loop.cx + 6} ${loop.cy + 15}`}
                        stroke={isAligned ? '#059669' : '#9d174d'}
                        strokeWidth="2.5"
                        fill="none"
                        strokeLinecap="round"
                      />
                    </g>
                  </g>
                );
              })}
            </svg>

            <AnimatePresence>
              {justSolved && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.3 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="bg-white border-2 border-emerald-400 text-emerald-600 text-2xl md:text-3xl font-black rounded-2xl px-5 py-2.5 shadow-xl -rotate-3">
                    UNKNOTTED! 💚
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <p className="text-xs text-gray-400 mt-3">
            Tap a loop to rotate it 90° (one move, then pass the screen). Line each dot up with its diamond marker.
          </p>
          <button
            onClick={() => startLevel(level, totalMoves)}
            className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-pink-500 hover:text-pink-600"
          >
            <RotateCcw size={15} /> Restart level
          </button>
        </motion.div>
      )}

      {phase === 'done' && (
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-10">
          <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-4" fill="currentColor" />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">Untangled. Together.</h2>
          <div className="bg-pink-100 border border-pink-200 rounded-3xl p-8 mb-8 shadow-sm inline-block">
            <div className="text-5xl mb-2">🪢✨</div>
            <p className="text-pink-700/80 font-semibold">
              {p1} &amp; {p2} worked {totalMoves} moves across {LEVELS.length} knots.
            </p>
            <p className="text-pink-700/70 text-sm mt-2">
              Best: L1 {best[1] ?? '—'} · L2 {best[2] ?? '—'} · L3 {best[3] ?? '—'}
            </p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button
              onClick={() => {
                startLevel(0, 0);
                setPhase('playing');
              }}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 font-semibold"
            >
              <RotateCcw size={18} /> Play Again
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
