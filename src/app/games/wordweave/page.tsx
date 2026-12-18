'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Play, RotateCcw, Sparkles, Timer, Crown } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WEAVE_PUZZLES, type WeavePuzzle } from './data';
import { celebrateWin } from '@/lib/winCelebrate';

type Player = 'p1' | 'p2';
type Phase = 'idle' | 'countdown' | 'playing' | 'finished';

const fmt = (secs: number) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

export default function WordweavePage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [round, setRound] = useState(1);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [turn, setTurn] = useState<Player>('p1');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [winner, setWinner] = useState<Player | null>(null);
  const [race, setRace] = useState(0);
  const [countNum, setCountNum] = useState(3);
  const [wiggle, setWiggle] = useState<{ cell: number; key: number; player: Player } | null>(null);
  const [burst, setBurst] = useState<{ cell: number; key: number; text: string; player: Player } | null>(null);
  const lastPuzzleIdx = useRef(0);

  const puzzle: WeavePuzzle = WEAVE_PUZZLES[puzzleIdx % WEAVE_PUZZLES.length];

  const nameOf = (p: Player) => (p === 'p1' ? p1 || 'Player 1' : p2 || 'Player 2');
  const pIdxOf = (p: Player): 0 | 1 => (p === 'p1' ? 0 : 1);

  const nextPuzzleIdx = () => {
    let n = puzzleIdx + 1;
    if (n >= WEAVE_PUZZLES.length) n = Math.floor(Math.random() * WEAVE_PUZZLES.length);
    return n;
  };

  const startRound = useCallback((idx: number, roundNum: number) => {
    setPuzzleIdx(idx);
    setRound(roundNum);
    setProgress([0, 0]);
    setTurn('p1');
    setWinner(null);
    setRace(0);
    setWiggle(null);
    setBurst(null);
    setPhase('countdown');
  }, []);

  const startGame = () => {
    const idx = Math.floor(Math.random() * WEAVE_PUZZLES.length);
    lastPuzzleIdx.current = idx;
    startRound(idx, 1);
  };

  /* Big-playful countdown 3, 2, 1, GO! */
  useEffect(() => {
    if (phase !== 'countdown') return;
    setCountNum(3);
    let i = 0;
    const seq = [3, 2, 1, 0];
    const t = window.setInterval(() => {
      i += 1;
      if (i >= seq.length) {
        window.clearInterval(t);
        setPhase('playing');
        return;
      }
      setCountNum(seq[i]);
    }, 850);
    return () => window.clearInterval(t);
  }, [phase]);

  /* Race timer — only runs while playing, pauses when the tab is hidden. */
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setRace((r) => r + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const tapCell = (cell: number) => {
    if (phase !== 'playing') return;
    const me = pIdxOf(turn);
    const need = puzzle.path[progress[me]];
    if (cell === need) {
      const next: [number, number] = me === 0 ? [progress[0] + 1, progress[1]] : [progress[0], progress[1] + 1];
      setProgress(next);
      setWiggle(null);
      if (progress[me] + 1 >= puzzle.path.length) {
        setWinner(turn);
        setPhase('finished');
        celebrateWin(`${nameOf(turn)} wove ${puzzle.word} first!`);
        return;
      }
      // keep weaving — correct letter keeps your turn
    } else {
      setWiggle({ cell, key: Date.now(), player: turn });
      setBurst({ cell, key: Date.now(), text: 'MISTAP!', player: turn });
      setTurn(turn === 'p1' ? 'p2' : 'p1'); // wrong letter hands off the loom
    }
  };

  const nextRound = () => startRound(nextPuzzleIdx(), round + 1);
  const rematch = () => startRound(lastPuzzleIdx.current, 1);

  const inPath = (cell: number) => puzzle.path.indexOf(cell);

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-10">
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 12 }}
            className="w-24 h-24 bg-white border border-pink-200 rounded-3xl flex items-center justify-center shadow-sm text-6xl mx-auto mb-6"
          >
            🧵
          </motion.div>
          <h1 className="text-5xl font-bold text-pink-700 mb-3">Word Weave</h1>
          <p className="text-pink-700/80 mb-2 text-lg">Weave the secret word across the 5x5 loom, letter by letter.</p>
          <p className="text-pink-600/70 text-sm mb-6">
            You&apos;re both on the SAME loom and alternate turns. Tap the next letter to keep weaving — a mistap
            hands the loom over. First to finish the word takes the crown. 🧶
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <motion.button
            onClick={startGame}
            whileTap={{ scale: 0.94 }}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Play size={20} /> Start Weaving
          </motion.button>
        </motion.div>
      )}

      {phase !== 'idle' && (
        <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center">
          {phase === 'countdown' && (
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

          {phase === 'playing' && (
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
                    className={`px-4 py-1.5 rounded-full font-bold text-white shadow-md ${turn === 'p1' ? 'bg-pink-500' : 'bg-rose-500'}`}
                  >
                    {nameOf(turn)} is weaving!
                  </motion.span>
                </AnimatePresence>
                <span className="bg-white border border-pink-200 text-pink-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-1.5 font-bold">
                  <Timer size={14} /> {fmt(race)}
                </span>
              </div>

              <div className="flex items-center justify-center gap-4 mb-4 flex-wrap">
                {(['p1', 'p2'] as Player[]).map((pl) => {
                  const i = pIdxOf(pl);
                  const target = puzzle.path.length;
                  const done = progress[i];
                  const isTurn = turn === pl;
                  return (
                    <div key={pl} className="flex items-center gap-2">
                      <span className="text-lg">{pl === 'p1' ? '🧶' : '🪢'}</span>
                      <div className="w-24 bg-pink-100 border border-pink-200 rounded-full h-2.5 overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${pl === 'p1' ? 'bg-pink-500' : 'bg-rose-500'}`}
                          animate={{ width: `${(done / target) * 100}%` }}
                          transition={{ type: 'spring', stiffness: 200, damping: 24 }}
                        />
                      </div>
                      <span className={`text-xs font-bold ${isTurn ? 'text-pink-600' : 'text-pink-400/70'}`}>
                        {done}/{target}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-2 mb-3">
                <span className="text-2xl">{puzzle.emoji}</span>
                <div className="flex gap-1.5">
                  {puzzle.word.split('').map((ch, i) => {
                    const revealed = Math.max(progress[0], progress[1]) > i;
                    return (
                      <span
                        key={`${i}-${ch}`}
                        className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center font-black text-sm ${
                          revealed
                            ? 'bg-pink-500 border-pink-500 text-white'
                            : 'bg-white border-pink-200 text-pink-500'
                        }`}
                      >
                        {revealed ? ch : '?'}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 max-w-sm mx-auto p-3 bg-white border border-pink-200 rounded-3xl shadow-sm">
                {puzzle.grid.split('').map((letter, idx) => {
                  const start = idx === puzzle.path[0];
                  const headMe = progress[0] < puzzle.path.length && puzzle.path[progress[0]] === idx;
                  const doneMe = progress[0] > inPath(idx) && inPath(idx) >= 0;
                  const doneThem = progress[1] > inPath(idx) && inPath(idx) >= 0;
                  const wig = wiggle?.cell === idx ? wiggle : null;
                  const burr = burst?.cell === idx ? burst : null;
                  return (
                    <motion.button
                      key={idx}
                      onClick={() => tapCell(idx)}
                      whileTap={{ scale: 0.9 }}
                      className="relative aspect-square rounded-2xl border-2 flex items-center justify-center text-xl font-black select-none transition-colors"
                      style={{
                        background: start
                          ? '#fef3c7'
                          : doneMe && doneThem
                            ? '#fce7f3'
                            : doneMe
                              ? '#fdf2f8'
                              : doneThem
                                ? '#ffe4e6'
                                : 'white',
                        borderColor: start ? '#f59e0b' : doneMe || doneThem ? '#f9a8d4' : '#fbcfe8',
                        boxShadow: start ? '0 0 0 3px #fde68a' : undefined,
                      }}
                    >
                      <motion.span
                        key={wig ? `w-${wig.key}` : 'still'}
                        animate={wig ? { x: [0, -4, 4, -3, 0], rotate: -8 } : { x: 0, rotate: 0 }}
                        transition={{ duration: 0.35 }}
                      >
                        {letter}
                      </motion.span>
                      {headMe && (
                        <motion.span
                          key={`h-${turn}`}
                          className="absolute -top-1.5 -right-1.5 text-xs"
                          initial={{ scale: 0 }}
                          animate={{ scale: [1, 1.3, 1] }}
                          transition={{ repeat: Infinity, duration: 0.8 }}
                        >
                          {headMe ? (turn === 'p1' ? '🧶' : '🪢') : '💡'}
                        </motion.span>
                      )}
                      <AnimatePresence>
                        {burr && (
                          <motion.span
                            key={burr.key}
                            initial={{ opacity: 0, y: 0, scale: 0.5 }}
                            animate={{ opacity: 1, y: -22, scale: 1.1 }}
                            exit={{ opacity: 0, y: -38, scale: 0.8 }}
                            transition={{ duration: 0.7 }}
                            className="absolute -top-1 left-1/2 -translate-x-1/2 text-[10px] font-black text-rose-500 whitespace-nowrap"
                          >
                            {burr.text}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>
                  );
                })}
              </div>
              <p className="text-xs text-pink-400/80 mt-3">
                tap the glowing next letter · a mistap hands the loom to your partner
              </p>
            </>
          )}

          {phase === 'finished' && winner && (
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="mt-4">
              <div className="bg-pink-100 rounded-3xl p-8 border border-pink-200 shadow-sm">
                <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}>
                  <Crown className="w-14 h-14 text-amber-400 mx-auto mb-3" fill="currentColor" />
                </motion.div>
                <h2 className="text-3xl font-bold text-pink-700 mb-2">{nameOf(winner)} wove {puzzle.word} first! 🧵</h2>
                <p className="text-pink-700/70 mb-1">
                  Race time: <span className="font-bold text-pink-600">{fmt(race)}</span>
                </p>
                <p className="text-pink-700/70 italic">"Every thread you pull is a little piece of us."</p>
                <div className="flex flex-wrap gap-3 justify-center mt-6">
                  <motion.button
                    onClick={nextRound}
                    whileTap={{ scale: 0.94 }}
                    className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 shadow-md"
                  >
                    <RotateCcw size={18} /> Next Weave
                  </motion.button>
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
