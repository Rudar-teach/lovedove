'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, RotateCcw, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';
import { STATEMENTS } from './data';

type Reaction = 'heart' | 'laugh' | 'meh';

const REACTIONS: { id: Reaction; emoji: string; label: string }[] = [
  { id: 'heart', emoji: '❤️', label: 'True for us' },
  { id: 'laugh', emoji: '😂', label: 'Funny' },
  { id: 'meh', emoji: '🤔', label: 'Not us' },
];

type Step = 'reading' | 'p1pick' | 'p2pick' | 'reveal' | 'done';

export default function SeventyThreePage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('reading');
  const [index, setIndex] = useState(0);
  const [p1Pick, setP1Pick] = useState<Reaction | null>(null);
  const [p2Pick, setP2Pick] = useState<Reaction | null>(null);
  const [matches, setMatches] = useState(0);
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');

  const total = STATEMENTS.length;
  const stmt = STATEMENTS[index];
  const syncPct = Math.round((matches / total) * 100);

  const start = () => {
    setIndex(0);
    setP1Pick(null);
    setP2Pick(null);
    setMatches(0);
    setStep('p1pick');
  };

  const nextFromReveal = () => {
    const newMatches = matches + (p1Pick === p2Pick ? 1 : 0);
    setMatches(newMatches);
    if (index + 1 >= total) {
      setStep('done');
      const pct = Math.round((newMatches / total) * 100);
      if (pct >= 70) celebrateWin(`${p1} & ${p2} are ${pct}% in sync!`);
      return;
    }
    setIndex((i) => i + 1);
    setP1Pick(null);
    setP2Pick(null);
    setStep('p1pick');
  };

  const reactButtons = (player: 'p1' | 'p2') => (
    <div className="grid grid-cols-3 gap-2.5">
      {REACTIONS.map((r) => (
        <motion.button
          key={r.id}
          whileTap={{ scale: 0.94 }}
          onClick={() => (player === 'p1' ? setP1Pick(r.id) : setP2Pick(r.id))}
          className="bg-white border-2 border-pink-200 hover:border-pink-400 hover:bg-pink-50 rounded-2xl py-4 px-2 shadow-sm flex flex-col items-center gap-1"
        >
          <span className="text-3xl">{r.emoji}</span>
          <span className="text-xs font-bold text-pink-600">{r.label}</span>
        </motion.button>
      ))}
    </div>
  );

  const reactionOf = (r: Reaction | null) => REACTIONS.find((x) => x.id === r);

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {step === 'reading' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-14">
          <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-white border-2 border-pink-300 shadow-sm flex items-center justify-center">
            <Users className="w-9 h-9 text-pink-500" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-pink-700 mb-3">73 of Us</h1>
          <p className="text-pink-700/80 text-lg mb-6">
            {total} little statements about you two. One screen, two secrets: {p1} picks first, then {p2} picks without peeking — and you reveal them together.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={start} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Eye size={20} /> Start — {total} statements
          </button>
        </motion.div>
      )}

      {(step === 'p1pick' || step === 'p2pick' || step === 'reveal') && (
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center">
          {/* Progress */}
          <div className="flex items-center justify-between mb-2 text-xs font-bold text-pink-600">
            <span className="bg-pink-100 border border-pink-200 rounded-full px-3 py-1">
              {index + 1} / {total} · {stmt.tone.toUpperCase()}
            </span>
            <span>{matches} in sync so far</span>
          </div>
          <div className="h-2 bg-pink-100 rounded-full overflow-hidden mb-5 border border-pink-200">
            <motion.div animate={{ width: `${((index + 1) / total) * 100}%` }} className="h-full bg-gradient-to-r from-pink-400 to-rose-500" />
          </div>

          <div className="bg-white border-2 border-pink-200 rounded-3xl p-6 mb-5 shadow-sm">
            <p className="text-xl md:text-2xl font-bold text-gray-800">{stmt.text}</p>
          </div>

          {step === 'p1pick' && (
            <>
              <div className="bg-pink-500 text-white rounded-full px-4 py-2 font-bold inline-block mb-4 shadow-md">
                {p1}, pick your reaction — {p2} look away! 👀
              </div>
              {reactButtons('p1')}
              <div>
                <button onClick={() => setStep('p2pick')} disabled={!p1Pick} className="mt-5 px-8 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold disabled:opacity-40 disabled:cursor-not-allowed">
                  {p1} locked in — pass to {p2}
                </button>
              </div>
            </>
          )}

          {step === 'p2pick' && (
            <>
              <div className="bg-rose-500 text-white rounded-full px-4 py-2 font-bold inline-block mb-4 shadow-md">
                {p2}, your turn — you already saw the statement. Don't peek at {p1}'s pick!
              </div>
              {reactButtons('p2')}
              <div>
                <button onClick={() => setStep('reveal')} disabled={!p2Pick} className="mt-5 px-8 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold disabled:opacity-40 disabled:cursor-not-allowed">
                  {p2} locked in — reveal together
                </button>
              </div>
            </>
          )}

          {step === 'reveal' && p1Pick && p2Pick && (
            <>
              <div className="grid grid-cols-2 gap-3 mb-5">
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-2xl p-4 border-2 ${p1Pick === p2Pick ? 'bg-pink-100 border-pink-400' : 'bg-white border-pink-200'}`}>
                  <p className="text-sm font-bold text-pink-600 mb-1">{p1}</p>
                  <div className="text-4xl">{reactionOf(p1Pick)?.emoji}</div>
                </motion.div>
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className={`rounded-2xl p-4 border-2 ${p1Pick === p2Pick ? 'bg-pink-100 border-pink-400' : 'bg-white border-pink-200'}`}>
                  <p className="text-sm font-bold text-rose-600 mb-1">{p2}</p>
                  <div className="text-4xl">{reactionOf(p2Pick)?.emoji}</div>
                </motion.div>
              </div>
              <div className={`rounded-2xl p-4 mb-5 font-bold text-lg ${p1Pick === p2Pick ? 'bg-amber-100 border-2 border-amber-300 text-amber-700' : 'bg-pink-50 border-2 border-pink-200 text-pink-700'}`}>
                {p1Pick === p2Pick ? 'IN SYNC! 💖 +1' : 'Different, but still you two 🤝'}
              </div>
              <button onClick={nextFromReveal} className="px-8 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
                {index + 1 >= total ? 'See your sync score' : 'Next statement'}
              </button>
            </>
          )}
        </motion.div>
      )}

      {step === 'done' && (
        <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-10">
          <Trophy className="w-20 h-20 mx-auto mb-4 text-amber-400" fill="currentColor" />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">
            {syncPct >= 70 ? 'In sync, you two!' : syncPct >= 40 ? 'Mostly on the same page!' : 'Wildly different, somehow.'}
          </h2>
          <div className="bg-pink-100 border border-pink-200 rounded-3xl p-8 mb-8 shadow-sm inline-block">
            <div className="text-6xl font-black text-pink-600">{syncPct}%</div>
            <p className="text-pink-700/80 mt-2">in-sync · {matches} of {total} matched</p>
            <p className="text-pink-700/70 text-sm mt-3 italic">
              {syncPct >= 70
                ? 'You probably think the same thoughts at the same times. Lucky you two.'
                : syncPct >= 40
                  ? 'You agree on the important stuff and argue over the fries. Normal.'
                  : 'You two are a beautiful mystery. Keep going.'}
            </p>
          </div>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => {
                setStep('reading');
                setIndex(0);
                setP1Pick(null);
                setP2Pick(null);
                setMatches(0);
              }}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 font-semibold"
            >
              <RotateCcw size={18} /> Play Again
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl font-semibold">
              More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
