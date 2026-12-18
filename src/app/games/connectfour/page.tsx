'use client';
import { useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { celebrateWin } from '@/lib/winCelebrate';
import { BLOCKED_BURSTS, NEAR_MISS, WIN_TAUNTS, pickOne } from './data';

const ROWS = 6;
const COLS = 7;
const EMPTY = '';
const P1 = 'pink';
const P2 = 'red';

type Cell = string;
type Player = typeof P1 | typeof P2;
type Board = Cell[][];
type Pos = [number, number];

const freshBoard = (): Board =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(EMPTY));

// Rows are stored top-down (row 0 = top). A chip landing in `col` rests on
// the first empty row from the bottom; -1 means the column is full.
function dropRow(board: Board, col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === EMPTY) return r;
  }
  return -1;
}

// The last move is the only one that can create a 4-in-a-row, so check runs
// through (row, col) in all four directions (horizontal, vertical, both diagonals).
function checkWin(board: Board, row: number, col: number): Pos[] {
  const mover = board[row][col];
  const dirs: Pos[] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  const inB = (r: number, c: number) =>
    r >= 0 && r < ROWS && c >= 0 && c < COLS;
  for (const [dr, dc] of dirs) {
    const cells: Pos[] = [[row, col]];
    for (const s of [1, 2, 3]) {
      const r = row + dr * s;
      const c = col + dc * s;
      if (inB(r, c) && board[r][c] === mover) cells.push([r, c]);
      else break;
    }
    for (const s of [1, 2, 3]) {
      const r = row - dr * s;
      const c = col - dc * s;
      if (inB(r, c) && board[r][c] === mover) cells.unshift([r, c]);
      else break;
    }
    if (cells.length >= 4) return cells;
  }
  return [];
}

interface Burst {
  id: number;
  text: string;
  pos: Pos;
}

