'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Eye, Heart, Play, Sparkles, Users, Zap } from 'lucide-react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

const DUELS = [
  { q: 'Would you rather...', a: 'Plan a surprise trip', b: 'Stay in and build a blanket fort' },
  { q: 'Friday night?', a: 'Candlelit dinner at home', b: 'Dancing until the music stops' },
  { q: 'The big move?', a: 'A cozy cottage with a garden', b: 'A high-rise with a city view' },
  { q: 'Movie night pick:', a: 'A heartfelt drama', b: 'A silly feel-good comedy' },
  { q: 'One free hour?', a: 'Coffee, books and quiet', b: 'An adventure out in the world' },
  { q: 'The sweetest gift?', a: 'A handwritten letter', b: 'A surprise concert ticket' },
  { q: 'Rainy afternoon?', a: 'Soup, blanket and a film', b: 'Splash through the puddles' },
];

const pick5 = () => [...DUELS].sort(() => Math.random() - 0.5).slice(0, 5);
const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export default function HeartDuelPage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [rounds, setRounds] = useState(() => pick5());
  const [round, setRound] = useState(0);
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [answers, setAnswers] = useState<{ p1: string; p2: string }>({ p1: '', p2: '' });
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState('');
  const [inSync, setInSync] = useState(0);

  const startGame = () => {
    setRounds(pick5());
    setRound(0);
    setTurn('p1');
    setAnswers({ p1: '', p2: '' });
    setRevealed(false);
    setDraft('');
    setInSync(0);
    setState('playing');
  };

  const lockAnswer = () => {
    const text = draft.trim();
    if (!text || answers[turn]) return;
    const next = turn === 'p1' ? { ...answers, p1: text } : { ...answers, p2: text };
    setAnswers(next);
    setDraft('');
    if (turn === 'p1') {
      setTurn('p2');
      return;
    }
    // P2 locked — reveal together.
    if (normalize(next.p1) === normalize(next.p2)) setInSync((s) => s + 1);
    setRevealed(true);
  };

  const advance = () => {
    if (round + 1 >= rounds.length) {
      setState('finished');
      if (inSync >= 3) celebrateWin('What an in-sync couple! 💞');
      return;
    }
    setAnswers({ p1: '', p2: '' });
    setRevealed(false);
    setTurn('p1');
    setDraft('');
    setRound((r) => r + 1);
  };

  const syncMessage = (score: number) => {
    if (score === 5) return 'Soulmates — hearts on the exact same page!';
    if (score === 4) return 'Super in sync, with one delightful difference.';
    if (score === 3) return 'Good vibes — you match more than you think.';
    if (score === 2) return 'Different in interesting ways — worth talking about.';
    return 'Wildly different, beautifully so. Differences make sparks!';
  };

  const duel = rounds[round];

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {state === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-20">
          <div className="flex justify-center items-center gap-3 mb-6">
            <div className="w-16 h-16 rounded-2xl bg-white border-2 border-pink-300 shadow-md flex items-center justify-center text-3xl">🤫</div>
            <Heart className="w-10 h-10 text-pink-400" fill="currentColor" />
            <div className="w-16 h-16 rounded-2xl bg-white border-2 border-rose-300 shadow-md flex items-center justify-center text-3xl">🤫</div>
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Heart Duel</h1>
          <p className="text-pink-700/80 mb-8 text-lg">
            5 secret dilemmas, answered back-to-back on one screen. Choices stay hidden until the reveal — then see how in sync you really are.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Play size={20} /> Start Duel
          </button>
        </motion.div>
      )}

      {state === 'playing' && duel && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          key={`${round}-${revealed ? 'reveal' : 'secret'}`}
          className="max-w-lg mx-auto text-center"
        >
          <div className="flex justify-center items-center gap-3 mb-6 flex-wrap">
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">Round {round + 1}/5</span>
            <span className="bg-gradient-to-r from-pink-500 to-rose-500 text-white px-4 py-2 rounded-full shadow-md flex items-center gap-1.5">
              <Zap size={14} /> In sync: {inSync}
            </span>
          </div>

          {!revealed ? (
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-lg border-2 border-pink-200">
              <span className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-white text-sm font-semibold mb-4 ${turn === 'p1' ? 'bg-pink-500' : 'bg-rose-500'}`}>
                <Eye size={14} /> {turn === 'p1' ? p1 : p2}'s turn — hide the screen!
              </span>
              <h2 className="text-2xl font-bold text-pink-700 mb-1">{duel.q}</h2>
              <p className="text-sm text-gray-400 mb-5">Tap an option or type your own — it stays secret until both have answered.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <button
                  onClick={() => setDraft(duel.a)}
                  className="px-4 py-4 bg-pink-50 border-2 border-pink-200 rounded-2xl text-pink-700 font-medium hover:border-pink-400 transition-all"
                >
                  {duel.a}
                </button>
                <button
                  onClick={() => setDraft(duel.b)}
                  className="px-4 py-4 bg-rose-50 border-2 border-rose-200 rounded-2xl text-rose-700 font-medium hover:border-rose-400 transition-all"
                >
                  {duel.b}
                </button>
              </div>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={60}
                placeholder="...or type your own answer"
                className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none mb-4"
              />
              <button
                onClick={lockAnswer}
                disabled={!draft.trim() || Boolean(answers[turn])}
                className="px-8 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold disabled:opacity-40 flex items-center gap-2 mx-auto"
              >
                <Users size={18} /> Lock {turn === 'p1' ? p1 : p2}&apos;s Answer
              </button>
              <p className="text-xs text-gray-400 mt-3">
                {turn === 'p1' ? `Once locked, hand the screen to ${p2}.` : 'Locking reveals both answers together.'}
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-6 md:p-8 shadow-lg border-2 border-pink-200">
              <AnimatePresence>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4"
                >
                  <div className="bg-pink-50 border-2 border-pink-300 rounded-2xl p-4 min-h-16">
                    <div className="text-xs font-bold text-pink-500 uppercase tracking-wide mb-1">{p1}</div>
                    <div className="text-pink-800 font-medium">{answers.p1}</div>
                  </div>
                  <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 min-h-16">
                    <div className="text-xs font-bold text-rose-500 uppercase tracking-wide mb-1">{p2}</div>
                    <div className="text-rose-800 font-medium">{answers.p2}</div>
                  </div>
                </motion.div>
              </AnimatePresence>
              <div className="text-4xl mb-2">
                {normalize(answers.p1) === normalize(answers.p2) ? '💞' : '🌪️'}
              </div>
              <p className="text-lg font-bold text-pink-700 mb-5">
                {normalize(answers.p1) === normalize(answers.p2)
                  ? 'IN SYNC!'
                  : 'Different paths — so much to talk about!'}
              </p>
              <button onClick={advance} className="px-8 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
                {round + 1 < rounds.length ? <><Sparkles size={18} /> Next Round</> : <><Heart size={18} fill="currentColor" /> See Our Score</>}
              </button>
            </div>
          )}
        </motion.div>
      )}

      {state === 'finished' && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center">
          <div className="text-6xl mb-4">{inSync >= 3 ? '💞' : '💗'}</div>
          <h2 className="text-4xl font-bold text-pink-700 mb-2">{inSync}/5 In Sync</h2>
          <p className="text-pink-700/80 mb-8 text-lg">{syncMessage(inSync)}</p>
          <div className="bg-white rounded-3xl p-8 mb-8 border-2 border-pink-200 shadow-lg">
            <div className="flex justify-center gap-2 mb-4">
              {rounds.map((_, i) => (
                <span key={i} className={`w-4 h-4 rounded-full ${i < inSync ? 'bg-pink-500' : 'bg-pink-100 border border-pink-200'}`} />
              ))}
            </div>
            <p className="text-pink-700/80 italic">"Two hearts, one rhythm — or two rhythms learning to make music."</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={startGame} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2">
              <Play size={18} /> Duel Again
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
