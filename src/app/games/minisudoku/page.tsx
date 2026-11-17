'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Crown, Eraser, Play, RotateCcw, Timer, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  generatePuzzle,
  isSolved,
  getConflicts,
  formatTime,
  type Grid,
  type Puzzle,
} from './data';
import { celebrateWin, playWinChime } from '@/lib/winCelebrate';

type Phase = 'idle' | 'go' | 'play' | 'swap' | 'done';
type P = 'p1' | 'p2';

const COMICS = ['YEET!', 'WHOA!', 'SMOOTH!', 'OOF!', 'NAHHH!'];

function randomSeed(): number {
  return Math.floor(Math.random() * 1e9);
}

/** Small sub-component: a comic-style text burst (YEET! etc.). */
function ComicBurst({ word, sub }: { word: string; sub?: string }) {
  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 1.6, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 13 }}
      className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
    >
      <div className="-rotate-3 rounded-3xl border-4 border-pink-500 bg-white px-10 py-6 text-center shadow-xl">
        <div className="text-6xl font-black tracking-tight text-pink-600">{word}</div>
        {sub && <div className="mt-2 font-semibold text-pink-700/80">{sub}</div>}
      </div>
    </motion.div>
  );
}

export default function MiniSudokuPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [current, setCurrent] = useState<P>('p1');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [seedText, setSeedText] = useState('');
  const [seed, setSeed] = useState(0);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [grid, setGrid] = useState<Grid>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [count, setCount] = useState(3);
  const [comic, setComic] = useState(COMICS[0]);
  const [p1Ms, setP1Ms] = useState<number | null>(null);
  const [p2Ms, setP2Ms] = useState<number | null>(null);
  const [liveMs, setLiveMs] = useState(0);
  const timerRef = useRef({ start: 0, acc: 0, stamped: false });

  const nameOf = (p: P) => (p === 'p1' ? p1 : p2);

  const startGame = (s?: number) => {
    const resolved =
      s ??
      (seedText.trim() && Number.isFinite(Number(seedText))
        ? Number(seedText)
        : randomSeed());
    const pz = generatePuzzle(resolved);
    setSeed(resolved);
    setPuzzle(pz);
    setGrid(pz.clues.slice());
    setSelected(null);
    setP1Ms(null);
    setP2Ms(null);
    setLiveMs(0);
    setCurrent('p1');
    setPhase('go');
  };

  /* ------- big playful countdown 3, 2, 1, GO! ------- */
  useEffect(() => {
    if (phase !== 'go') return;
    setCount(3);
    const ids = [
      window.setTimeout(() => setCount(2), 750),
      window.setTimeout(() => setCount(1), 1500),
      window.setTimeout(() => setCount(0), 2250),
      window.setTimeout(() => setPhase('play'), 2750),
    ];
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [phase, current]);

  /* ------- timer: 100ms tick, pauses while the tab is hidden ------- */
  useEffect(() => {
    if (phase !== 'play') return;
    timerRef.current = { start: performance.now(), acc: 0, stamped: false };
    setLiveMs(0);
    let id: number;
    const tick = () => {
      if (!document.hidden) {
        const { acc, start, stamped } = timerRef.current;
        // once the grid is completed the clock is frozen at the last digit
        setLiveMs(stamped ? acc : acc + performance.now() - start);
      }
      id = window.setTimeout(tick, 100);
    };
    tick();
    const onVis = () => {
      // only fold elapsed time when the tab becomes visible again, so
      // hidden time never counts toward the race (frozen clock exempt)
      if (!document.hidden && !timerRef.current.stamped) {
        timerRef.current.acc += performance.now() - timerRef.current.start;
        timerRef.current.start = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [phase, current]);

  /* ------- detect a valid solve, freeze the time ------- */
  useEffect(() => {
    if (phase !== 'play' || !puzzle) return;
    if (!isSolved(grid, puzzle.solution)) return;
    // The clock was stamped at the last digit (see applyDigit) — or, if
    // the solve arrived some other way, stamp it here as a fallback.
    const { acc, start, stamped } = timerRef.current;
    if (!stamped) {
      timerRef.current.acc = acc + performance.now() - start;
      timerRef.current.stamped = true;
    }
    const t = timerRef.current.acc;
    playWinChime();
    if (current === 'p1') {
      setP1Ms(t);
      setComic(COMICS[Math.floor(Math.random() * COMICS.length)]);
      celebrateWin(`${p1} crushed it in ${formatTime(t)}!`);
      setPhase('swap');
    } else {
      setP2Ms(t);
      const first = p1Ms !== null ? Math.min(t, p1Ms) : t;
      const w: P | null = p1Ms === null || t === p1Ms ? null : t < p1Ms ? 'p2' : 'p1';
      celebrateWin(
        w ? `${w === 'p1' ? p1 : p2} took the grid crown in ${formatTime(first)}!` : 'Both doves landed in a dead heat!',
      );
      setPhase('done');
    }
  }, [grid, puzzle, phase, current, p1, p2]);

  /* ------- P1 solved → burst, then hand the phone to P2 ------- */
  useEffect(() => {
    if (phase !== 'swap' || !puzzle) return;
    const id = window.setTimeout(() => {
      // hand P2 the SAME puzzle but a fresh (unsolved) grid
      setGrid(puzzle.clues.slice());
      setSelected(null);
      setCurrent('p2');
      setPhase('go');
    }, 2000);
    return () => window.clearTimeout(id);
  }, [phase, puzzle]);

  /** Set a digit on the selected cell. Side effects (clock stamping) live
   *  outside the state updater so the updater stays pure. */
  const applyDigit = (d: number) => {
    if (phase !== 'play' || selected === null || !puzzle) return;
    if (puzzle.clues[selected] !== 0) return; // givens are sacred
    const ng = grid.slice();
    ng[selected] = d;
    setGrid(ng);
    // If this digit completes the grid, freeze the clock on this exact
    // keystroke so the solve time is precise (not a late effect read).
    if (isSolved(ng, puzzle.solution)) {
      timerRef.current.acc += performance.now() - timerRef.current.start;
      timerRef.current.stamped = true;
    }
  };

  const eraseCell = () => {
    if (phase !== 'play' || selected === null || !puzzle) return;
    if (puzzle.clues[selected] !== 0) return;
    const ng = grid.slice();
    ng[selected] = 0;
    setGrid(ng);
  };

  /* ------- physical keyboard support (1-6, backspace, esc) ------- */
  useEffect(() => {
    if (phase !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '6') {
        applyDigit(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        eraseCell();
      } else if (e.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // applyDigit/eraseCell close over these; list the source values so the
    // listener always sees the current grid (no stale-closure on repeat taps)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, selected, grid, puzzle]);

  const conflicts = useMemo(
    () => (puzzle ? getConflicts(grid).cells : new Set<number>()),
    [grid, puzzle],
  );

  const frozenTime = current === 'p1' ? (p1Ms ?? liveMs) : (p2Ms ?? liveMs);
  const winner: P | null =
    p1Ms !== null && p2Ms !== null && p1Ms !== p2Ms ? (p1Ms < p2Ms ? 'p1' : 'p2') : null;
  const diff = p1Ms !== null && p2Ms !== null ? Math.abs(p1Ms - p2Ms) : 0;

  const showGrid = phase !== 'idle';

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button
        onClick={() => router.push('/games')}
        className="mb-6 flex items-center gap-2 text-pink-700/80 hover:text-pink-500"
      >
        <ArrowLeft size={20} /> Back to Games
      </button>

      {/* ============ IDLE ============ */}
      {phase === 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto mt-16 max-w-2xl text-center"
        >
          <div className="mx-auto mb-6 grid w-fit grid-cols-6 gap-px overflow-hidden rounded-2xl border-2 border-pink-300 bg-pink-300 shadow-sm">
            {Array.from({ length: 36 }, (_, i) => {
              const r = Math.floor(i / 6);
              const c = i % 6;
              const heart = i === 16;
              const blank = !heart && i % 7 === 0;
              return (
                <div
                  key={i}
                  className="flex aspect-square w-8 items-center justify-center bg-white text-sm font-bold text-pink-600 md:w-9"
                >
                  {heart ? '💖' : blank ? '' : ((r + c) % 6) + 1}
                </div>
              );
            })}
          </div>
          <h1 className="mb-4 text-5xl font-bold text-pink-700">
            Mini Sudoku <span className="align-middle text-4xl">🔢</span>
          </h1>
          <p className="mb-3 text-lg text-pink-700/80">
            Finish the 6x6 grid before your partner does. Become unbearable for the day.
          </p>
          <p className="mb-8 text-sm text-pink-700/60">
            Fill every row, column and 2x3 box with 1–6. Same puzzle for both of you — the
            faster finisher wins. Clashes glow red automatically.
          </p>
          <div className="mx-auto mb-4 max-w-xs space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-2xl bg-pink-100 text-center text-pink-700 placeholder-pink-300 outline-none"
              style={{ padding: '0.75rem 1rem' }}
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder="Your better half's name"
              className="w-full rounded-2xl bg-pink-100 text-center text-pink-700 placeholder-pink-300 outline-none"
              style={{ padding: '0.75rem 1rem' }}
            />
            <input
              value={seedText}
              onChange={(e) => setSeedText(e.target.value)}
              placeholder="Puzzle seed (optional — blank = surprise)"
              className="w-full rounded-2xl bg-white text-center text-pink-700 placeholder-pink-300 outline-none ring-1 ring-pink-200"
              style={{ padding: '0.75rem 1rem' }}
            />
          </div>
          <button
            onClick={() => startGame()}
            className="mx-auto flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-8 py-4 font-semibold text-white shadow-md"
          >
            <Play size={20} /> Start the Race
          </button>
        </motion.div>
      )}

      {/* ============ GO / PLAY / SWAP (grid screens) ============ */}
      {showGrid && puzzle && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mx-auto max-w-lg text-center"
        >
          {/* HUD */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="rounded-full border border-pink-200 bg-white px-4 py-2 text-sm font-semibold text-pink-700 shadow-sm">
              Puzzle #{seed % 100000}
            </span>
            <span
              className={`flex items-center gap-1.5 rounded-full px-4 py-2 font-semibold text-white shadow-md ${
                current === 'p1' ? 'bg-pink-500' : 'bg-rose-500'
              }`}
            >
              {current === 'p2' && <Crown size={14} />}
              {nameOf(current)} is typing
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 font-mono text-sm font-bold text-pink-700 shadow-sm ring-1 ring-pink-200">
              <Timer size={15} className="text-pink-500" />
              {phase === 'play' ? formatTime(liveMs) : formatTime(frozenTime)}
            </span>
          </div>

          {current === 'p2' && p1Ms !== null && (
            <div className="mb-3 text-sm font-semibold text-pink-700/70">
              {p1} already banked {formatTime(p1Ms)} — beat it!
            </div>
          )}

          {/* The grid */}
          <div className="mx-auto grid w-full max-w-[360px] grid-cols-6 overflow-hidden rounded-2xl border-2 border-pink-300 bg-white shadow-md">
            {grid.map((v, i) => {
              const r = Math.floor(i / 6);
              const c = i % 6;
              const given = puzzle.clues[i] !== 0;
              const isSel = selected === i;
              const isConflict = conflicts.has(i) && v !== 0;
              const rightBorder =
                c === 5 ? '' : c === 2 ? 'border-r-2 border-r-pink-300' : 'border-r border-r-pink-100';
              const bottomBorder =
                r === 5
                  ? ''
                  : r === 1 || r === 3
                    ? 'border-b-2 border-b-pink-300'
                    : 'border-b border-b-pink-100';
              return (
                <motion.button
                  key={i}
                  whileTap={{ scale: 0.82 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                  onClick={() => setSelected(i)}
                  className={`flex aspect-square select-none items-center justify-center text-2xl font-bold transition-colors duration-150 md:text-3xl ${rightBorder} ${bottomBorder} ${
                    isConflict
                      ? 'bg-red-50 text-red-500'
                      : isSel
                        ? 'bg-pink-100 ring-2 ring-inset ring-pink-400'
                        : 'bg-white'
                  } ${given ? 'text-pink-700' : 'text-rose-500'}`}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {v !== 0 ? (
                      <motion.span
                        key={v}
                        initial={{ scale: 0.3, rotate: -20 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0.3, opacity: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                        className="inline-block"
                      >
                        {v}
                      </motion.span>
                    ) : (
                      <motion.span key="blank" className="text-pink-200">
                        ·
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              );
            })}
          </div>

          {conflicts.size > 0 && phase === 'play' && (
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-3 text-sm font-semibold text-red-500"
            >
              Oof — those numbers are clashing in their row, column or box!
            </motion.p>
          )}

          {/* Number pad */}
          {phase === 'play' && (
            <div className="mx-auto mt-4 grid max-w-[360px] grid-cols-3 gap-2.5">
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <motion.button
                  key={d}
                  whileTap={{ scale: 0.85 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                  onClick={() => applyDigit(d)}
                  className="aspect-square rounded-2xl border-2 border-pink-200 bg-white text-2xl font-bold text-pink-600 shadow-sm"
                >
                  {d}
                </motion.button>
              ))}
              <motion.button
                whileTap={{ scale: 0.9, rotate: -3 }}
                transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                onClick={eraseCell}
                className="col-span-3 flex items-center justify-center gap-2 rounded-2xl border-2 border-rose-300 bg-white py-3 font-semibold text-rose-500 shadow-sm"
              >
                <Eraser size={18} /> Backspace
              </motion.button>
            </div>
          )}
        </motion.div>
      )}

      {/* ============ COUNTDOWN OVERLAY ============ */}
      <AnimatePresence>
        {phase === 'go' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-pink-50/70 backdrop-blur-[2px]"
          >
            <AnimatePresence mode="popLayout">
              <motion.div
                key={count}
                initial={{ scale: 0.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.9, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 14 }}
                className={count === 0 ? 'text-8xl font-black text-rose-500' : 'text-9xl font-black text-pink-500'}
              >
                {count === 0 ? 'GO!' : count}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============ SWAP BURST (P1 solved → P2's turn) ============ */}
      <AnimatePresence>
        {phase === 'swap' && (
          <ComicBurst
            word={comic}
            sub={`${p1} is done! Now ${p2}, same puzzle, same stakes.`}
          />
        )}
      </AnimatePresence>

      {/* ============ DONE ============ */}
      {phase === 'done' && p1Ms !== null && p2Ms !== null && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18 }}
          className="mx-auto max-w-2xl text-center"
        >
          <Trophy className="mx-auto mb-4 h-20 w-20 text-amber-400" fill="currentColor" />
          {winner ? (
            <>
              <h2 className="mb-1 text-4xl font-bold text-pink-700">
                {nameOf(winner)} wins the grid!
              </h2>
              <p className="mb-6 text-pink-700/80">
                Faster by {formatTime(diff)} — and now they will not let you live it down.
              </p>
            </>
          ) : (
            <>
              <h2 className="mb-1 text-4xl font-black text-pink-700">SO CLOSE!</h2>
              <p className="mb-6 text-pink-700/80">
                {formatTime(p1Ms)} vs {formatTime(p2Ms)} — a dead heat. The grid is impressed.
              </p>
            </>
          )}
          <div className="mb-8 rounded-3xl border border-pink-200 bg-pink-100 p-8">
            <div className="mx-auto mb-4 w-fit -rotate-2 rounded-2xl border-2 border-pink-400 bg-white px-6 py-3 text-3xl font-black text-pink-600 shadow-sm">
              {winner ? '🏆 Grid Champion' : '🤝 Perfectly Matched'}
            </div>
            <div className="mx-auto grid max-w-sm grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="truncate font-semibold text-pink-700">{p1}</div>
                <div className="font-mono text-2xl font-bold text-pink-600">
                  {formatTime(p1Ms)}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <div className="truncate font-semibold text-pink-700">{p2}</div>
                <div className="font-mono text-2xl font-bold text-rose-500">
                  {formatTime(p2Ms)}
                </div>
              </div>
            </div>
            <p className="mt-6 text-sm italic text-pink-700/80">
              "Two doves, one grid. Only one can be unbearable all day."
            </p>
          </div>
          <div className="flex justify-center gap-4">
            <button
              onClick={() => startGame(randomSeed())}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-3 font-semibold text-white shadow-md"
            >
              <RotateCcw size={18} /> Rematch (new puzzle)
            </button>
            <Link
              href="/games"
              className="rounded-2xl bg-white px-6 py-3 font-semibold text-pink-700 shadow-sm ring-1 ring-pink-200"
            >
              More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