export default function ConnectFourPage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'countdown' | 'playing' | 'finished'>('idle');
  const [board, setBoard] = useState<Board>(freshBoard);
  const [turn, setTurn] = useState<Player>(P1);
  const [lastDrop, setLastDrop] = useState<Pos | null>(null);
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [score, setScore] = useState({ p1: 0, p2: 0, ties: 0 });
  const [countdown, setCountdown] = useState(3);
  const [round, setRound] = useState(1);
  const [winner, setWinner] = useState<Player | 'tie' | null>(null);
  const [winLine, setWinLine] = useState<Pos[]>([]);
  const [burst, setBurst] = useState<Burst | null>(null);
  const countdownTimers = useRef<number[]>([]);

  const winSet = useMemo(() => new Set(winLine.map(([r, c]) => `${r}-${c}`)), [winLine]);
  const taunt = useMemo(
    () => (winner && winner !== 'tie' ? pickOne(WIN_TAUNTS) : null),
    [winner]
  );
  const nameOf = (p: Player) => (p === P1 ? p1 || 'Player 1' : p2 || 'Player 2');

  const clearCountdown = () => {
    countdownTimers.current.forEach((id) => clearTimeout(id));
    countdownTimers.current = [];
  };

  const startCountdown = (initial: boolean) => {
    clearCountdown();
    if (!initial) {
      setBoard(freshBoard());
      setLastDrop(null);
      setWinLine([]);
      setWinner(null);
      setTurn(P1);
    }
    setState('countdown');
    const steps = [3, 2, 1, 0]; // 0 renders "GO!"
    steps.forEach((n, i) => {
      countdownTimers.current.push(
        window.setTimeout(() => {
          setCountdown(n);
          if (i === steps.length - 1) {
            countdownTimers.current.push(
              window.setTimeout(() => setState('playing'), 500)
            );
          }
        }, i * 700)
      );
    });
  };

  const select = (col: number) => {
    if (state !== 'playing') return;
    const row = dropRow(board, col);
    if (row === -1) {
      toast(`No room in that column, ${nameOf(turn)}! 💔`);
      return;
    }
    const next = board.map((r) => [...r]) as Board;
    next[row][col] = turn;
    setBoard(next);
    setLastDrop([row, col]);

    const opp: Player = turn === P1 ? P2 : P1;
    const above = row > 0 ? next[row - 1][col] : undefined;
    const win = checkWin(next, row, col);
    if (win.length > 0) {
      setWinner(turn);
      setWinLine(win);
      setScore((s) => ({ ...s, [turn === P1 ? 'p1' : 'p2']: s[turn === P1 ? 'p1' : 'p2'] + 1 }));
      setState('finished');
      celebrateWin(`${nameOf(turn)} connected four!`);
      return;
    }
    if (next[0].every((c) => c !== EMPTY)) {
      setWinner('tie');
      setScore((s) => ({ ...s, ties: s.ties + 1 }));
      setState('finished');
      return;
    }
    // Comic burst per move (one at a time, capped):
    // bottom-row slam = YEET, stacking on own chip = SO CLOSE, blocking the
    // opponent's column = BLOCKED!
    let text = 'YEET!';
    if (above === turn) text = pickOne(NEAR_MISS);
    else if (above === opp) text = pickOne(BLOCKED_BURSTS);
    setBurst({ id: Date.now(), text, pos: [row, col] });
    setTimeout(() => setBurst((b) => (b && b.text === text ? null : b)), 900);
    setTurn(opp);
  };

  const resetAll = () => {
    setScore({ p1: 0, p2: 0, ties: 0 });
    setRound(1);
    startCountdown(false);
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button
        onClick={() => router.push('/games')}
        className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6"
      >
        <ArrowLeft size={20} /> Back to Games
      </button>

      {state === 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-lg mx-auto text-center mt-16"
        >
          <div className="grid grid-cols-7 gap-1.5 max-w-[300px] mx-auto mb-6">
            {Array.from({ length: ROWS * COLS }).map((_, i) => {
              const r = Math.floor(i / COLS);
              const c = i % COLS;
              const chip = r >= 3 && (c + r) % 3 === 0;
              return (
                <div
                  key={i}
                  className={`aspect-square rounded-full ${
                    chip
                      ? r % 2 === 0
                        ? 'bg-gradient-to-br from-pink-400 to-pink-600 shadow-sm'
                        : 'bg-gradient-to-br from-red-400 to-red-600 shadow-sm'
                      : 'bg-white border-2 border-pink-200 shadow-sm'
                  }`}
                />
              );
            })}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-pink-700 mb-3">
            Four in a Row <span aria-hidden>🔴</span>
          </h1>
          <p className="text-pink-700/80 mb-8 text-lg">
            Drop a chip, connect four first, and try to block your partner.
            Pink goes first — good luck, you&apos;ll need it!
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder="Pink's name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder="Red's name"
              className="w-full bg-red-100 text-red-700 placeholder-red-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
          </div>
          <button
            onClick={() => startCountdown(true)}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg shadow-pink-200"
          >
            <Play size={20} /> Start Game
          </button>
        </motion.div>
      )}

      {state !== 'idle' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg mx-auto text-center relative"
        >
          <div className="flex justify-between items-center mb-4">
            <span className="bg-pink-100 border border-pink-200 text-pink-700 px-4 py-2 rounded-full">
              Round {round}
            </span>
            <AnimatePresence mode="popLayout">
              {state === 'playing' ? (
                <motion.span
                  key={turn}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                  className={`px-4 py-2 rounded-full font-semibold text-white shadow-md ${
                    turn === P1 ? 'bg-pink-500' : 'bg-red-500'
                  }`}
                >
                  {nameOf(turn)}&apos;s turn ({turn === P1 ? 'Pink' : 'Red'})
                </motion.span>
              ) : (
                <motion.span
                  key="done"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="px-4 py-2 rounded-full bg-pink-100 border border-pink-200 text-pink-700 font-semibold"
                >
                  {winner === 'tie' ? "It's a tie!" : `Round over!`}
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div className="flex justify-center gap-4 mb-5">
            <div className="bg-pink-500 px-4 py-2 rounded-full text-white shadow-md">
              <span className="font-bold">{p1 || 'Player 1'} (Pink):</span> {score.p1}
            </div>
            <div className="bg-red-500 px-4 py-2 rounded-full text-white shadow-md">
              <span className="font-bold">{p2 || 'Player 2'} (Red):</span> {score.p2}
            </div>
            <div className="bg-pink-100 border border-pink-200 px-4 py-2 rounded-full text-pink-700">
              Ties: {score.ties}
            </div>
          </div>

          {/* Board */}
          <div className="relative bg-white/90 border-2 border-pink-200 rounded-3xl p-3 md:p-4 shadow-xl shadow-pink-100">
            <div className="relative grid grid-cols-7 gap-1.5 md:gap-2">
              {board.map((rowCells, r) =>
                rowCells.map((cell, c) => {
                  const isWin = winSet.has(`${r}-${c}`);
                  const isDrop = lastDrop !== null && lastDrop[0] === r && lastDrop[1] === c;
                  const dropY = `-${(r + 1) * 118}%`;
                  return (
                    <motion.button
                      key={`${r}-${c}`}
                      className="relative"
                      onClick={() => select(c)}
                      disabled={state !== 'playing'}
                      whileTap={state === 'playing' ? { scale: 0.9 } : undefined}
                      aria-label={`Drop chip in column ${c + 1}`}
                    >
                      <div
                        className={`aspect-square rounded-full border-2 transition-colors ${
                          isWin
                            ? 'border-amber-400 bg-amber-100 shadow-lg'
                            : cell === EMPTY
                              ? 'border-pink-200 bg-white shadow-sm'
                              : 'border-pink-200 bg-pink-50 shadow-inner'
                        } ${state === 'playing' ? 'cursor-pointer' : ''}`}
                      />
                      {cell !== EMPTY && (
                        <motion.div
                          initial={
                            isDrop
                              ? { y: dropY, opacity: 0.3 }
                              : { y: 0, opacity: 1 }
                          }
                          animate={{
                            y: 0,
                            opacity: 1,
                            scale: isWin ? 1.1 : 1,
                          }}
                          transition={{
                            type: 'spring',
                            stiffness: 600,
                            damping: 24,
                            mass: 0.7,
                          }}
                          className="absolute inset-1.5 md:inset-2 rounded-full pointer-events-none"
                        >
                          <div
                            className={`w-full h-full rounded-full shadow-md ring-2 ring-white/70 ${
                              cell === P1
                                ? 'bg-gradient-to-br from-pink-400 to-pink-600'
                                : 'bg-gradient-to-br from-red-400 to-red-600'
                            } ${isWin ? 'ring-amber-300' : ''}`}
                          >
                            <div
                              className="absolute inset-0 rounded-full bg-white/25"
                              style={{ clipPath: 'inset(14% 20% 56% 20% round 50%)' }}
                            />
                          </div>
                        </motion.div>
                      )}
                    </motion.button>
                  );
                })
              )}

              {/* comic text burst */}
              <AnimatePresence>
                {burst && state === 'playing' && (
                  <motion.div
                    key={burst.id}
                    initial={{ scale: 0.3, opacity: 0, rotate: -14 }}
                    animate={{ scale: 1, opacity: 1, rotate: -8 }}
                    exit={{ scale: 1.6, opacity: 0, rotate: 8 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                    style={{
                      left: `${((burst.pos[1] + 0.5) / COLS) * 100}%`,
                      top: `${((burst.pos[0] + 0.5) / ROWS) * 100}%`,
                      translate: '-50% -50%',
                    }}
                    className="absolute pointer-events-none z-10 text-2xl md:text-3xl font-black text-pink-600 drop-shadow-lg"
                  >
                    {burst.text}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* countdown overlay */}
              {state === 'countdown' && (
                <div className="absolute inset-0 z-20 flex items-center justify-center rounded-3xl bg-white/70 backdrop-blur-sm">
                  <AnimatePresence mode="popLayout">
                    <motion.div
                      key={countdown}
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1.5, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 14 }}
                      className="text-7xl font-black text-pink-600"
                    >
                      {countdown === 0 ? 'GO!' : countdown}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* finished panel */}
          {state === 'finished' && winner && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              className="mt-6 bg-white border border-pink-200 rounded-3xl p-6 shadow-lg shadow-pink-100"
            >
              {winner === 'tie' ? (
                <>
                  <div className="text-5xl mb-2">🤝</div>
                  <h2 className="text-3xl font-bold text-pink-700 mb-1">
                    Perfectly Matched!
                  </h2>
                  <p className="text-pink-700/80">
                    The board is full and nobody connected four. A tie of hearts!
                  </p>
                </>
              ) : (
                <>
                  <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-2" />
                  <h2 className="text-3xl font-bold text-pink-700 mb-1">
                    {nameOf(winner)} Wins!
                  </h2>
                  <p className="text-pink-700/80 mb-2">{taunt}</p>
                  <div className="flex items-center justify-center gap-2 text-xl">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <Heart
                        key={i}
                        className="text-pink-500 animate-bounce"
                        style={{ animationDelay: `${i * 120}ms` }}
                        fill="currentColor"
                      />
                    ))}
                  </div>
                </>
              )}
              <div className="flex flex-wrap gap-3 justify-center mt-5">
                <button
                  onClick={() => {
                    setRound((r) => r + 1);
                    startCountdown(false);
                  }}
                  className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 shadow-md"
                >
                  <RotateCcw size={18} /> Rematch
                </button>
                <button
                  onClick={resetAll}
                  className="px-6 py-3 bg-pink-100 text-pink-700 border border-pink-200 rounded-2xl flex items-center gap-2"
                >
                  <Sparkles size={18} /> Reset Score
                </button>
                <Link
                  href="/games"
                  className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl"
                >
                  More Games
                </Link>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </div>
  );
}
