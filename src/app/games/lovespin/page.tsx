'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Heart, Play, RotateCcw, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

const SEGMENTS: { text: string; color: string }[] = [
  { text: 'Share a compliment', color: '#ec4899' },
  { text: 'Hold hands for a minute', color: '#f43f5e' },
  { text: 'Slow dance to a song', color: '#f9a8d4' },
  { text: 'Recall your favorite date', color: '#fb7185' },
  { text: 'Write a thank-you note', color: '#f472b6' },
  { text: 'Plan a mini adventure', color: '#e11d48' },
  { text: 'Stargaze or watch the rain', color: '#fda4af' },
  { text: 'Do a kind act for each other', color: '#fbcfe8' },
];

const SEGMENTS_PER_TURN = 12;
const SPIN_MS = 3200;

const wedge = (i: number, n: number) => {
  const step = 360 / n;
  const start = i * step - 90;
  const end = start + step;
  const r = 50;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const x1 = r + r * Math.cos(toRad(start));
  const y1 = r + r * Math.sin(toRad(start));
  const x2 = r + r * Math.cos(toRad(end));
  const y2 = r + r * Math.sin(toRad(end));
  return { d: `M50,50 L${x1},${y1} A50,50 0 0 1 ${x2},${y2} Z`, labelAngle: start + step / 2 };
};

export default function LoveSpinPage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'spinning' | 'challenge' | 'finished'>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [round, setRound] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [spin, setSpin] = useState(0);
  const [result, setResult] = useState<number | null>(null);

  const spinNow = () => {
    if (state === 'spinning' || completed >= SEGMENTS_PER_TURN) return;
    // Whole turns, then settle inside the target wedge. The pointer sits at
    // 12 o'clock and wedge i occupies local angles from i*step - 90 to
    // (i+1)*step - 90, so a final rotation of 360*T - i*step - drift with
    // a small drift inside one step parks the pointer inside wedge i.
    // The old formula used a fractional turn plus a 180 offset, which
    // landed the pointer on the adjacent wedge and contradicted the
    // challenge shown.
    const target = Math.floor(Math.random() * SEGMENTS.length);
    const step = 360 / SEGMENTS.length;
    const turns = 4 + Math.floor(Math.random() * 2);
    const drift = Math.min(Math.max(Math.random() * step, 1), step - 1);
    const from = 360 * turns - target * step - drift;
    setSpin(from);
    setState('spinning');
    setResult(target);
    window.setTimeout(() => {
      setState('challenge');
      if (round + 1 >= SEGMENTS_PER_TURN) {
        window.setTimeout(() => {
          celebrateWin('Love wheel complete — what a date! 💗');
          setState('finished');
        }, 2500);
      }
    }, SPIN_MS);
  };

  const markDone = () => {
    if (result === null) return;
    const nextDone = new Set(done);
    nextDone.add(result);
    setDone(nextDone);
    setCompleted(completed + 1);
    setRound((r) => r + 1);
    setResult(null);
    setSpin(0);
    setState('idle');
  };

  const restart = () => {
    setCompleted(0);
    setDone(new Set());
    setRound(0);
    setResult(null);
    setSpin(0);
    setState('idle');
  };

  const progress = `${completed}/${SEGMENTS_PER_TURN}`;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {(state === 'idle' || state === 'spinning') && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center">
          <div className="flex justify-center gap-3 mb-4 flex-wrap">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              disabled={state !== 'idle'}
              placeholder="Player 1 name"
              className="w-40 bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-2.5 outline-none text-center disabled:opacity-60"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              disabled={state !== 'idle'}
              placeholder="Player 2 name"
              className="w-40 bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-2.5 outline-none text-center disabled:opacity-60"
            />
          </div>

          <div className="relative w-72 h-72 mx-auto mb-6 [transform-style:preserve-3d]">
            {/* pointer */}
            <div className="absolute left-1/2 -top-1 z-10 -translate-x-1/2">
              <div className="w-0 h-0 border-l-8 border-r-8 border-t-12 border-l-transparent border-r-transparent border-t-pink-600 drop-shadow-md" />
            </div>
            <svg
              viewBox="0 0 100 100"
              className="w-full h-full drop-shadow-lg"
              style={{ transform: `rotate(${spin}deg)`, transition: state === 'spinning' ? `transform ${SPIN_MS}ms cubic-bezier(0.2,0.7,0.3,1)` : 'transform 0.3s ease' }}
            >
              {SEGMENTS.map((s, i) => {
                const w = wedge(i, SEGMENTS.length);
                return (
                  <path key={i} d={w.d} fill={s.color} stroke="white" strokeWidth="0.75" />
                );
              })}
              <circle cx="50" cy="50" r="14" fill="white" stroke="#fbcfe8" strokeWidth="3" />
              <text x="50" y="55" textAnchor="middle" fontSize="12">💗</text>
            </svg>
          </div>

          <div className="flex justify-center items-center gap-3 mb-6">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">Round {Math.min(round + 1, SEGMENTS_PER_TURN)}/{SEGMENTS_PER_TURN}</span>
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">Done: {progress}</span>
          </div>

          {state === 'idle' ? (
            <button onClick={spinNow} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
              <Play size={20} /> Spin the Wheel
            </button>
          ) : (
            <p className="text-pink-700/80 animate-pulse">The wheel is spinning…</p>
          )}
        </motion.div>
      )}

      {state === 'challenge' && result !== null && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center mt-16">
          <div className="text-5xl mb-4">🎯</div>
          <h2 className="text-3xl font-bold text-pink-700 mb-2">The wheel landed on…</h2>
          <div className="bg-white rounded-3xl p-8 shadow-lg border-2 border-pink-200 mb-6">
            <div
              className="inline-block text-3xl font-bold mb-3 px-6 py-3 rounded-2xl text-white shadow-md"
              style={{ backgroundColor: SEGMENTS[result].color }}
            >
              {SEGMENTS[result].text}
            </div>
            <p className="text-pink-700/80 text-sm">
              {p1} &amp; {p2} — take it together, commit to the challenge, then mark it done.
            </p>
          </div>
          <button onClick={markDone} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Check size={20} /> We Did It!
          </button>
          <p className="text-xs text-pink-700/50 mt-4">{completed} of {SEGMENTS_PER_TURN} challenges completed</p>
        </motion.div>
      )}

      {state === 'finished' && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center">
          <Heart className="w-20 h-20 text-pink-400 mx-auto mb-6" fill="currentColor" />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">All {SEGMENTS_PER_TURN} Challenges Done!</h2>
          <div className="bg-white rounded-3xl p-8 mb-8 border-2 border-pink-200 shadow-lg">
            <div className="text-6xl font-bold text-pink-600">{done.size}</div>
            <p className="text-pink-700/80 mt-2">unique challenges completed by {p1} &amp; {p2}</p>
            <p className="mt-6 text-pink-700/80 italic">"Small promises, kept — that&apos;s how the big ones get built."</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={restart} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2">
              <RotateCcw size={18} /> Spin Again
            </button>
            <Sparkles className="w-5 h-5 text-pink-400 mt-3" />
            <Link href="/games" className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
