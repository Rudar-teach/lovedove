'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Crown, Heart, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { celebrateWin } from '@/lib/winCelebrate';

const PAIR_EMOJIS = ['💖', '🌹', '💍', '🍫', '💌', '🌙', '🥂', '💑'];
const BEST_KEY = 'memorylove_best';

interface Card {
  idx: number;
  pair: number;
  emoji: string;
}

const buildDeck = (): Card[] => {
  const deck: Card[] = PAIR_EMOJIS.flatMap((emoji, pair) => [
    { idx: pair * 2, pair, emoji },
    { idx: pair * 2 + 1, pair, emoji },
  ]);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const readBest = (): number | null => {
  if (typeof window === 'undefined') return null;
  try {
    const v = localStorage.getItem(BEST_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
};

export default function MemoryLovePage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [deck, setDeck] = useState<Card[]>(buildDeck);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [turn, setTurn] = useState<'p1' | 'p2'>('p1');
  const [hits, setHits] = useState({ p1: 0, p2: 0 });
  const [lock, setLock] = useState(false);
  const [best, setBest] = useState<number | null>(readBest);

  const startGame = () => {
    setDeck(buildDeck());
    setOpen([]);
    setMatched([]);
    setMoves(0);
    setTurn('p1');
    setHits({ p1: 0, p2: 0 });
    setLock(false);
    setState('playing');
  };

  const flip = (i: number) => {
    if (state !== 'playing' || lock || open.includes(i) || matched.includes(deck[i].pair)) return;
    const next = [...open, i];
    if (next.length < 2) {
      setOpen(next);
      return;
    }
    setLock(true);
    const newMoves = moves + 1;
    setMoves(newMoves);
    const [a, b] = next;
    if (deck[a].pair === deck[b].pair) {
      setOpen([]);
      setMatched((prev) => [...prev, deck[a].pair]);
      setHits((h) => (turn === 'p1' ? { ...h, p1: h.p1 + 1 } : { ...h, p2: h.p2 + 1 }));
      setLock(false);
      if (matched.length + 1 === PAIR_EMOJIS.length) {
        const finalBest = best === null || newMoves < best ? newMoves : best;
        setBest(finalBest);
        if (finalBest === newMoves) {
          try {
            localStorage.setItem(BEST_KEY, String(newMoves));
          } catch {
            /* private mode — best score just won't persist */
          }
        }
        celebrateWin('All hearts matched! 💗');
        setState('finished');
      }
    } else {
      window.setTimeout(() => {
        setOpen([]);
        setTurn((t) => (t === 'p1' ? 'p2' : 'p1'));
        setLock(false);
      }, 700);
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </button>

      {state === 'idle' && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-20">
          <div className="grid grid-cols-4 gap-2 max-w-[240px] mx-auto mb-6">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
              <div
                key={i}
                className={`aspect-square rounded-xl flex items-center justify-center text-2xl shadow-sm border-2 ${
                  i === 5 || i === 10
                    ? 'bg-pink-100 border-pink-300'
                    : 'bg-white border-pink-200'
                }`}
              >
                {i === 5 ? '💗' : i === 10 ? '🌹' : '💗'}
              </div>
            ))}
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4">Memory Hearts</h1>
          <p className="text-pink-700/80 mb-8 text-lg">Flip hearts in turn, find all 8 pairs. Fewest moves wins — and a miss hands the turn to your partner.</p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input value={p1} onChange={(e) => setP1(e.target.value)} placeholder="Player 1 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
            <input value={p2} onChange={(e) => setP2(e.target.value)} placeholder="Player 2 name" className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center" />
          </div>
          <button onClick={startGame} className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
            <Play size={20} /> Start Game
          </button>
        </motion.div>
      )}

      {state === 'playing' && (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center">
          <div className="flex justify-center items-center gap-3 mb-4 flex-wrap">
            <span className={`px-4 py-2 rounded-full font-semibold text-white shadow-md ${turn === 'p1' ? 'bg-pink-500' : 'bg-rose-500'}`}>
              {turn === 'p1' ? p1 : p2}'s turn
            </span>
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">Moves: {moves}</span>
            <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full shadow-sm">Best: {best ?? '—'}</span>
          </div>
          <div className="flex justify-center gap-4 mb-4">
            <span className="bg-pink-500 px-4 py-2 rounded-full text-white shadow-md">
              <span className="font-bold">{p1}:</span> {hits.p1} 💗
            </span>
            <span className="bg-rose-500 px-4 py-2 rounded-full text-white shadow-md">
              <span className="font-bold">{p2}:</span> {hits.p2} 💗
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2.5 max-w-md mx-auto">
            {deck.map((card, i) => {
              const up = open.includes(i) || matched.includes(card.pair);
              const isMatched = matched.includes(card.pair);
              return (
                <motion.button
                  key={i}
                  onClick={() => flip(i)}
                  whileTap={{ scale: 0.94 }}
                  className="relative aspect-square [perspective:600px]"
                  aria-label={up ? card.emoji : 'Hidden heart'}
                >
                  <div
                    className="absolute inset-0 transition-transform duration-500 [transform-style:preserve-3d]"
                    style={{ transform: up ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
                  >
                    <div className="absolute inset-0 rounded-xl bg-white border-2 border-pink-200 shadow-sm [backface-visibility:hidden] flex items-center justify-center text-2xl text-pink-300">
                      💗
                    </div>
                    <div
                      className={`absolute inset-0 rounded-xl flex items-center justify-center text-3xl md:text-4xl [backface-visibility:hidden] [transform:rotateY(180deg)] border-2 ${
                        isMatched ? 'bg-amber-50 border-amber-300 shadow-md' : 'bg-white border-pink-300'
                      }`}
                    >
                      {card.emoji}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      )}

      {state === 'finished' && (
        <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center">
          {hits.p1 === hits.p2 ? (
            <Heart className="w-20 h-20 text-pink-400 mx-auto mb-6" fill="currentColor" />
          ) : (
            <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-6" />
          )}
          <h2 className="text-4xl font-bold text-pink-700 mb-2">
            {hits.p1 === hits.p2 ? "It's a Tie!" : `${hits.p1 > hits.p2 ? p1 : p2} Wins!`}
          </h2>
          {hits.p1 !== hits.p2 && <Crown className="w-8 h-8 text-amber-400 mx-auto mb-4" />}
          <div className="bg-white rounded-3xl p-8 mb-8 border-2 border-pink-200 shadow-lg">
            <div className="text-6xl font-bold text-pink-600">{moves}</div>
            <p className="text-pink-700/80 mt-2">total moves · best {best}</p>
            <p className="text-pink-700/80 mt-1">{p1} {hits.p1} hearts · {p2} {hits.p2} hearts</p>
            <p className="mt-6 text-pink-700/80 italic">"Every card you turn is a little memory you keep."</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button onClick={startGame} className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2">
              <RotateCcw size={18} /> Play Again
            </button>
            <Sparkles className="w-5 h-5 text-pink-400 mt-3" />
            <Link href="/games" className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl">More Games</Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
