'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

const W = 800;
const H = 440;
const PAD_W = 14;
const PAD_H = 92;
const P1_X = 42;
const P2_X = W - 42 - PAD_W;
const BALL_R = 13;
const GRAVITY = 0.14;
const WIN_SCORE = 5;
const KEY_SPEED = 11;
const TAP_SPEED = 14;
const SERVE_WAIT = 90;

const HIT_BURSTS = ['PERFECT!', 'SO CLOSE!', 'LOVE IT!', 'OMG!', 'SOFT SERVE!'];
const BURST_COLORS = ['#ec4899', '#f43f5e', '#f59e0b', '#8b5cf6', '#10b981'];

type Side = 'p1' | 'p2';

interface Burst {
  text: string;
  x: number;
  y: number;
  life: number;
  max: number;
  color: string;
}

interface G {
  py1: number;
  py2: number;
  target1: number | null;
  target2: number | null;
  keys: Set<string>;
  ball: { x: number; y: number; vx: number; vy: number };
  lastTouch: Side;
  serveBy: Side;
  servePause: number;
  score: { p1: number; p2: number };
  bursts: Burst[];
  paused: boolean;
}

const freshG = (): G => ({
  py1: H / 2 - PAD_H / 2,
  py2: H / 2 - PAD_H / 2,
  target1: null,
  target2: null,
  keys: new Set(),
  ball: { x: W * 0.22, y: H * 0.32, vx: 0, vy: 0 },
  lastTouch: 'p1',
  serveBy: 'p1',
  servePause: SERVE_WAIT,
  score: { p1: 0, p2: 0 },
  bursts: [],
  paused: false,
});

