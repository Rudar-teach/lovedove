'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Eye, Heart, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

// "Emoji Charades" — one couple, two turns. Each round shows a love word
// spelled out in 3 emoji; the active player picks the right word from 4.
// Turns alternate, so both of you play exactly the same set of rounds.
const ROUNDS: { word: string; hints: string[]; options: string[] }[] = [
  { word: 'First Kiss', hints: ['💋', '🫣', '🌸'], options: ['First Kiss', 'Anniversary', 'Moving In', 'Proposal'] },
  { word: 'Movie Date', hints: ['🍿', '🎬', '💑'], options: ['Movie Date', 'Picnic', 'Concert', 'Game Night'] },
  { word: 'Wedding Day', hints: ['💍', '👰', '🕊️'], options: ['Wedding Day', 'Birthday', 'Graduation', 'Valentine'] },
  { word: 'Long Drive', hints: ['🚗', '🎵', '🛣️'], options: ['Long Drive', 'Beach Trip', 'Hike', 'Road Rage'] },
  { word: 'Late Night Snack', hints: ['🌙', '🌮', '🤤'], options: ['Late Night Snack', 'Morning Coffee', 'Lunch Date', 'Tea Break'] },
  { word: 'Surprise Gift', hints: ['🎁', '😲', '💝'], options: ['Surprise Gift', 'Tax Form', 'Grocery Run', 'Text Message'] },
  { word: 'Dance Together', hints: ['🕺', '💃', '🎶'], options: ['Dance Together', 'Yoga Class', 'Karaoke', 'Nap'] },
  { word: 'Home Sweet Home', hints: ['🏠', '🛋️', '💞'], options: ['Home Sweet Home', 'Airport', 'Office', 'Gym'] },
];
const TOTAL_ROUNDS = ROUNDS.length;

export default function EmojiCharadesPage() {
  const router = useRouter();
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [round, setRound] = useState(0);
  const [scores, setScores] = useState({ p1: 0, p2: 0 });
  const [picks, setPicks] = useState<Record<number, number> | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [finished, setFinished] = useState(false);

  const order = useMemo(() => {
    const shuffled = [...ROUNDS];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }, []);

  const current = order[round];

  const pick = (optionIndex: number) => {
    if (revealed || finished) return;
    const correct = order[round].options[optionIndex] === order[round].word;
    setPicks((prev) => ({ ...(prev ?? {}), [round]: optionIndex }));
    if (correct) setScores((s) => (turn === 'p1' ? { ...s, p1: s.p1 + 1 } : { ...s, p2: s.p2 + 1 }));
    setRevealed(true);
  };

  const next = () => {
    const nextRound = round + 1;
    if (nextRound >= TOTAL_ROUNDS) {
      setFinished(true);
      return;
    }
    setRound(nextRound);
    setTurn((t) => (t === 'p1' ? 'p2' : 'p1'));
    setRevealed(false);
  };

  const winner = finished ? (scores.p1 === scores.p2 ? 'draw' : scores.p1 > scores.p2 ? 'p1' : 'p2') : null;

  useEffect(() => {
    if (finished && winner !== 'draw') celebrateWin(`Emoji Charades: ${winner === 'p1' ? 'Player 1' : 'Player 2'} wins! 💞`);
  }, [finished, winner]);

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {!finished ? (
        <motion.div key={round} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="max-w-md mx-auto text-center">
          <div className="flex items-center justify-center gap-2 text-pink-600 mb-3">
            <Sparkles className="w-5 h-5" />
            <span className="text-sm font-bold uppercase tracking-wide">Emoji Charades</span>
          </div>
          <h1 className="text-3xl font-bold text-pink-700 mb-2">Read the hints, pick the word</h1>
          <p className="text-pink-700/70 mb-5 text-sm">
            {turn === 'p1' ? 'Player 1' : 'Player 2'} is guessing · round {round + 1} of {TOTAL_ROUNDS} ·
            P1 {scores.p1} · P2 {scores.p2}
          </p>

          <div className="bg-white rounded-3xl border-2 border-pink-200 shadow-lg p-6 mb-5">
            <div className="text-5xl mb-2 flex items-center justify-center gap-3">
              {current.hints.map((h) => (<span key={h}>{h}</span>))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {current.options.map((opt, i) => (
                <motion.button
                  key={opt}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => pick(i)}
                  className={`px-3 py-3 rounded-2xl text-sm font-bold border-2 transition-colors ${
                    revealed
                      ? opt === current.word
                        ? 'bg-amber-100 border-amber-300 text-amber-700'
                        : (picks?.[round] === i ? 'bg-rose-50 border-rose-300 text-rose-600' : 'bg-white border-pink-100 text-gray-400')
                      : 'bg-white border-pink-200 text-gray-700 hover:border-pink-400 hover:bg-pink-50'
                  }`}
                >
                  {opt}
                </motion.button>
              ))}
            </div>
          </div>

          <AnimatePresence>
            {revealed && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
                <p className="text-sm font-bold text-pink-600">
                  {picks?.[round] !== undefined && current.options[picks[round]] === current.word
                    ? 'Perfect — that is the one! 💗'
                    : <>Not quite — it was “{current.word}”</>}
                </p>
                <button
                  onClick={next}
                  className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-bold shadow-lg shadow-pink-200/50 inline-flex items-center gap-2"
                >
                  <Eye size={18} /> {round + 1 >= TOTAL_ROUNDS ? 'See results' : 'Next round'}
                </button>
              </motion.div>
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
            {winner === 'draw' ? 'Evenly matched!' : `${winner === 'p1' ? 'Player 1' : 'Player 2'} wins!`}
          </h2>
          <p className="text-pink-700/70 mb-6">Final — P1 {scores.p1} · P2 {scores.p2} of {TOTAL_ROUNDS}</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <button
              onClick={() => { setScores({ p1: 0, p2: 0 }); setTurn('p1'); setRound(0); setPicks(null); setRevealed(false); setFinished(false); }}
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
