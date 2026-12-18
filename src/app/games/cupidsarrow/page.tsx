'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';

const GAME_W = 500;
const GAME_H = 600;
const ARCHER_X = 60;
const ARROW_SPEED = 8;
const TARGETS = [
  { label: '💕', points: 10 },
  { label: '💖', points: 20 },
  { label: '💗', points: 15 },
  { label: '💘', points: 25 },
  { label: '💝', points: 30 },
  { label: '👑', points: 50 },
  { label: '⭐', points: 35 },
  { label: '🏆', points: 40 },
];

type Arrow = { x: number; y: number; vx: number; vy: number; id: number; _used?: boolean };
type Target = { x: number; y: number; type: number; id: number; hit?: boolean };
const LAUNCH_X = ARCHER_X + 30;
const LAUNCH_Y = GAME_H / 2 + 20;

export default function CupidsArrowPage() {
  const [state, setState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [best, setBest] = useState(0);
  const [combo, setCombo] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arrowsRef = useRef<Arrow[]>([]);
  const targetsRef = useRef<Target[]>([]);
  const aimRef = useRef({ x: 1, y: 0 });
  const scoreRef = useRef(0);
  const bestRef = useRef(0);
  const targetIdRef = useRef(0);
  const arrowIdRef = useRef(0);

  useEffect(() => {
    const b = localStorage.getItem('cupidsarrow_best');
    if (b) {
      const n = Number(b);
      bestRef.current = n;
      setBest(n);
    }
  }, []);

  const spawnTarget = useCallback(() => {
    if (targetsRef.current.length > 5) return;
    const type = Math.floor(Math.random() * TARGETS.length);
    const y = 80 + Math.random() * (GAME_H - 200);
    targetsRef.current.push({ x: GAME_W - 80, y, type, id: targetIdRef.current++ });
  }, []);

  const startGame = useCallback(() => {
    arrowsRef.current = [];
    targetsRef.current = [];
    aimRef.current = { x: 1, y: 0 };
    scoreRef.current = 0;
    setScore(0);
    setCombo(0);
    setTimeLeft(30);
    setState('playing');
  }, []);

  const shoot = useCallback(() => {
    if (state !== 'playing') return;
    const a = aimRef.current;
    arrowsRef.current.push({
      x: LAUNCH_X,
      y: LAUNCH_Y,
      vx: a.x * ARROW_SPEED,
      vy: a.y * ARROW_SPEED,
      id: arrowIdRef.current++,
    });
  }, [state]);

  useEffect(() => {
    if (state !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let remaining = 30;
    const timer = setInterval(() => {
      remaining -= 1;
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        if (scoreRef.current > bestRef.current) {
          bestRef.current = scoreRef.current;
          setBest(scoreRef.current);
          localStorage.setItem('cupidsarrow_best', String(scoreRef.current));
        }
        setState('finished');
      }
    }, 1000);

    const spawnInterval = setInterval(() => spawnTarget(), 1200);

    let running = true;
    let raf = 0;
    const loop = () => {
      if (!running) return;

      // advance + cull arrows
      for (const a of arrowsRef.current) {
        a.x += a.vx;
        a.y += a.vy;
      }
      arrowsRef.current = arrowsRef.current.filter(
        (a) => a.x < GAME_W + 50 && a.x > -50 && a.y < GAME_H + 50 && a.y > -50,
      );

      // drift hearts toward the archer, drop ones that left the field
      for (const t of targetsRef.current) t.x -= 1.5;
      targetsRef.current = targetsRef.current.filter((t) => t.x > -60 && !t.hit);

      // collisions
      let hitScore = 0;
      let hitCombo = 0;
      for (const t of targetsRef.current) {
        const hitArrow = arrowsRef.current.find(
          (a) => !a._used && Math.abs(a.x - t.x) < 35 && Math.abs(a.y - t.y) < 35,
        );
        if (hitArrow) {
          hitArrow._used = true;
          t.hit = true;
          hitCombo++;
          hitScore += TARGETS[t.type].points * Math.min(hitCombo, 5);
        }
      }
      if (hitScore > 0) {
        setScore((s) => {
          const ns = s + hitScore;
          scoreRef.current = ns;
          return ns;
        });
        setCombo(hitCombo);
      }

      // draw
      ctx.clearRect(0, 0, GAME_W, GAME_H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, GAME_W, GAME_H);
      ctx.fillStyle = '#fdf2f8';
      ctx.fillRect(0, 0, ARCHER_X + 60, GAME_H);

      // archer + aim guide
      ctx.font = '34px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💘', LAUNCH_X, LAUNCH_Y);
      ctx.strokeStyle = 'rgba(219, 39, 119, 0.5)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(LAUNCH_X, LAUNCH_Y);
      ctx.lineTo(LAUNCH_X + aimRef.current.x * 80, LAUNCH_Y + aimRef.current.y * 80);
      ctx.stroke();
      ctx.setLineDash([]);

      // hearts
      for (const t of targetsRef.current) {
        ctx.font = '32px serif';
        ctx.fillText(TARGETS[t.type].label, t.x, t.y);
      }

      // arrows
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 3;
      for (const a of arrowsRef.current) {
        if (a._used) continue;
        ctx.beginPath();
        ctx.moveTo(a.x - a.vx * 1.5, a.y - a.vy * 1.5);
        ctx.lineTo(a.x, a.y);
        ctx.stroke();
        ctx.font = '14px serif';
        ctx.fillText('💖', a.x, a.y);
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      clearInterval(timer);
      clearInterval(spawnInterval);
    };
  }, [state, spawnTarget]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (state === 'idle') startGame();
        else if (state === 'playing') shoot();
      }
    },
    [state, startGame, shoot],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
      <div className="min-h-screen p-4 md:p-8 flex flex-col items-center">
        <div className="w-full max-w-lg">
          <div className="flex items-center justify-between mb-4">
            <Link href="/games" className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 transition">
              <ArrowLeft size={20} /> Back
            </Link>
            <h1 className="text-2xl font-bold text-pink-700 flex items-center gap-2">
              <Sparkles className="text-yellow-400" /> Cupid's Arrow
            </h1>
            <div className="w-16" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl p-4 shadow-2xl border border-pink-100"
          >
            <div className="flex justify-between items-center mb-3">
              <div>
                <div className="text-pink-500 text-xs uppercase">Score</div>
                <div className="text-2xl font-bold text-gray-900">{score}</div>
              </div>
              <div>
                <div className="text-pink-500 text-xs uppercase">Best</div>
                <div className="text-2xl font-bold text-pink-600">{best}</div>
              </div>
              <div>
                <div className="text-pink-500 text-xs uppercase">Time</div>
                <div className={`text-2xl font-bold ${timeLeft <= 10 ? 'text-red-500 animate-pulse' : 'text-gray-900'}`}>
                  {timeLeft}s
                </div>
              </div>
            </div>

            <div className="relative">
              <canvas
                ref={canvasRef}
                width={GAME_W}
                height={GAME_H}
                className="w-full rounded-2xl cursor-pointer bg-white border border-pink-100"
                style={{ aspectRatio: `${GAME_W}/${GAME_H}` }}
                onPointerMove={(e) => {
                  const c = canvasRef.current;
                  if (!c) return;
                  const rect = c.getBoundingClientRect();
                  const dx = e.clientX - (rect.left + (rect.width * LAUNCH_X) / GAME_W);
                  const dy = e.clientY - (rect.top + (rect.height * LAUNCH_Y) / GAME_H);
                  const len = Math.hypot(dx, dy);
                  if (len < 4) return;
                  aimRef.current = { x: dx / len, y: dy / len };
                }}
                onClick={() => {
                  if (state === 'idle') startGame();
                  else if (state === 'playing') shoot();
                }}
              />

              <AnimatePresence>
                {state === 'idle' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={startGame}
                    className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 rounded-2xl cursor-pointer"
                  >
                    <Sparkles className="text-yellow-400 mb-3" size={48} />
                    <p className="text-white text-lg font-bold">Click or Space to Shoot</p>
                    <p className="text-white/70 text-sm">Move the mouse to aim, click to fire. Hit the hearts for points!</p>
                  </motion.div>
                )}

                {state === 'finished' && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 rounded-2xl"
                  >
                    <Trophy className="text-yellow-400 mb-2" size={48} />
                    <h2 className="text-2xl font-bold text-white mb-1">
                      {score >= 200 ? '🏆 Cupid Champion!' : score >= 100 ? '💖 Great Shot!' : '💕 Nice Aim!'}
                    </h2>
                    <p className="text-white/80 mb-4">Score: {score}</p>
                    <button
                      onClick={startGame}
                      className="px-6 py-3 bg-pink-500 text-white rounded-xl font-bold flex items-center gap-2"
                    >
                      <RotateCcw size={18} /> Play Again
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>
    
);
}