const placeServe = (g: G) => {
  g.ball = { x: g.serveBy === 'p1' ? W * 0.22 : W * 0.78, y: H * 0.32, vx: 0, vy: 0 };
  g.lastTouch = g.serveBy;
};

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.55);
  ctx.bezierCurveTo(x + s * 0.95, y + s * 0.05, x + s * 0.75, y - s * 0.6, x, y - s * 0.18);
  ctx.bezierCurveTo(x - s * 0.75, y - s * 0.6, x - s * 0.95, y + s * 0.05, x, y + s * 0.55);
  ctx.closePath();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default function LoveVolleyPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [uiScore, setUiScore] = useState({ p1: 0, p2: 0 });
  const [uiServe, setUiServe] = useState<Side>('p1');
  const [winner, setWinner] = useState<Side | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gRef = useRef<G>(freshG());
  const namesRef = useRef({ p1: 'Player 1', p2: 'Player 2' });

  const startGame = () => {
    namesRef.current = { p1: p1.trim() || 'Player 1', p2: p2.trim() || 'Player 2' };
    gRef.current = freshG();
    setUiScore({ p1: 0, p2: 0 });
    setUiServe('p1');
    setWinner(null);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const g = gRef.current;

    const addBurst = (text: string, x: number, y: number) => {
      g.bursts.push({
        text,
        x,
        y,
        life: 0,
        max: 60,
        color: BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)],
      });
    };

    const pointTo = (side: Side) => {
      g.score[side] += 1;
      addBurst('POINT!', side === 'p1' ? P1_X + 110 : W - P1_X - 110, H / 2 - 40);
      setUiScore({ ...g.score });
      if (g.score[side] >= WIN_SCORE) {
        setWinner(side);
        setPhase('finished');
        celebrateWin(`${namesRef.current[side]} takes the match!`);
        return;
      }
      g.serveBy = g.serveBy === 'p1' ? 'p2' : 'p1';
      setUiServe(g.serveBy);
      placeServe(g);
      g.servePause = SERVE_WAIT;
    };

    const bounce = (side: Side) => {
      const py = side === 'p1' ? g.py1 : g.py2;
      const rel = Math.max(-1.15, Math.min(1.15, (g.ball.y - (py + PAD_H / 2)) / (PAD_H / 2)));
      const dir = side === 'p1' ? 1 : -1;
      g.ball.vx = dir * (4.4 + Math.abs(rel) * 1.5);
      g.ball.vy = -2.9 + rel * 2.5;
      if (side === 'p1') g.ball.x = P1_X + PAD_W + BALL_R + 1;
      else g.ball.x = P2_X - BALL_R - 1;
      g.lastTouch = side;
      if (Math.random() < 0.65) {
        addBurst(HIT_BURSTS[Math.floor(Math.random() * HIT_BURSTS.length)], g.ball.x + dir * 34, g.ball.y - 22);
      }
    };

    const update = () => {
      if (g.keys.has('w')) g.py1 -= KEY_SPEED;
      if (g.keys.has('s')) g.py1 += KEY_SPEED;
      if (g.keys.has('ArrowUp')) g.py2 -= KEY_SPEED;
      if (g.keys.has('ArrowDown')) g.py2 += KEY_SPEED;
      if (g.target1 != null) {
        g.py1 += Math.max(-TAP_SPEED, Math.min(TAP_SPEED, g.target1 - (g.py1 + PAD_H / 2)));
      }
      if (g.target2 != null) {
        g.py2 += Math.max(-TAP_SPEED, Math.min(TAP_SPEED, g.target2 - (g.py2 + PAD_H / 2)));
      }
      g.py1 = Math.max(10, Math.min(H - PAD_H - 10, g.py1));
      g.py2 = Math.max(10, Math.min(H - PAD_H - 10, g.py2));

      if (g.servePause > 0) {
        g.servePause -= 1;
        if (g.servePause === 0) {
          const dir = g.serveBy === 'p1' ? 1 : -1;
          g.ball.vx = dir * (4.6 + Math.random() * 1.3);
          g.ball.vy = -(3.2 + Math.random() * 1.3);
        }
      } else {
        g.ball.vy += GRAVITY;
        g.ball.x += g.ball.vx;
        g.ball.y += g.ball.vy;
        if (g.ball.y < BALL_R + 8) {
          g.ball.y = BALL_R + 8;
          g.ball.vy = Math.abs(g.ball.vy) * 0.85;
        }
        if (
          g.ball.vx < 0 &&
          g.ball.x - BALL_R <= P1_X + PAD_W + 8 &&
          g.ball.x > P1_X &&
          g.ball.y > g.py1 - BALL_R &&
          g.ball.y < g.py1 + PAD_H + BALL_R
        ) {
          bounce('p1');
        }
        if (
          g.ball.vx > 0 &&
          g.ball.x + BALL_R >= P2_X + PAD_W - 8 &&
          g.ball.x < P2_X + PAD_W &&
          g.ball.y > g.py2 - BALL_R &&
          g.ball.y < g.py2 + PAD_H + BALL_R
        ) {
          bounce('p2');
        }
        if (g.ball.y > H + 40) pointTo(g.lastTouch === 'p1' ? 'p2' : 'p1');
      }

      for (const b of g.bursts) b.life += 1;
      g.bursts = g.bursts.filter((b) => b.life < b.max);
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,241,249,0.9)';
      ctx.fillRect(0, 0, W / 2, H);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(W / 2, 0, W / 2, H);
      ctx.strokeStyle = '#f9a8d4';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, W - 8, H - 8);

      // net
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 9]);
      ctx.beginPath();
      ctx.moveTo(W / 2, 26);
      ctx.lineTo(W / 2, H - 26);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(W / 2, 22, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(W / 2, H - 22, 7, 0, Math.PI * 2);
      ctx.fill();

      // paddles
      ctx.fillStyle = '#ec4899';
      roundRect(ctx, P1_X, g.py1, PAD_W, PAD_H, 7);
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      roundRect(ctx, P2_X, g.py2, PAD_W, PAD_H, 7);
      ctx.fill();

      // heart ball
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#f43f5e';
      heartPath(ctx, g.ball.x, g.ball.y, BALL_R * 1.35);
      ctx.fillStyle = '#f43f5e';
      ctx.fill();
      ctx.restore();

      if (g.servePause > 0) {
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillStyle = '#ec4899';
        ctx.textAlign = 'center';
        ctx.fillText(`${namesRef.current[g.serveBy]}'s serve`, g.ball.x, g.ball.y - 34);
      }

      // comic bursts
      for (const b of g.bursts) {
        const t = b.life / b.max;
        ctx.globalAlpha = 1 - t;
        ctx.font = `900 ${Math.round(18 + 10 * Math.sin(Math.PI * t))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        const y = b.y - t * 24;
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(b.text, b.x, y);
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, b.x, y);
        ctx.globalAlpha = 1;
      }

      if (g.paused) {
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#be185d';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Paused — switch back to resume', W / 2, H / 2);
      }
    };

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // cap catch-up steps so a slow frame never explodes the physics
      const dt = Math.min((now - last) / 16.667, 3);
      last = now;
      if (!g.paused) {
        for (let i = 0; i < Math.max(1, Math.ceil(dt)); i += 1) update();
      }
      draw();
    };
    raf = requestAnimationFrame(loop);

    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
      g.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    };
    const up = (e: KeyboardEvent) => {
      g.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    };
    const onVis = () => {
      g.paused = document.hidden;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      document.removeEventListener('visibilitychange', onVis);
      g.paused = false;
    };
  }, [phase]);

  const pointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return;
    const g = gRef.current;
    const p = pointerPos(e);
    if (p.x < W / 2) g.target1 = p.y - PAD_H / 2;
    else g.target2 = p.y - PAD_H / 2;
  };

  const onPointerEnd = () => {
    const g = gRef.current;
    g.target1 = null;
    g.target2 = null;
  };

  const serveName = uiServe === 'p1' ? p1 : p2;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-4">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-14">
          <div className="flex justify-center items-center gap-3 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-pink-300 shadow-md flex items-center justify-center text-3xl">🏐</div>
            <Heart className="w-10 h-10 text-rose-400" fill="currentColor" />
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-rose-300 shadow-md flex items-center justify-center text-3xl">💘</div>
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Love Volleyball</h1>
          <p className="text-pink-700/80 mb-6 text-lg">
            A heart arcs over the net. Tap or key your paddle, keep the rally alive, and out-reflex your partner — first to {WIN_SCORE} wins.
          </p>
          <div className="max-w-sm mx-auto mb-4 text-left bg-white border-2 border-pink-200 rounded-2xl p-4 shadow-sm">
            <p className="text-sm font-bold text-pink-700 mb-1">P1 (left) — W / S, or tap the left half</p>
            <p className="text-sm font-bold text-rose-600">P2 (right) — ↑ / ↓, or tap the right half</p>
          </div>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Play size={20} /> Start Match
          </button>
        </motion.div>
      )}

      {phase === 'playing' && (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="max-w-3xl mx-auto text-center">
          <div className="flex justify-center items-center gap-3 mb-4 flex-wrap">
            <span className="bg-pink-500 text-white px-4 py-2 rounded-full font-bold shadow-md">
              {p1} · {uiScore.p1}
            </span>
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">
              Serve: {serveName} · First to {WIN_SCORE}
            </span>
            <span className="bg-rose-500 text-white px-4 py-2 rounded-full font-bold shadow-md">
              {p2} · {uiScore.p2}
            </span>
          </div>
          <div className="bg-white rounded-3xl border-2 border-pink-200 shadow-lg p-2 md:p-3">
            <canvas
              ref={canvasRef}
              onPointerDown={onPointerMove}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none', aspectRatio: `${W} / ${H}` }}
            />
          </div>
          <p className="text-xs text-gray-400 mt-3">
            P1: W/S or tap left · P2: ↑/↓ or tap right — a miss hands the point to the other side.
          </p>
        </motion.div>
      )}

      {phase === 'finished' && winner && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-10">
          <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-4" fill="currentColor" />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">{winner === 'p1' ? p1 : p2} Wins the Match!</h2>
          <p className="text-pink-700/80 mb-6">{uiScore.p1} – {uiScore.p2} · hearts, served and received.</p>
          <div className="bg-pink-100 rounded-3xl p-6 mb-8 border border-pink-200 shadow-sm max-w-sm mx-auto">
            <p className="text-pink-700/80 italic">"Volleyball for two: the ball goes back and forth, but the bragging rights stay."</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={startGame} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2">
              <RotateCcw size={18} /> Rematch
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
