'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import Link from 'next/link';

export default function CoupleReflexPage() {
  const [state, setState] = useState<'idle' | 'countdown' | 'playing' | 'result' | 'finished'>('idle');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [waitStart, setWaitStart] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [countdown, setCountdown] = useState('');
  const [times, setTimes] = useState<number[]>([]);

  useEffect(() => {
    const b = localStorage.getItem('couplereflex_best');
    if (b) setBest(Number(b));
  }, []);

  const genRef = useRef(0);
  const pendingRef = useRef(0);

  const startRound = useCallback((gen: number) => {
    if (pendingRef.current) { clearTimeout(pendingRef.current); pendingRef.current = 0; }
    setState('countdown');
    setResult(null);
    setCountdown('Get Ready...');

    setTimeout(() => {
      if (genRef.current !== gen) return;
      setCountdown('Wait for 💕!');
      setTimeout(() => {
        if (genRef.current !== gen) return;
        setState('playing');
        setWaitStart(performance.now());
        setCountdown('💕');
      }, 1000 + Math.random() * 1000);
    }, 800);
  }, []);

  const startGame = useCallback(() => {
    const g = ++genRef.current;
    setRound(0);
    setScore(0);
    setTimes([]);
    startRound(g);
  }, [startRound]);

  const advanceAfter = useCallback((msg: string, nextRound: number, nextScore: number) => {
    setResult(msg);
    setState('result');
    const g = genRef.current;
    pendingRef.current = window.setTimeout(() => {
      pendingRef.current = 0;
      if (genRef.current !== g) return;
      if (nextRound >= 5) {
        setState('finished');
        if (nextScore > best) {
          setBest(nextScore);
          localStorage.setItem('couplereflex_best', String(nextScore));
        }
      } else {
        startRound(g);
      }
    }, 900);
  }, [best, startRound]);

  const handleClick = useCallback(() => {
    if (state === 'idle') {
      startGame();
      return;
    }

    if (state === 'countdown') {
      const g = ++genRef.current;
      const next = round + 1;
      pendingRef.current = window.setTimeout(() => {
        pendingRef.current = 0;
        if (genRef.current !== g) return;
        setRound(next);
        if (next >= 5) {
          setState('finished');
          if (score > best) {
            setBest(score);
            localStorage.setItem('couplereflex_best', String(score));
          }
        } else {
          startRound(g);
        }
      }, 1500);
      setResult('Too soon! Wait for the heart.');
      return;
    }

    if (state === 'playing') {
      const reaction = performance.now() - waitStart;
      const nextScore = score + Math.max(10, 100 - Math.floor(reaction));
      setTimes((t) => [...t, reaction]);
      setScore(nextScore);
      setRound(round + 1);
      advanceAfter(`Reaction: ${Math.floor(reaction)}ms`, round + 1, nextScore);
    }
  }, [state, waitStart, round, score, best, startGame, startRound, advanceAfter]);

  return (
      <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
        <div className="w-full max-w-lg">
          <div className="flex items-center justify-between mb-4">
            <Link href="/games" className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 transition">
              <ArrowLeft size={20} /> Back
            </Link>
            <h1 className="text-2xl font-bold text-pink-700 flex items-center gap-2">
              <Zap className="text-yellow-400" /> Reflex Game
            </h1>
            <div className="w-16" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-6 shadow-2xl border border-pink-100"
          >
            <div className="flex justify-between items-center mb-4">
              <div>
                <div className="text-pink-700/60 text-xs uppercase">Score</div>
                <div className="text-xl font-bold text-gray-900">{score}</div>
              </div>
              <div>
                <div className="text-pink-700/60 text-xs uppercase">Round</div>
                <div className="text-xl font-bold text-gray-900">{Math.min(round + 1, 5)}/5</div>
              </div>
              <div>
                <div className="text-pink-700/60 text-xs uppercase">Best</div>
                <div className="text-xl font-bold text-pink-600">{best}</div>
              </div>
            </div>

            {/* Reaction times */}
            {times.length > 0 && (
              <div className="flex gap-2 mb-3 overflow-x-auto pb-2">
                {times.map((t, i) => (
                  <div key={i} className="flex-shrink-0 bg-rose-50 border border-rose-100 rounded-lg px-3 py-1 text-sm">
                    <span className="text-pink-700/60">R{i + 1}:</span> <span className="text-pink-600">{Math.floor(t)}ms</span>
                  </div>
                ))}
              </div>
            )}

            <motion.div
              animate={{
                backgroundColor:
                  state === 'playing'
                    ? '#ec4899'
                    : state === 'countdown'
                    ? '#7c3aed'
                    : state === 'result'
                    ? '#fce7f3'
                    : '#fdf2f8',
              }}
              onClick={handleClick}
              className="relative rounded-2xl flex flex-col items-center justify-center cursor-pointer select-none"
              style={{ height: 300 }}
            >
              <motion.div
                animate={{ scale: state === 'playing' ? [1, 1.2, 1] : 1 }}
                transition={{ duration: 0.5, repeat: Infinity }}
                className="text-6xl"
              >
                💕
              </motion.div>
              <motion.p
                animate={{ scale: state === 'countdown' ? [1, 1.1, 1] : 1 }}
                transition={{ duration: 0.8, repeat: Infinity }}
                className={`text-2xl font-bold mt-4 ${state === 'countdown' || state === 'playing' ? 'text-white' : 'text-gray-700'}`}
              >
                {countdown || (state === 'idle' ? 'Click to Start' : '')}
              </motion.p>

              {result && (
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-pink-700/80 mt-2"
                >
                  {result}
                </motion.p>
              )}

              {state === 'idle' && round === 0 && (
                <p className="text-gray-400 text-sm mt-2">Click when you see the heart!</p>
              )}
            </motion.div>

            <AnimatePresence>
              {state === 'finished' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-3"
                >
                  <div className="text-center">
                    <Trophy className="text-yellow-400 mx-auto mb-2" size={48} />
                    <h2 className="text-2xl font-bold text-pink-700 mb-1">
                      {score >= 400 ? '🏆 Lightning Fast!' : score >= 250 ? '⚡ Quick!' : '💕 Good!'}
                    </h2>
                    <p className="text-pink-700/70">Average: {times.length > 0 ? Math.floor(times.reduce((a, b) => a + b) / times.length) : 0}ms</p>
                  </div>
                  <button
                    onClick={startGame}
                    className="w-full py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 shadow-lg"
                  >
                    <RotateCcw size={20} /> Play Again
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    
);
}