'use client';
import { useState } from 'react';

import { ArrowLeft, Sparkles, RotateCcw } from 'lucide-react';
import Link from 'next/link';

import TiltCard from '@/components/3d/TiltCard';
import Button from '@/components/ui/Button';

const WORDS = ["LOVE","HEART","KISS","HUG","SOUL","DATE","DREAM","ROSE","CARE","TRUE"];

export default function LovewordsearchPage() {

  const [idx, setIdx] = useState(0);
  const [target, setTarget] = useState('');
  const [scrambled, setScrambled] = useState('');
  const [guess, setGuess] = useState('');
  const [phase, setPhase] = useState<'start'|'playing'|'result'>('start');
  const [wrong, setWrong] = useState(false);

  const makeScramble = (word: string) => {
    if (word.length < 2) return word;
    let s = word;
    while (s === word) {
      s = word.split('').sort(() => Math.random() - 0.5).join('');
    }
    return s;
  };

  const start = () => {
    setIdx(0);
    setTarget(WORDS[0]);
    setScrambled(makeScramble(WORDS[0]));
    setGuess('');
    setWrong(false);
    setPhase('playing');
  };

  const check = () => {
    const g = guess.trim().toUpperCase();
    if (!g) return;
    if (g === target) {
      const next = idx + 1;
      if (next < WORDS.length) {
        setIdx(next);
        setTarget(WORDS[next]);
        setScrambled(makeScramble(WORDS[next]));
        setGuess('');
        setWrong(false);
      } else {
        setPhase('result');
      }
    } else {
      setWrong(true);
    }
  };

  return (
      <div className="min-h-screen py-8 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <Link href="/games"><button className="p-2 hover:bg-white rounded-full transition-colors"><ArrowLeft className="w-6 h-6 text-gray-700"/></button></Link>
            <h1 className="text-xl font-display font-black gradient-text-animated flex items-center gap-1"><Sparkles className="w-4 h-4 text-primary-500"/> Word Search</h1>
            <div className="w-16"/>
          </div>
          <TiltCard intensity={5} glowColor="rgba(236, 72, 153, 0.1)">
            <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-xl border border-pink-100/60 p-6 sm:p-8">
              {phase === 'start' && (
                <div className="text-center space-y-4">
                  <div className="text-6xl mb-3">🔎</div>
                  <h2 className="text-2xl font-display font-bold text-gray-800">Word Search</h2>
                  <p className="text-gray-600">Unscramble {WORDS.length} love words — rearrange the letters and type each hidden word!</p>
                  <Button onClick={start} variant="primary" size="lg" className="w-full">Start Unscrambling 🔎</Button>
                </div>
              )}

              {phase === 'playing' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <div className="text-6xl mb-3">🔎</div>
                    <h2 className="text-2xl font-display font-bold text-gray-800">Unscramble this word</h2>
                  </div>
                  <div className="text-2xl font-mono font-bold text-center bg-pink-50 rounded-2xl py-4 border-2 border-dashed border-pink-300 tracking-widest text-pink-700">{scrambled}</div>
                  <input value={guess} onChange={e => setGuess(e.target.value.toUpperCase())} placeholder="Type the word..." className="w-full text-center text-xl font-bold uppercase rounded-xl border-2 border-pink-200 p-3 focus:border-pink-400 outline-none bg-white" maxLength={target.length} onKeyDown={e => e.key === 'Enter' && check()} autoFocus />
                  {wrong && (
                    <p className="text-center text-sm font-semibold text-rose-500">Not quite — those letters spell a different word! 💕</p>
                  )}
                  <Button onClick={check} variant="primary" className="w-full">Check</Button>
                  <p className="text-center text-sm text-gray-500">Word {idx + 1} of {WORDS.length}</p>
                </div>
              )}

              {phase === 'result' && (
                <div className="text-center space-y-4">
                  <div className="text-6xl mb-3">🏆</div>
                  <h2 className="text-2xl font-display font-bold text-gray-800">All {WORDS.length} words found! 🎉</h2>
                  <p className="text-gray-600">You untangled every love word in the pile. True spelling bee of the heart!</p>
                  <Button onClick={start} variant="primary" size="lg" className="w-full"><RotateCcw className="w-4 h-4 mr-1"/> Play Again</Button>
                </div>
              )}
            </div>
          </TiltCard>
        </div>
      </div>

);
}
