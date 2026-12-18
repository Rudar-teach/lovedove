'use client';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Play, RotateCcw, Sparkles, Lightbulb, Timer, Crown, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Cupcake } from './Cupcake';
import {
  SIZE,
  CELLS,
  REGIONS,
  REGION_INFO,
  CUPCAKES,
  BURSTS,
  CONFLICT_BURSTS,
} from './data';
import { celebrateWin } from '@/lib/winCelebrate';

type Board = (number | null)[];
type Player = 'p1' | 'p2';
const EMPTY: Board = Array(CELLS).fill(null);
const EMPTY_PAIR: [Board, Board] = [EMPTY, EMPTY];

const fmt = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

export default function CuppydokuPage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'countdown' | 'playing' | 'finished'>('idle');
  const [boards, setBoards] = useState<[Board, Board]>(EMPTY_PAIR);
  const [history, setHistory] = useState<[number[], number[]]>([[], []]);
  const [turn, setTurn] = useState<Player>('p1');
  const [selected, setSelected] = useState<number | null>(null);
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [race, setRace] = useState(0);
  const [winner, setWinner] = useState<Player | null>(null);
  const [hintsUsed, setHintsUsed] = useState<Record<Player, boolean>>({ p1: false, p2: false });
  const [hint, setHint] = useState<{ pIdx: 0 | 1; cell: number; type: number } | null>(null);
  const [wiggle, setWiggle] = useState<{ pIdx: 0 | 1; cell: number; key: number } | null>(null);
  const [burst, setBurst] = useState<{ pIdx: 0 | 1; cell: number; text: string; key: number; ok: boolean } | null>(null);
  const [lastPlaced, setLastPlaced] = useState<[number | null, number | null]>([null, null]);
  const [countNum, setCountNum] = useState(3);
  const [round, setRound] = useState(1);

  const nameOf = (p: Player) => (p === 'p1' ? p1 || 'Player 1' : p2 || 'Player 2');
  const pIdxOf = (p: Player): 0 | 1 => (p === 'p1' ? 0 : 1);
  const playerOf = (i: 0 | 1): Player => (i === 0 ? 'p1' : 'p2');

  const canPlace = (b: Board, cell: number, type: number): boolean => {
    const row = Math.floor(cell / SIZE), col = cell % SIZE;
    for (let i = 0; i < CELLS; i++) {
      const t = b[i];
      if (t === type && (Math.floor(i / SIZE) === row || i % SIZE === col || REGIONS[i] === REGIONS[cell])) {
        return false;
      }
    }
    // no two of the SAME cupcake may sit diagonally next to each other
    const dr: number[] = [-1, -1, 1, 1], dc: number[] = [-1, 1, -1, 1];
    for (let k = 0; k < 4; k++) {
      const r2 = row + dr[k], c2 = col + dc[k];
      if (r2 >= 0 && r2 < SIZE && c2 >= 0 && c2 < SIZE && b[r2 * SIZE + c2] === type) return false;
    }
    return true;
  };

  const findHint = (b: Board): { cell: number; type: number } | null => {
    const start = Math.floor(Math.random() * CELLS);
    for (let off = 0; off < CELLS; off++) {
      const cell = (start + off) % CELLS;
      if (b[cell] !== null) continue;
      const tStart = Math.floor(Math.random() * SIZE);
      for (let off2 = 0; off2 < SIZE; off2++) {
        const type = (tStart + off2) % SIZE;
        if (canPlace(b, cell, type)) return { cell, type };
      }
    }
    return null;
  };

  const startGame = useCallback(() => {
    setBoards(EMPTY_PAIR);
    setHistory([[], []]);
    setTurn('p1');
    setSelected(null);
    setRace(0);
    setWinner(null);
    setHintsUsed({ p1: false, p2: false });
    setHint(null);
    setWiggle(null);
    setBurst(null);
    setLastPlaced([null, null]);
    setState('countdown');
  }, []);

  /* Big-playful countdown 3, 2, 1, GO! */
  useEffect(() => {
    if (state !== 'countdown') return;
    setCountNum(3);
    let i = 0;
    const seq = [3, 2, 1, 0];
    const t = window.setInterval(() => {
      i += 1;
      if (i >= seq.length) {
        window.clearInterval(t);
        setState('playing');
        return;
      }
      setCountNum(seq[i]);
    }, 850);
    return () => window.clearInterval(t);
  }, [state]);

  /* Race timer — only runs while playing, pauses when the tab is hidden. */
  useEffect(() => {
    if (state !== 'playing') return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setRace((r) => r + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [state]);

  const wiggly = (pIdx: 0 | 1, cell: number, text: string, ok: boolean) => {
    setWiggle((w) => ({ pIdx, cell, key: (w?.key ?? 0) + 1 }));
    setBurst((b) => ({ pIdx, cell, text, key: (b?.key ?? 0) + 1, ok }));
  };

  /* The real placer — P1 places on board 0 when it's p1's turn, P2 on board 1. */
  const placeActive = (cell: number) => {
    if (state !== 'playing') return;
    const pIdx = pIdxOf(turn);
    const b = boards[pIdx];
    if (b[cell] !== null) {
      wiggly(pIdx, cell, 'TAKEN!', false);
      return;
    }
    if (selected === null) {
      wiggly(pIdx, cell, 'PICK A CUP!', false);
      return;
    }
    const type = selected;
    if (b.filter((x) => x === type).length >= SIZE) {
      wiggly(pIdx, cell, 'ALL EATEN!', false);
      return;
    }
    if (!canPlace(b, cell, type)) {
      wiggly(pIdx, cell, CONFLICT_BURSTS[Math.floor(Math.random() * CONFLICT_BURSTS.length)], false);
      return;
    }
    const next = [...b];
    next[cell] = type;
    const newBoards: [Board, Board] = pIdx === 0 ? [next, boards[1]] : [boards[0], next];
    setBoards(newBoards);
    setHistory((h) => (pIdx === 0 ? [[...h[0], cell], h[1]] : [h[0], [...h[1], cell]]));
    setLastPlaced((lp) => (pIdx === 0 ? [cell, lp[1]] : [lp[0], cell]));
    setHint(null);
    // if that was the last cupcake of this kind, drop it so the player picks a new one
    if (next.filter((x) => x === type).length >= SIZE) setSelected(null);
    wiggly(pIdx, cell, BURSTS[Math.floor(Math.random() * BURSTS.length)], true);
    if (next.every((c) => c !== null)) {
      setWinner(turn);
      setState('finished');
      celebrateWin(`${nameOf(turn)} filled the cuppydoku first!`);
      return;
    }
    setTurn(turn === 'p1' ? 'p2' : 'p1');
    setSelected(null); // each player picks their own cupcake
  };

  const undo = () => {
    if (state !== 'playing') return;
    const pIdx = pIdxOf(turn);
    const stack = history[pIdx];
    const last = stack[stack.length - 1];
    if (last === undefined) return;
    const b = boards[pIdx];
    const next = [...b];
    next[last] = null;
    setBoards(pIdx === 0 ? [next, boards[1]] : [boards[0], next]);
    setHistory((h) => (pIdx === 0 ? [[...h[0].slice(0, -1)], h[1]] : [h[0], [...h[1].slice(0, -1)]]));
    setLastPlaced((lp) => (pIdx === 0 ? [null, lp[1]] : [lp[0], null]));
    setHint(null);
  };

  const showHint = () => {
    if (state !== 'playing' || hintsUsed[turn]) return;
    const pIdx = pIdxOf(turn);
    const h = findHint(boards[pIdx]);
    if (!h) return;
    setHintsUsed((u) => ({ ...u, [turn]: true }));
    setWiggle(null);
    setHint({ pIdx, cell: h.cell, type: h.type });
    setSelected(h.type);
  };

  const rematch = () => {
    setRound((r) => r + 1);
    startGame();
  };

  const progress = (i: 0 | 1) => boards[i].filter((c) => c !== null).length;

  const renderBoard = (pIdx: 0 | 1) => {
    const player = playerOf(pIdx);
    const b = boards[pIdx];
    const active = state === 'playing' && turn === player;
    const used = (t: number) => b.filter((x) => x === t).length;
    return (
      <div className={`w-[240px] transition-opacity ${active ? 'opacity-100' : 'opacity-55'}`}>
        <div className="flex items-center justify-between mb-2 px-1">
          <span className={`text-sm font-bold ${active ? 'text-pink-600' : 'text-pink-400'}`}>
            {nameOf(player)} {active ? '🎯' : ''}
          </span>
          <span className="text-xs font-semibold text-pink-500/80 bg-pink-100 border border-pink-200 rounded-full px-2.5 py-0.5">
            {progress(pIdx)}/{CELLS}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 p-2 bg-white border border-pink-200 rounded-3xl shadow-sm">
          {b.map((cellType, idx) => {
            const reg = REGION_INFO[REGIONS[idx]];
            const hintHere = hint?.pIdx === pIdx && hint?.cell === idx;
            const wigg = wiggle?.pIdx === pIdx && wiggle?.cell === idx ? wiggle : null;
            const burr = burst?.pIdx === pIdx && burst?.cell === idx ? burst : null;
            const isLast = lastPlaced[pIdx] === idx;
            const wiggleKey = wigg ? `w-${wigg.key}` : 'still';
            return (
              <motion.button
                key={idx}
                disabled={!active}
                onClick={() => active && placeActive(idx)}
                onContextMenu={(e) => { e.preventDefault(); if (active) undo(); }}
                whileTap={active ? { scale: 0.95, rotate: cellType !== null ? 4 : 0 } : undefined}
                className="relative aspect-square rounded-xl flex items-center justify-center border-2 transition-colors"
                style={{
                  background: reg.cellBg,
                  borderColor: hintHere ? '#f59e0b' : reg.cellBorder,
                  boxShadow: hintHere ? '0 0 0 3px #fcd34d' : undefined,
                }}
                aria-label={`${reg.name} region cell`}
              >
                {/* keyed so a repeated wiggle on the same cell reliably replays */}
                <motion.div
                  key={wiggleKey}
                  initial={false}
                  animate={
                    wigg
                      ? { x: [0, -3, 3, -2, 0] }
                      : hintHere
                        ? { x: 0, scale: [1, 1.1, 1] }
                        : { x: 0, scale: 1 }
                  }
                  transition={
                    wigg
                      ? { duration: 0.4 }
                      : hintHere
                        ? { repeat: Infinity, duration: 0.5 }
                        : undefined
                  }
                  className="relative w-full h-full flex items-center justify-center"
                >
                  {cellType !== null && (
                    <motion.div
                      key={`cup-${idx}`}
                      initial={isLast ? { scale: 0, rotate: -30 } : false}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 12 }}
                    >
                      <Cupcake style={CUPCAKES[cellType].style} size={30} />
                    </motion.div>
                  )}
                  <AnimatePresence>
                    {burr && (
                      <motion.span
                        key={burr.key}
                        initial={{ opacity: 0, y: 0, scale: 0.5 }}
                        animate={{ opacity: 1, y: -24, scale: 1.15 }}
                        exit={{ opacity: 0, y: -42, scale: 0.8 }}
                        transition={{ duration: 0.7 }}
                        className={`absolute -top-0.5 left-1/2 -translate-x-1/2 text-[10px] font-black tracking-wide whitespace-nowrap ${
                          burr.ok ? 'text-amber-500' : 'text-rose-500'
                        }`}
                      >
                        {burr.text}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              </motion.button>
            );
          })}
        </div>
        {/* per-board cupcake tray: remaining counts for THIS player */}
        <div className="flex justify-center gap-1.5 mt-2">
          {CUPCAKES.map((c, t) => {
            const rem = SIZE - used(t);
            return (
              <motion.button
                key={c.name}
                whileTap={{ scale: 0.9 }}
                disabled={!active || rem === 0}
                onClick={() => active && setSelected(selected === t ? null : t)}
                className={`relative rounded-2xl p-1.5 border-2 transition-all ${
                  active && selected === t
                    ? 'border-pink-400 bg-pink-50 shadow-md scale-110'
                    : active && rem > 0
                      ? 'border-pink-200 bg-white hover:bg-pink-50'
                      : 'border-pink-100 bg-pink-50/50 opacity-40'
                }`}
                aria-label={`${c.name} cupcake, ${rem} left`}
              >
                <Cupcake style={c.style} size={34} />
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                  {rem}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {state === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-10">
          <div className="flex justify-center gap-2 mb-6 flex-wrap">
            {CUPCAKES.map((c) => (
              <motion.div
                key={c.name}
                initial={{ opacity: 0, scale: 0, rotate: -20 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 12, delay: CUPCAKES.indexOf(c) * 0.08 }}
                className="w-16 h-16 bg-white border border-pink-200 rounded-2xl flex items-center justify-center shadow-sm"
              >
                <Cupcake style={c.style} size={48} />
              </motion.div>
            ))}
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-3">Cuppydoku 🧁</h1>
          <p className="text-pink-700/80 mb-2 text-lg">
            One of each cupcake per row, column <span className="font-semibold">and</span> colored region — and no two of
            the same cupcake may snuggle on a diagonal.
          </p>
          <p className="text-pink-700/60 mb-6 text-sm">
            Pass &amp; play: you take turns placing cupcakes, each filling your own board.
            {' '}First to finish a valid cuppydoku takes the crown. ✨
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg">
            <Play size={20} /> Start Game
          </button>
        </motion.div>
      )}

      {state !== 'idle' && (
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="max-w-3xl mx-auto text-center">
          {state === 'countdown' && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-white/70">
              <AnimatePresence mode="wait">
                <motion.div
                  key={countNum}
                  initial={{ scale: 0.3, opacity: 0 }}
                  animate={{ scale: 1.15, opacity: 1 }}
                  exit={{ scale: 1.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 14 }}
                  className="text-8xl font-black text-pink-500"
                >
                  {countNum === 0 ? 'GO!' : countNum}
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {state === 'playing' && (
            <>
              <div className="flex items-center justify-center gap-3 mb-4 flex-wrap">
                <span className="bg-pink-100 border border-pink-200 text-pink-700 px-3 py-1.5 rounded-full text-sm">Round {round}</span>
                <AnimatePresence mode="wait">
                  <motion.span
                    key={turn}
                    initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.6, opacity: 0, rotate: 8 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                    className="px-4 py-1.5 rounded-full font-bold text-white shadow-md bg-pink-500"
                  >
                    {nameOf(turn)}'s turn!
                  </motion.span>
                </AnimatePresence>
                <span className="bg-white border border-pink-200 text-pink-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-1.5 font-bold">
                  <Timer size={14} /> {fmt(race)}
                </span>
              </div>

              {/* region legend */}
              <div className="flex justify-center gap-2 mb-4 flex-wrap">
                {REGION_INFO.map((reg) => (
                  <span key={reg.name} className="text-[11px] font-semibold text-pink-500 flex items-center gap-1">
                    <span className="w-3 h-3 rounded border" style={{ background: reg.cellBg, borderColor: reg.cellBorder }} />
                    {reg.emoji} {reg.name}
                  </span>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-5 sm:items-start justify-center mb-4">
                {renderBoard(0)}
                {renderBoard(1)}
              </div>

              <div className="flex justify-center gap-3">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={showHint}
                  disabled={hintsUsed[turn]}
                  className={`px-5 py-2.5 rounded-2xl font-semibold flex items-center gap-2 text-sm ${
                    hintsUsed[turn]
                      ? 'bg-pink-100 text-pink-300 cursor-not-allowed'
                      : 'bg-amber-400 text-amber-900 shadow-md'
                  }`}
                >
                  <Lightbulb size={16} /> Hint
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={undo}
                  className="px-5 py-2.5 rounded-2xl font-semibold bg-white border border-pink-200 text-pink-700 shadow-sm flex items-center gap-2 text-sm"
                >
                  <Undo2 size={16} /> Undo
                </motion.button>
              </div>
              <p className="text-xs text-pink-400/80 mt-2 mb-1">
                pick a cupcake, tap a cell to place it · right-click / long-press to undo · one free hint each
              </p>
            </>
          )}

          {state === 'finished' && winner && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="mt-4">
              <div className="bg-pink-100 rounded-3xl p-8 border border-pink-200 shadow-sm">
                <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
                  <Crown className="w-14 h-14 text-amber-400 mx-auto mb-3" fill="currentColor" />
                </motion.div>
                <h2 className="text-3xl font-bold text-pink-700 mb-2">{nameOf(winner)} fills the cuppydoku! 🧁</h2>
                <p className="text-pink-700/70 mb-4">Race time: <span className="font-bold text-pink-600">{fmt(race)}</span> — {nameOf(winner === 'p1' ? 'p2' : 'p1')} got {progress(winner === 'p1' ? 1 : 0)}/{CELLS} cupcakes placed.</p>
                <p className="text-pink-700/70 italic">"The sweetest cupcake goes to whoever finished first."</p>
                <div className="flex flex-wrap gap-3 justify-center mt-6">
                  <button onClick={rematch} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 shadow-md">
                    <RotateCcw size={18} /> Rematch
                  </button>
                  <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl font-semibold flex items-center gap-2">
                    <Sparkles size={18} /> More Games
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </div>
  );
}
