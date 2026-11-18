'use client';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Heart, Play, RotateCcw, Sparkles, Send } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const STORIES = [
  { title: 'The Proposal', sequence: ['💍', '💬', '😭', '😍', '💍', '👰', '💒'], emoji: '💒' },
  { title: 'Date Night', sequence: ['💕', '💇', '🍝', '🎭', '😊', '💋', '🏠'], emoji: '🌃' },
  { title: 'A Dream Vacation', sequence: ['✈️', '🏖️', '🌊', '🍹', '🌅', '🤸', '🌅'], emoji: '🏝️' },
  { title: 'Cozy Night In', sequence: ['🏠', '🧸', '🍿', '📺', '😴', '💑', '😴'], emoji: '🛋️' },
  { title: 'Our Future', sequence: ['👶', '🏡', '🐕', '🎂', '🎉', '👨‍👩‍👦', '❤️'], emoji: '🌟' },
];

export default function EmojiStoryPage() {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'picking' | 'guessing' | 'finished'>('idle');
  const [storyIndex, setStoryIndex] = useState(0);
  const [target, setTarget] = useState<string[]>([]);
  const [guess, setGuess] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [hints, setHints] = useState(0);

  const start = () => {
    setScore(0);
    setHints(0);
    setState('picking');
  };

  const pickStory = () => {
    const s = STORIES[Math.floor(Math.random() * STORIES.length)];
    setStoryIndex(STORIES.indexOf(s));
    setTarget(s.sequence);
    setGuess(new Array(s.sequence.length).fill(''));
    setState('guessing');
  };

  // Each slot cycles through a shuffled copy of the story's sequence plus
  // two decoys, so the slot's correct emoji is always reachable no matter
  // how many times the player taps.
  const slotOptions = (idx: number): string[] => {
    const decoys = ['❔', '❓'];
    // the sequence may repeat, so permute positions, not values
    const pos = target.map((_, i) => i);
    for (let i = pos.length - 1; i > 0; i--) {
      const j = (idx * 37 + i * 19) % (i + 1);
      [pos[i], pos[j]] = [pos[j]!, pos[i]!];
    }
    const ordered = pos.map((p) => target[p]!);
    return [...ordered, ...decoys];
  };

  const cycleEmoji = (idx: number) => {
    if (state !== 'guessing') return;
    const options = slotOptions(idx);
    const cur = guess[idx];
    const curIdx = cur ? options.indexOf(cur) : -1;
    const next = options[(curIdx + 1) % options.length];
    const updated = [...guess];
    updated[idx] = next;
    setGuess(updated);
  };

  const submit = () => {
    let s = 0;
    guess.forEach((g, i) => {
      if (g === target[i]) s += 20;
    });
    setScore((x) => x + s);
    setState('finished');
  };

  const current = STORIES[storyIndex];

  return (
      <div className="min-h-screen p-4 md:p-8">
        <button onClick={() => router.push('/games')} className="flex items-center gap-2 text-pink-700/80 hover:text-pink-700 mb-6">
          <ArrowLeft size={20} /> Back to Games
        </button>

        {state === 'idle' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-2xl mx-auto text-center mt-20">
            <div className="text-8xl mb-6">📖</div>
            <h1 className="text-5xl font-bold text-pink-700 mb-4">Emoji Story</h1>
            <p className="text-pink-700/80 mb-8 text-lg">Guess the correct emoji for each part of the love story. Match the sequence to score.</p>
            <button onClick={start} className="px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto">
              <Play size={20} /> Start Story
            </button>
          </motion.div>
        )}

        {state === 'picking' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto text-center mt-10">
            <h2 className="text-3xl font-bold text-pink-700 mb-2">Choose a Story</h2>
            <p className="text-pink-700/70 mb-6">Score: {score} | Hints used: {hints}</p>
            <div className="grid gap-3">
              {STORIES.map((s, i) => (
                <button key={i} onClick={() => { setStoryIndex(i); setTarget(s.sequence); setGuess(new Array(s.sequence.length).fill('')); setState('guessing'); }} className="bg-white border border-pink-200 hover:bg-pink-50 rounded-2xl p-5 text-left shadow-sm">
                  <span className="text-2xl mr-2">{s.emoji}</span>
                  <span className="text-pink-700 font-semibold text-lg">{s.title}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {state === 'guessing' && current && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-2xl mx-auto">
            <div className="flex justify-between items-center mb-4">
              <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full">{current.emoji} {current.title}</span>
              <span className="bg-white border border-pink-200 text-pink-700 px-4 py-2 rounded-full">Score: {score}</span>
            </div>
            <div className="bg-white rounded-3xl p-6 mb-6 border border-pink-200 shadow-sm">
              <h3 className="text-gray-800 font-semibold mb-4 text-center">Fill in the emoji story:</h3>
              <div className="flex gap-2 justify-center flex-wrap mb-4">
                {target.map((_, i) => (
                  <button key={i} onClick={() => cycleEmoji(i)} className={`w-14 h-14 ${guess[i] === target[i] && guess[i] ? 'bg-green-50 border-green-400' : 'bg-white hover:bg-pink-50 border-pink-200'} rounded-2xl flex items-center justify-center text-2xl transition-all border-2`}>
                    {guess[i] || '+'}
                  </button>
                ))}
              </div>
              <p className="text-pink-700/60 text-center text-sm">Keep tapping a slot to cycle emojis — one of them is the right one!</p>
            </div>
            <button onClick={submit} className="w-full py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-2xl font-semibold mb-6">
              Submit Story
            </button>
          </motion.div>
        )}

        {state === 'finished' && (
          <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="max-w-2xl mx-auto text-center mt-8">
            <Sparkles className="w-20 h-20 text-yellow-300 mx-auto mb-6" />
            <h2 className="text-4xl font-bold text-pink-700 mb-6">Story Told!</h2>
            <div className="bg-white rounded-3xl p-8 mb-8 border border-pink-200 shadow-sm">
              <div className="text-6xl font-bold text-purple-600">{score}</div>
              <div className="text-pink-700/80 mt-2">Total Score</div>
              <p className="mt-6 text-pink-700/80 italic">"An emoji says a thousand words — your story is priceless."</p>
            </div>
            <div className="flex gap-4 justify-center">
              <button onClick={start} className="px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-2xl flex items-center gap-2 shadow-md">
                <RotateCcw size={18} /> New Story
              </button>
              <Link href="/games" className="px-6 py-3 bg-white border border-pink-200 text-pink-700 rounded-2xl shadow-sm">More Games</Link>
            </div>
          </motion.div>
        )}
      </div>
    
);
}