'use client';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw } from 'lucide-react';
import Link from 'next/link';

const SCENES = [
  { caption: 'A beautiful sunset at the beach', tiles: ['🌅','🏖️','🐚','⛵','🌊','🦀','🐬','🧴','🐠'] },
  { caption: 'A cozy cabin in the mountains', tiles: ['🏔️','🏕️','🌲','🔥','☕','🪵','🦌','❄️','🌄'] },
  { caption: 'A picnic in a flower garden', tiles: ['🧺','🌸','🍓','🧁','🍇','🌷','🦋','🍞','🍎'] },
  { caption: 'A candlelit dinner for two', tiles: ['🕯️','🍷','🥂','🍽️','💐','🍝','🍮','🧂','🍫'] },
];
const GRID = 3;

export default function LovePuzzlePage() {
  const [state, setState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [sceneIdx, setSceneIdx] = useState(0);
  // pieces[cellIndex] = the tile's home index (0..8). Solved when every
  // tile sits in the cell that carries its own index.
  const [pieces, setPieces] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [swaps, setSwaps] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);

  useEffect(() => {
    const b = localStorage.getItem('puzzlelove_best');
    if (b) setBest(Number(b));
  }, []);

  const startGame = () => {
    const s = Math.floor(Math.random() * SCENES.length);
    setSceneIdx(s);
    const perm = Array.from({ length: GRID * GRID }, (_, i) => i);
    do {
      for (let i = perm.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [perm[i], perm[j]] = [perm[j], perm[i]];
      }
    } while (perm.every((p, i) => p === i)); // never deal an already-solved board
    setPieces(perm);
    setSelected(null);
    setSwaps(0);
    setScore(0);
    setState('playing');
  };

  const handleClick = (idx: number) => {
    if (state !== 'playing') return;
    if (selected === null) {
      setSelected(idx);
    } else if (selected === idx) {
      setSelected(null);
    } else {
      setSwaps(s => s + 1);
      setPieces(prev => {
        const next = [...prev];
        [next[selected], next[idx]] = [next[idx], next[selected]];
        return next;
      });
      setSelected(null);
    }
  };

  useEffect(() => {
    if (state !== 'playing') return;
    if (pieces.length === GRID * GRID && pieces.every((p, i) => p === i)) {
      const earned = Math.max(10, 100 - swaps * 5);
      setScore(earned);
      setState('finished');
      if (earned > best) {
        setBest(earned);
        localStorage.setItem('puzzlelove_best', String(earned));
      }
    }
  }, [pieces, state, swaps, best]);

  const scene = SCENES[sceneIdx];

  return (
      <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
        <div className="w-full max-w-lg">
          <div className="flex items-center justify-between mb-4">
            <Link href="/games" className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 transition">
              <ArrowLeft size={20} /> Back
            </Link>
            <h1 className="text-2xl font-bold text-pink-700 flex items-center gap-2">
              <Heart className="text-pink-400" fill="currentColor" /> Love Puzzle
            </h1>
            <div className="w-16" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-6 shadow-xl border border-pink-100"
          >
            <div className="flex justify-between items-center mb-4">
              <div>
                <div className="text-pink-700/60 text-xs uppercase font-semibold">Score</div>
                <div className="text-xl font-bold text-pink-700">{score}</div>
              </div>
              <div>
                <div className="text-pink-700/60 text-xs uppercase font-semibold">Moves</div>
                <div className="text-xl font-bold text-gray-900">{swaps}</div>
              </div>
              <div>
                <div className="text-pink-700/60 text-xs uppercase font-semibold">Best</div>
                <div className="text-xl font-bold text-pink-600">{best}</div>
              </div>
            </div>

            <div className="bg-pink-50 border border-pink-100 rounded-2xl p-4 mb-4">
              <p className="text-pink-700/80 text-sm text-center mb-3 italic">"{scene.caption}"</p>
              {state === 'playing' && (
                <div
                  className="grid gap-1.5"
                  style={{ gridTemplateColumns: `repeat(${GRID}, 1fr)` }}
                >
                  {pieces.map((pieceNum, idx) => {
                    const correct = pieceNum === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => handleClick(idx)}
                        className={`relative aspect-square rounded-xl flex items-center justify-center transition-all ${
                          selected === idx
                            ? 'ring-4 ring-pink-400 scale-105 bg-pink-100'
                            : correct
                              ? 'bg-green-50 border-2 border-green-300'
                              : 'bg-white border-2 border-pink-200 hover:border-pink-400'
                        }`}
                      >
                        <span className="text-3xl md:text-4xl">{scene.tiles[pieceNum]}</span>
                        <span className={`absolute top-1 left-1.5 text-[10px] font-bold ${correct ? 'text-green-600' : 'text-gray-500'}`}>{pieceNum + 1}</span>
                        <span className="absolute bottom-1 right-1.5 text-[10px] text-gray-400">{idx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {state === 'idle' && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={startGame}
                className="w-full py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 shadow-lg"
              >
                <Play size={20} /> Start Game
              </motion.button>
            )}

            {state === 'playing' && (
              <p className="text-center text-pink-700/60 text-sm">
                Click two tiles to swap them — every tile's pink number (top-left) must sit on its own cell number (bottom-right). 💕
              </p>
            )}

            <AnimatePresence>
              {state === 'finished' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-3"
                >
                  <div className="text-center">
                    <h2 className="text-2xl font-bold text-pink-700 mb-1">
                      {swaps <= 3 ? '🏆 Puzzle Master!' : swaps <= 6 ? '💖 Great Job!' : '💕 Completed!'}
                    </h2>
                    <p className="text-pink-700/70">
                      Score: <span className="text-pink-600 font-bold">{score}</span> in {swaps} moves
                    </p>
                  </div>
                  <button
                    onClick={startGame}
                    className="w-full py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 shadow-lg"
                  >
                    <RotateCcw size={20} /> New Puzzle
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {state === 'idle' && (
              <p className="text-center text-pink-700/60 text-sm mt-2">
                Arrange the 9 tiles of a little love scene. Fewer moves, higher score!
              </p>
            )}
          </motion.div>
        </div>
      </div>

);
}
