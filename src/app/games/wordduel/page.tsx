'use client';
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { ArrowLeft, Play, RotateCcw, Sparkles, Swords, Trophy, Users } from 'lucide-react';
import { celebrateWin, playWinChime } from '@/lib/winCelebrate';
import { WORDS, BURSTS_HOT, BURSTS_COOLD, BURSTS_SOLVE } from './data';

const WORD_LEN = 5;
const MAX_GUESSES = 6;
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

type Phase = 'idle' | 'countdown' | 'playing' | 'finished';
type TileColor = 'green' | 'amber' | 'gray';
type Winner = 0 | 1 | 'tie';

const TILE: Record<TileColor, string> = {
  green: 'border-emerald-500 bg-emerald-400 text-white',
  amber: 'border-amber-500 bg-amber-400 text-white',
  gray: 'border-slate-400 bg-slate-300 text-white',
};

function pickWord(): string {
  return WORDS[Math.floor(Math.random() * WORDS.length)];
}

function pickText(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Wordle-style grade: green = right spot, amber = in word, gray = out. */
function gradeWord(guess: string, secret: string): TileColor[] {
  const g = guess.toUpperCase();
  const s = secret.toUpperCase();
  const res: TileColor[] = Array(WORD_LEN).fill('gray');
  const remaining: Record<string, number> = {};
  for (let i = 0; i < WORD_LEN; i++) {
    if (g[i] === s[i]) {
      res[i] = 'green';
    } else {
      remaining[s[i]] = (remaining[s[i]] ?? 0) + 1;
    }
  }
  for (let i = 0; i < WORD_LEN; i++) {
    if (res[i] === 'green') continue;
    const ch = g[i];
    if ((remaining[ch] ?? 0) > 0) {
      res[i] = 'amber';
      remaining[ch] = (remaining[ch] ?? 0) - 1;
    }
  }
  return res;
}

interface Burst {
  id: number;
  text: string;
  kind: 'hot' | 'cold' | 'solve';
}

export default function WordDuelPage() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [secret, setSecret] = useState('');
  const [guesses, setGuesses] = useState<[string[], string[]]>([[], []]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [curr, setCurr] = useState('');
  const [solvedBy, setSolvedBy] = useState<[number | null, number | null]>([null, null]);
  const [winner, setWinner] = useState<Winner | null>(null);
  const [score, setScore] = useState({ p1: 0, p2: 0, ties: 0 });
  const [round, setRound] = useState(1);
  const [cd, setCd] = useState(3);
  const [burst, setBurst] = useState<Burst | null>(null);
  const burstSeq = useRef(0);

  const names = [p1.trim() || 'Player 1', p2.trim() || 'Player 2'];

  const fireBurst = (text: string | null, kind: Burst['kind']) => {
    if (!text) return;
    burstSeq.current += 1;
    setBurst({ id: burstSeq.current, text, kind });
  };

  // Auto-dismiss comic burst (capped, one timer at a time).
  useEffect(() => {
    if (!burst) return;
    const id = window.setTimeout(() => setBurst((b) => (b?.id === burst.id ? null : b)), 1100);
    return () => window.clearTimeout(id);
  }, [burst]);

  // Big playful 3-2-1 countdown. Capped at 4 ticks; pauses while tab is hidden.
  useEffect(() => {
    if (phase !== 'countdown') return;
    let timer = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      if (document.hidden) {
        timer = window.setTimeout(tick, 400); // paused — re-check, stay capped
        return;
      }
      cancelled = true;
      if (cd <= 0) setPhase('playing');
      else setCd((c) => c - 1);
    };
    timer = window.setTimeout(tick, cd > 0 ? 750 : 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phase, cd]);

  // Fresh round (same names, fresh word).
  const newRound = () => {
    setSecret(pickWord());
    setGuesses([[], []]);
    setCurr('');
    setSolvedBy([null, null]);
    setWinner(null);
    setTurn(0);
    setBurst(null);
    setPhase('countdown');
    setCd(3);
  };

  const startGame = () => {
    setScore({ p1: 0, p2: 0, ties: 0 });
    setRound(1);
    newRound();
  };

  const rematch = () => {
    setRound((r) => r + 1);
    newRound();
  };

  const changeNames = () => {
    setPhase('idle');
    setScore({ p1: 0, p2: 0, ties: 0 });
    setRound(1);
    setGuesses([[], []]);
    setCurr('');
    setSolvedBy([null, null]);
    setWinner(null);
    setBurst(null);
  };

  const addLetter = (ch: string) => {
    if (phase !== 'playing') return;
    setCurr((c) => (c.length >= WORD_LEN ? c : c + ch));
  };

  const removeLetter = () => {
    if (phase !== 'playing') return;
    setCurr((c) => c.slice(0, -1));
  };

  const finishRound = (solved: [number | null, number | null]) => {
    const [a, b] = solved;
    const w: Winner =
      a !== null && b !== null ? (a < b ? 0 : b < a ? 1 : 'tie') : a !== null ? 0 : b !== null ? 1 : 'tie';
    setWinner(w);
    setPhase('finished');
    if (w === 'tie') {
      setScore((s) => ({ ...s, ties: s.ties + 1 }));
      toast('Dead tie! Same move count 💞');
    } else {
      setScore((s) => (w === 0 ? { ...s, p1: s.p1 + 1 } : { ...s, p2: s.p2 + 1 }));
      celebrateWin(`${names[w]} cracked it in ${solved[w]} guesses!`);
      playWinChime();
    }
  };

  const submitGuess = () => {
    if (phase !== 'playing' || curr.length !== WORD_LEN) return;
    const word = curr.toUpperCase();
    const isSolved = word === secret.toUpperCase();
    const guessCount = guesses[turn].length + 1;
    const nextGuesses: [string[], string[]] =
      turn === 0
        ? [guesses[0].concat(word), guesses[1]]
        : [guesses[0], guesses[1].concat(word)];
    const nextSolved: [number | null, number | null] = [solvedBy[0], solvedBy[1]];
    if (isSolved) nextSolved[turn] = guessCount;

    const done0 = nextSolved[0] !== null || nextGuesses[0].length >= MAX_GUESSES;
    const done1 = nextSolved[1] !== null || nextGuesses[1].length >= MAX_GUESSES;

    setGuesses(nextGuesses);
    setSolvedBy(nextSolved);
    setCurr('');

    if (done0 && done1) {
      finishRound(nextSolved);
      return;
    }
    if (isSolved) {
      playWinChime();
      fireBurst(pickText(BURSTS_SOLVE), 'solve');
    } else {
      const greens = gradeWord(word, secret).filter((c) => c === 'green').length;
      fireBurst(greens >= 3 ? pickText(BURSTS_HOT) : greens === 0 ? pickText(BURSTS_COOLD) : null, greens >= 3 ? 'hot' : 'cold');
    }
    setTurn(turn === 0 ? 1 : 0);
  };

  // Physical keyboard support (latest-state pattern; paused when tab hidden).
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (document.hidden) return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        addLetter(e.key.toUpperCase());
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        removeLetter();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitGuess();
      }
    };
  });
  useEffect(() => {
    if (phase !== 'playing') return;
    const h = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [phase]);

  // ---------- render ----------

  const activeRows = guesses[turn];
  const gradedRows = activeRows.map((g) => gradeWord(g, secret));
  const solvedTile = gradeWord(secret, secret);
  const usedLetters: Record<string, TileColor> = {};
  activeRows.forEach((g, r) => {
    gradedRows[r].forEach((c, i) => {
      if (c === 'green') usedLetters[g[i]] = 'green';
      else if (c === 'amber' && usedLetters[g[i]] !== 'green') usedLetters[g[i]] = 'amber';
      else if (c === 'gray') usedLetters[g[i]] = 'gray';
    });
  });

  return (
    <div className="min-h-screen p-4 md:p-8">
      <Link href="/games" className="inline-flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6">
        <ArrowLeft size={20} /> Back to Games
      </Link>

      {phase === 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-2xl mx-auto text-center mt-20"
        >
          <div className="grid grid-cols-5 gap-2 max-w-[240px] mx-auto mb-6">
            {['S', 'W', 'E', 'E', 'T'].map((ch, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0, rotate: -20 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 14, delay: i * 0.08 }}
                className={`aspect-square rounded-xl flex items-center justify-center text-2xl font-black shadow-sm border-2 ${
                  i === 0 ? TILE.green : i === 2 || i === 3 ? TILE.amber : TILE.gray
                }`}
              >
                {ch}
              </motion.div>
            ))}
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-4 flex items-center justify-center gap-3">
            Word <Swords className="text-rose-500" /> Duel
          </h1>
          <p className="text-pink-700/80 mb-4 text-lg">
            One hidden 5-letter word. Same clues, two brains, six tries each. Cracker wins the bragging rights!
          </p>
          <div className="flex items-center justify-center gap-2 mb-8 text-sm text-pink-700/70">
            <span className="w-5 h-5 rounded bg-emerald-400 border border-emerald-500 inline-block" /> right spot
            <span className="w-5 h-5 rounded bg-amber-400 border border-amber-500 inline-block ml-3" /> in word
            <span className="w-5 h-5 rounded bg-slate-300 border border-slate-400 inline-block ml-3" /> not in word
          </div>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              maxLength={14}
              placeholder="Player 1 name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              maxLength={14}
              placeholder="Player 2 name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
          </div>
          <motion.button
            onClick={startGame}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-md"
          >
            <Play size={20} /> Start Duel
          </motion.button>
        </motion.div>
      )}

      {phase === 'countdown' && (
        <div className="max-w-lg mx-auto text-center mt-24">
          <p className="text-pink-700/70 mb-6 text-lg">Doves take their positions…</p>
          <AnimatePresence>
            <motion.div
              key={cd}
              initial={{ scale: 0.3, opacity: 0, rotate: -12 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 1.6, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 16 }}
              className="text-9xl font-black text-pink-600"
            >
              {cd === 0 ? 'GO!' : cd}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {phase === 'playing' && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg mx-auto text-center">
          <div className="flex justify-between items-center mb-4 gap-2">
            <span className="bg-pink-100 border border-pink-200 text-pink-700 px-4 py-2 rounded-full text-sm">Round {round}</span>
            <span
              className={`px-4 py-2 rounded-full font-semibold text-white shadow-md ${
                turn === 0 ? 'bg-pink-500' : 'bg-rose-500'
              }`}
            >
              {names[turn]}'s turn
            </span>
          </div>

          <div className="flex justify-center gap-3 mb-4 text-xs">
            {[0, 1].map((i) => {
              const g = guesses[i];
              const label =
                solvedBy[i] !== null
                  ? `solved in ${solvedBy[i]} ${solvedBy[i] === 1 ? 'guess' : 'guesses'} ✓`
                  : g.length >= MAX_GUESSES
                    ? 'out of tries ✖'
                    : `${MAX_GUESSES - g.length} left`;
              return (
                <span
                  key={i}
                  className={`px-3 py-1.5 rounded-full ${
                    i === turn ? 'bg-white border border-pink-300 text-pink-700 font-semibold' : 'bg-pink-100 border border-pink-200 text-pink-700/70'
                  }`}
                >
                  <span className="font-bold">{names[i]}:</span> {label}
                </span>
              );
            })}
          </div>

          <div className="relative mb-6">
            <AnimatePresence>
              {burst && (
                <motion.div
                  key={burst.id}
                  initial={{ opacity: 0, scale: 0.4, rotate: -8, y: 40 }}
                  animate={{ opacity: 1, scale: 1.15, rotate: -6, y: 0 }}
                  exit={{ opacity: 0, scale: 1.6, rotate: 8, y: -40 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                  className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-10 pointer-events-none"
                >
                  <div
                    className={`text-5xl font-black ${
                      burst.kind === 'solve' ? 'text-pink-600' : burst.kind === 'hot' ? 'text-amber-500' : 'text-slate-500'
                    }`}
                    style={{ WebkitTextStroke: '2px white' }}
                  >
                    {burst.text}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid gap-1.5 justify-center">
              {Array.from({ length: MAX_GUESSES }, (_, row) => {
                const committed = activeRows[row];
                const isCurrentRow = row === activeRows.length;
                return (
                  <div key={row} className="grid grid-cols-5 gap-1.5 max-w-[280px] mx-auto">
                    {Array.from({ length: WORD_LEN }, (_, col) => {
                      if (committed) {
                        return (
                          <motion.div
                            key={col}
                            initial={{ scale: 0.4 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 500, damping: 22, delay: col * 0.03 }}
                            className={`aspect-square max-w-[52px] mx-auto rounded-lg border-2 text-xl font-black flex items-center justify-center ${TILE[gradedRows[row][col]]}`}
                          >
                            {committed[col]}
                          </motion.div>
                        );
                      }
                      if (isCurrentRow) {
                        const letter = curr[col];
                        return (
                          <motion.div
                            key={col}
                            initial={letter ? { scale: 0.3, rotate: -15 } : false}
                            animate={letter ? { scale: 1, rotate: 0 } : { scale: 0.92 }}
                            transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                            className={`aspect-square max-w-[52px] mx-auto rounded-lg border-2 text-xl font-black flex items-center justify-center ${
                              letter ? 'border-pink-400 bg-white text-pink-700' : 'border-pink-200 bg-white'
                            }`}
                          >
                            {letter ?? ''}
                          </motion.div>
                        );
                      }
                      return (
                        <div
                          key={col}
                          className="aspect-square max-w-[52px] mx-auto rounded-lg border-2 border-pink-200/70 bg-white/70"
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="max-w-[320px] mx-auto space-y-1.5">
            {KEY_ROWS.map((row, ri) => (
              <div key={ri} className="flex justify-center gap-1.5">
                {row.split('').map((k) => {
                  const used = usedLetters[k];
                  return (
                    <motion.button
                      key={k}
                      type="button"
                      whileTap={{ scale: 0.85, rotate: -3 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                      onClick={() => addLetter(k)}
                      className={`h-11 w-8 rounded-lg text-sm font-bold border-2 flex items-center justify-center shadow-sm ${
                        used
                          ? TILE[used]
                          : 'bg-white border-pink-200 text-pink-700 hover:border-pink-300 hover:bg-pink-50'
                      }`}
                    >
                      {k}
                    </motion.button>
                  );
                })}
              </div>
            ))}
            <div className="flex justify-center gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={removeLetter}
                className="h-11 px-3 rounded-lg bg-white border-2 border-pink-200 text-pink-700 font-bold flex items-center justify-center shadow-sm"
                aria-label="Delete letter"
              >
                ⌫
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94, rotate: 2 }}
                onClick={submitGuess}
                className={`h-11 px-6 rounded-lg font-bold text-white flex items-center gap-2 shadow-md ${
                  curr.length === WORD_LEN
                    ? 'bg-gradient-to-r from-pink-500 to-rose-500'
                    : 'bg-pink-200 text-pink-500/60 cursor-not-allowed'
                }`}
              >
                <Sparkles size={16} /> GO!
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}

      {phase === 'finished' && winner !== null && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="max-w-2xl mx-auto text-center"
        >
          <Trophy
            className={`w-20 h-20 mx-auto mb-4 ${winner === 'tie' ? 'text-amber-400' : 'text-pink-400'}`}
            fill="currentColor"
          />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">
            {winner === 'tie' ? 'Dead Tie!' : `${names[winner]} takes the crown!`}
          </h2>
          {winner !== 'tie' ? (
            <p className="text-pink-700/80 mb-6 flex items-center justify-center gap-2">
              <Users size={18} /> solved in {solvedBy[winner]} guesses — bragging rights: secured.
            </p>
          ) : (
            <p className="text-pink-700/80 mb-6">Two minds, one word, zero difference. Perfectly matched!</p>
          )}

          <div className="bg-white border border-pink-200 rounded-3xl p-8 mb-6 shadow-sm">
            <p className="text-pink-700/60 text-sm font-semibold mb-3 uppercase tracking-wider">The secret word was</p>
            <div className="flex justify-center gap-2 mb-4">
              {secret.split('').map((ch, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0, rotate: -18 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 14, delay: i * 0.07 }}
                  className={`w-12 h-12 rounded-lg border-2 text-2xl font-black flex items-center justify-center ${TILE[solvedTile[i]]}`}
                >
                  {ch}
                </motion.div>
              ))}
            </div>
            <div className="flex justify-center gap-3 text-xs">
              {[0, 1].map((i) => (
                <span key={i} className="bg-pink-100 border border-pink-200 text-pink-700 px-3 py-1.5 rounded-full">
                  <span className="font-bold">{names[i]}:</span>{' '}
                  {solvedBy[i] !== null ? `solved in ${solvedBy[i]}` : 'no solve ✖'}
                </span>
              ))}
            </div>
            <p className="text-pink-700/80 mt-4 italic">
              "Two hearts, one word — whoever cracks it first, the love is still shared."
            </p>
          </div>

          <div className="flex justify-center gap-4 mb-6">
            <span className="bg-pink-500 px-4 py-2 rounded-full text-white shadow-md text-sm">
              <span className="font-bold">{names[0]}:</span> {score.p1}
            </span>
            <span className="bg-pink-100 border border-pink-200 px-4 py-2 rounded-full text-pink-700 text-sm">
              Ties: {score.ties}
            </span>
            <span className="bg-rose-500 px-4 py-2 rounded-full text-white shadow-md text-sm">
              <span className="font-bold">{names[1]}:</span> {score.p2}
            </span>
          </div>

          <div className="flex gap-4 justify-center flex-wrap">
            <button
              onClick={rematch}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 shadow-md"
            >
              <RotateCcw size={18} /> Rematch
            </button>
            <button
              onClick={changeNames}
              className="px-6 py-3 bg-pink-100 border border-pink-200 text-pink-700 rounded-2xl flex items-center gap-2"
            >
              <Users size={18} /> Change Names
            </button>
            <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl">
              More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
