'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Eye, Heart, RotateCcw, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

// "Odd One Out" — a grid of identical icons with one subtly different.
// Two players alternate; the first to spot the difference each round scores.
const ICON_SETS = ['💖', '🌹', '💍', '🍫', '🌙', '🥂', '💑', '✨'];
const VARIANTS = ['💗', '🥀', '💒', '🍬', '⭐', '🍾', '👑', '🎆'];
const SIZE = 6; // grid is SIZE x SIZE
const TOTAL_ROUNDS = 8;

type Round = { icon: string; odd: string; oddIndex: number; size: number };

function buildRound(): Round {
  const n = ICON_SETS.length;
  const set = Math.floor(Math.random() * n);
  const oddIndex = Math.floor(Math.random() * SIZE * SIZE);
  // Randomly nudge the odd one's size up or down a little (visual difference).
  const size = [18, 22, 26, 30, 34, 40][Math.floor(Math.random() * 6)];
  return { icon: ICON_SETS[set], odd: VARIANTS[set], oddIndex, size };
}

export default function WhichDifferentPage() {
  const router = useRouter();
  const [round, setRound] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [current, setCurrent] = useState<Round>(buildRound);
  const [flash, setFlash] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);

  const cells = useMemo(
    () => Array.from({ length: SIZE * SIZE }, (_, i) => i),
    []
  );

  const pick = (i: number) => {
    if (finished || flash !== null) return;
    const correct = i === current.oddIndex;
    setFlash(i);
    if (correct) {
      setScores((s) => (turn === 'p1' ? { ...s, p1: s.p1 + 1 } : { ...s, p2: s.p2 + 1 }));
    }
    // Lock the board briefly, then hand the next round to the other player.
    window.setTimeout(() => {
      setFlash(null);
      setTurn((t) => (t === 'p1' ? 'p2' : 'p1'));
      setRound((r) => {
        const next = r + 1;
        if (next >= TOTAL_ROUNDS) setFinished(true);
        return next;
      });
      setCurrent(buildRound());
    }, 650);
  };

  const winner = finished ? (scores.p1 === scores.p2 ? 'draw' : scores.p1 > scores.p2 ? 'p1' : 'p2') : null;

  // Fire the global win celebration once, when a (non-tie) result lands.
  useEffect(() => {
    if (finished && winner !== 'draw') celebrateWin(`Odd One Out: ${winner === 'p1' ? 'Player 1' : 'Player 2'} wins! 💕`);
  }, [finished, winner]);

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {!finished ? (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg mx-auto text-center">
          <div className="flex items-center justify-center gap-2 text-pink-600 mb-2">
            <Eye className="w-5 h-5" />
            <span className="text-sm font-bold uppercase tracking-wide">Odd One Out</span>
          </div>
          <h1 className="text-3xl font-bold text-pink-700 mb-2">Which one is different?</h1>
          <p className="text-pink-700/70 mb-5">
            One {current.icon} is hiding among the rest — tap it before your partner&apos;s turn.
          </p>

          <div className="flex items-center justify-center gap-3 mb-5 flex-wrap">
            <span className={`px-4 py-2 rounded-full font-bold text-white shadow-md ${turn === 'p1' ? 'bg-pink-500' : 'bg-rose-500'}`}>
              Round {round + 1} / {TOTAL_ROUNDS}
            </span>
            <span className="bg-white border-2 border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm font-bold">
              P1 {scores.p1} · P2 {scores.p2}
            </span>
          </div>

          <div className="bg-white rounded-3xl border-2 border-pink-200 shadow-lg p-4">
            <div className="grid grid-cols-4 gap-2.5">
              {cells.map((i) => {
                const isOdd = i === current.oddIndex;
                const showOdd = flash === i;
                return (
                  <motion.button
                    key={i}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => pick(i)}
                    aria-label={isOdd ? 'the odd one' : 'a matching icon'}
                    className={`aspect-square rounded-2xl flex items-center justify-center border-2 transition-colors ${
                      showOdd
                        ? isOdd
                          ? 'bg-amber-100 border-amber-300'
                          : 'bg-rose-50 border-rose-200'
                        : 'bg-white border-pink-100 hover:border-pink-300 hover:bg-pink-50'
                    }`}
                  >
                    <span style={{ fontSize: isOdd ? current.size : 28 }} className={isOdd ? 'opacity-90' : ''}>
                      {isOdd ? current.odd : current.icon}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <AnimatePresence>
            {flash !== null && (
              <motion.p
                key="result"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4 text-sm font-bold"
              >
                {flash === current.oddIndex ? <span className="text-amber-500">Found it! +1 💗</span> : <span className="text-gray-400">Not that one — keep looking 👀</span>}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="max-w-md mx-auto text-center mt-10">
          {winner === 'draw' ? (
            <Heart className="w-16 h-16 text-pink-400 mx-auto mb-4" fill="currentColor" />
          ) : (
            <Trophy className="w-16 h-16 text-amber-400 mx-auto mb-4" />
          )}
          <h2 className="text-3xl font-bold text-pink-700 mb-2">
            {winner === 'draw' ? "It's a tie!" : winner === 'p1' ? 'Player 1 wins!' : 'Player 2 wins!'}
          </h2>
          <p className="text-pink-700/70 mb-6">Final score — P1 {scores.p1} · P2 {scores.p2}</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <button
              onClick={() => { setScores({ p1: 0, p2: 0 }); setTurn('p1'); setRound(0); setFlash(null); setCurrent(buildRound()); setFinished(false); }}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold flex items-center gap-2 shadow-lg shadow-pink-200/50"
            >
              <RotateCcw size={18} /> Play Again
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl font-bold">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
