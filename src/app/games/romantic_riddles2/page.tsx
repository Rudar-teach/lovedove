'use client';
import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Heart, ArrowLeft, Trophy, Play, RotateCcw } from 'lucide-react';
import Link from 'next/link';


const RIDDLES_LIST = [
  { q: "I'm full of holes but can still hold water. What am I?", a: "A sponge" },
  { q: "What has legs but cannot walk?", a: "A table" },
  { q: "What goes up but never comes down?", a: "Age" },
  { q: "What has one eye but cannot see?", a: "A needle" },
  { q: "What gets bigger the more you take away?", a: "A hole" },
];

type GameState = 'idle' | 'playing' | 'finished';

export default function RomanticRiddles2() {
  const router = useRouter();
  const [gameState, setGameState] = useState<GameState>('idle');
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [input, setInput] = useState('');
  const [showAnswer, setShowAnswer] = useState(false);
  const [q, setQ] = useState<typeof RIDDLES_LIST>([]);
  const advanceTimer = useRef<number | null>(null);

  useEffect(() => {
    setQ([...RIDDLES_LIST].sort(() => Math.random() - 0.5).slice(0, 3));
  }, []);

  useEffect(() => () => {
    if (advanceTimer.current !== null) window.clearTimeout(advanceTimer.current);
  }, []);

  const clearAdvance = () => {
    if (advanceTimer.current !== null) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
  };

  const handleSubmit = () => {
    if (showAnswer) return;
    if (input.toLowerCase() === q[current]?.a.toLowerCase()) {
      setScore(s => s + 10);
      next();
    } else {
      setShowAnswer(true);
      advanceTimer.current = window.setTimeout(() => {
        advanceTimer.current = null;
        next();
      }, 1500);
    }
  };

  const next = () => {
    clearAdvance();
    setShowAnswer(false);
    setInput('');
    if (current < q.length - 1) {
      setCurrent(i => i + 1);
    } else {
      setGameState('finished');
    }
  };

  const start = () => {
    setGameState('playing');
    setCurrent(0);
    setScore(0);
    setInput('');
    setShowAnswer(false);
    setQ([...RIDDLES_LIST].sort(() => Math.random() - 0.5).slice(0, 3));
  };

  return (
      <div className="min-h-screen pb-20">
        <nav className="relative z-50">
          <div className="glass-strong border-b border-white/50 sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6">
              <div className="flex justify-between items-center h-16">
                <div className="flex items-center gap-3">
                  <button onClick={() => router.back()} className="p-2 rounded-xl hover:bg-white/60">
                    <ArrowLeft className="w-5 h-5 text-gray-600" />
                  </button>
                  <Link href="/" className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-pink-500 to-purple-500 flex items-center justify-center shadow-lg">
                      <Heart className="w-4 h-4 text-white" fill="white" />
                    </div>
                    <span className="font-display font-black text-xl gradient-text hidden sm:block">Love Dove</span>
                  </Link>
                </div>
                <Link href="/games" className="hidden md:flex items-center gap-2 text-sm text-gray-600 hover:text-pink-600 px-4 py-2 rounded-xl hover:bg-white/60">
                  <ArrowLeft className="w-4 h-4 rotate-180" /> All Games
                </Link>
              </div>
            </div>
          </div>
        </nav>

        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
          {gameState === 'idle' && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center">
              <div className="text-6xl mb-6">🧠</div>
              <h1 className="text-4xl font-display font-black text-gray-900 mb-4">Romantic Riddles 2</h1>
              <p className="text-gray-600 mb-8 text-lg">More romantic riddles!</p>
              <button onClick={start} className="px-10 py-4 bg-gradient-to-r from-pink-500 to-purple-500 rounded-2xl text-pink-700 font-bold text-lg shadow-xl">
                <Play className="w-5 h-5 inline mr-2" /> Start
              </button>
            </motion.div>
          )}

          {gameState !== 'idle' && gameState !== 'finished' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-center text-sm font-medium text-gray-600 mb-4">
                Q {current + 1}/{q.length} &bull; Score: {score}
              </p>
              <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-xl border border-pink-100/60 p-8 mb-6">
                <p className="text-xl font-medium text-gray-900 text-center">{q[current]?.q}</p>
                {showAnswer && (
                  <p className="text-sm text-green-600 text-center mt-3">
                    Answer: {q[current]?.a}
                  </p>
                )}
              </div>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Your answer..."
                className="w-full px-5 py-3.5 rounded-2xl border-2 border-gray-200 bg-white text-center mb-4 outline-none"
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                autoFocus
              />
              <button onClick={handleSubmit} className="w-full px-4 py-3 bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold rounded-xl">
                Submit
              </button>
            </motion.div>
          )}

          {gameState === 'finished' && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
              <div className="text-6xl mb-6">🏆</div>
              <h2 className="text-3xl font-display font-black text-gray-900 mb-4">Done!</h2>
              <p className="text-5xl font-black gradient-text mb-4">{score}</p>
              <button onClick={start} className="px-8 py-3 bg-white/70 rounded-2xl font-bold">
                <RotateCcw className="w-5 h-5 inline mr-2" /> Again
              </button>
            </motion.div>
          )}
        </div>
      </div>
    
);
}
