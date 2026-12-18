'use client';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Flag, Heart, Play, RotateCcw, Timer, Trophy, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

const PHRASES: { p1: string; p2: string }[] = [
  { p1: 'Love is a journey we travel', p2: 'together, hand in hand.' },
  { p1: 'You are my favorite place', p2: 'to come home to.' },
  { p1: 'Every moment with you', p2: 'is worth keeping.' },
  { p1: 'Our story is still being written,', p2: 'and it is beautiful.' },
  { p1: 'You make the ordinary days', p2: 'feel magical.' },
  { p1: 'Together we turn small moments', p2: 'into big memories.' },
  { p1: 'A lifetime of memories', p2: 'starts with you and me.' },
  { p1: 'No matter where life leads,', p2: 'my heart leads to you.' },
];

const BEST_KEY = 'couplerelay_best';
const fmt = (ms: number) => {
  const s = Math.round(ms) / 1000;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};

export default function CoupleRelayPage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [order, setOrder] = useState<{ p1: string; p2: string }[]>([]);
  const [idx, setIdx] = useState(0);
  const [draft, setDraft] = useState('');
  const [times, setTimes] = useState<{ p1: number; p2: number }[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);
  const segmentStartRef = useRef(0);

  const [best, setBest] = useState<{ total: number; p1: number; p2: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(BEST_KEY);
      return raw ? (JSON.parse(raw) as { total: number; p1: number; p2: number }) : null;
    } catch {
      return null;
    }
  });

  const startGame = () => {
    setOrder([...PHRASES].sort(() => Math.random() - 0.5));
    setIdx(0);
    setTimes([]);
    setDraft('');
    setElapsed(0);
    startRef.current = performance.now();
    segmentStartRef.current = startRef.current;
    setState('playing');
  };

  useEffect(() => {
    if (state !== 'playing') return;
    const t = window.setInterval(() => {
      setElapsed(performance.now() - startRef.current);
    }, 100);
    return () => window.clearInterval(t);
  }, [state]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (state !== 'playing') return;
    const target = idx % 2 === 0 ? order[idx].p1 : order[idx].p2;
    if (draft.trim().toLowerCase() !== target.toLowerCase()) return;
    const segTime = performance.now() - segmentStartRef.current;
    segmentStartRef.current = performance.now();
    const nextTimes = [
      ...times,
      { p1: idx % 2 === 0 ? segTime : 0, p2: idx % 2 === 1 ? segTime : 0 },
    ];
    setTimes(nextTimes);
    setDraft('');
    if (idx + 1 >= order.length) {
      const total = performance.now() - startRef.current;
      setElapsed(total);
      const p1Total = nextTimes.filter((t) => t.p1 > 0).reduce((s, t) => s + t.p1, 0);
      const p2Total = nextTimes.filter((t) => t.p2 > 0).reduce((s, t) => s + t.p2, 0);
      // Best total (fewest segments) persisted locally.
      setBestTotal(total, p1Total, p2Total);
      celebrateWin(`Relay finished in ${fmt(total)}! 💨`);
      setState('finished');
      return;
    }
    setIdx(idx + 1);
  };

  const setBestTotal = (total: number, p1: number, p2: number) => {
    if (best !== null && total >= best.total) return;
    const record = { total, p1, p2 };
    setBest(record);
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(record));
    } catch {
      /* private mode — record just won't persist */
    }
  };

  const p1Total = times.filter((t) => t.p1 > 0).reduce((s, t) => s + t.p1, 0);
  const p2Total = times.filter((t) => t.p2 > 0).reduce((s, t) => s + t.p2, 0);
  const target = order[idx];
  const need = target ? (idx % 2 === 0 ? target.p1 : target.p2) : '';
  const active = idx % 2 === 0 ? p1 : p2;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {state === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-20">
          <div className="flex justify-center items-center gap-3 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-pink-300 shadow-md flex items-center justify-center text-2xl">⌨️</div>
            <Heart className="w-8 h-8 text-pink-400" fill="currentColor" />
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-rose-300 shadow-md flex items-center justify-center text-2xl">⌨️</div>
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Couple Relay Race</h1>
          <p className="text-pink-700/80 mb-8 text-lg">
            8 love phrases, typed in relay: {p1 || 'you'} types the first half, your partner types the second. Fastest combined time wins.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          {best && (
            <p className="text-sm text-pink-700/70 mb-4 flex items-center gap-2 justify-center">
              <Zap size={14} /> Best time: {fmt(best.total)}
            </p>
          )}
          <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Play size={20} /> Start Relay
          </button>
        </motion.div>
      )}

      {state === 'playing' && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center">
          <div className="flex justify-center items-center gap-3 mb-4 flex-wrap">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">
              Phrase {idx + 1}/{order.length}
            </span>
            <span className="bg-gradient-to-r from-pink-500 to-rose-500 text-white px-4 py-2 rounded-full shadow-md flex items-center gap-1.5">
              <Timer size={14} /> {fmt(elapsed)}
            </span>
          </div>

          <div className="flex justify-center gap-2 mb-5">
            {order.map((_, i) => (
              <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < idx ? 'bg-pink-500' : i === idx ? 'bg-rose-400 animate-pulse' : 'bg-pink-200'}`} />
            ))}
          </div>

          <div className="bg-white rounded-3xl p-6 md:p-8 shadow-lg border-2 border-pink-200">
            <span className={`inline-flex px-4 py-1.5 rounded-full text-white text-sm font-semibold mb-4 ${idx % 2 === 0 ? 'bg-pink-500' : 'bg-rose-500'}`}>
              <Flag size={14} className="inline mr-1.5" />
              {active}&apos;s turn — {idx % 2 === 0 ? 'type the first half' : 'type the second half'}
            </span>
            <p className="text-sm text-gray-400 mb-2">Together you are building:</p>
            <div className="bg-pink-50 border-2 border-pink-100 rounded-2xl p-4 mb-4 text-left">
              <p className="text-pink-700 font-medium">
                {times.slice(0, idx).map((_, i) => (i % 2 === 0 ? order[i].p1 : order[i].p2)).join(' ')}
                {idx > 0 && ' '}
                <span className="text-gray-300">{need}</span>
              </p>
            </div>
            <form onSubmit={submit} className="flex flex-col gap-3">
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Type it exactly: "${need}"`}
                className="w-full bg-pink-100 text-pink-800 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-left"
              />
              <button
                type="submit"
                disabled={draft.trim().toLowerCase() !== need.toLowerCase()}
                className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold disabled:opacity-40 flex items-center gap-2 justify-center"
              >
                <Zap size={18} /> Pass the Baton
              </button>
            </form>
          </div>
        </motion.div>
      )}

      {state === 'finished' && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center">
          <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-6" />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">Relay Complete!</h2>
          <div className="bg-white rounded-3xl p-8 mb-8 border-2 border-pink-200 shadow-lg">
            <div className="text-5xl font-bold text-pink-600 mb-1">{fmt(elapsed)}</div>
            <p className="text-pink-700/80">total team time{best ? ` · best ${fmt(best.total)}` : ''}</p>
            <div className="flex justify-center gap-6 mt-6">
              <div>
                <div className="text-2xl font-bold text-pink-600">{fmt(p1Total)}</div>
                <p className="text-xs text-gray-400">{p1}&apos;s time</p>
              </div>
              <div>
                <div className="text-2xl font-bold text-rose-500">{fmt(p2Total)}</div>
                <p className="text-xs text-gray-400">{p2}&apos;s time</p>
              </div>
            </div>
            <p className="mt-6 text-pink-700/80 italic">"Together we type, together we win."</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={startGame} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2">
              <RotateCcw size={18} /> Race Again
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
