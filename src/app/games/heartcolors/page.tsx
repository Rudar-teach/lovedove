'use client';
import { useState } from 'react';

import { motion } from 'framer-motion';
import { ArrowLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';

import TiltCard from '@/components/3d/TiltCard';
import Button from '@/components/ui/Button';

export default function HeartcolorsPage() {

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number|null>(null);
  const [phase, setPhase] = useState<'start'|'playing'|'result'>('start');
  const qs = [{"q":"Color of love?","opts":["Blue","Red","Green","Yellow"],"a":1},{"q":"Color of peace?","opts":["White","Black","Red","Blue"],"a":0},{"q":"Color of jealousy?","opts":["Green","Blue","Red","Yellow"],"a":0},{"q":"Color of sadness?","opts":["Red","Blue","Green","Yellow"],"a":1},{"q":"Color of happiness?","opts":["Blue","Green","Yellow","Red"],"a":2},{"q":"Color of romance?","opts":["Pink","Blue","Green","Black"],"a":0},{"q":"Color of passion?","opts":["Blue","Red","Yellow","White"],"a":1},{"q":"Color of hope?","opts":["Yellow","Blue","Red","Black"],"a":0},{"q":"Color of trust?","opts":["Red","Blue","Green","Yellow"],"a":1},{"q":"Color of calm?","opts":["Red","Yellow","Blue","Pink"],"a":2}];
  const start = () => { setIdx(0); setScore(0); setSelected(null); setPhase('playing'); };
  const answer = (i: number) => { if (selected !== null) return; setSelected(i); if (i === qs[idx].a) setScore(s => s + 10); setTimeout(() => { if (idx + 1 >= qs.length) setPhase('result'); else { setIdx(i2 => i2 + 1); setSelected(null); } }, 1000); };
  return (
      <div className="min-h-screen py-8 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <Link href="/games"><button className="p-2 hover:bg-white rounded-full transition-colors"><ArrowLeft className="w-6 h-6 text-gray-700"/></button></Link>
            <h1 className="text-xl font-display font-black gradient-text-animated flex items-center gap-1"><Sparkles className="w-4 h-4 text-primary-500"/> Color Quiz</h1>
            <div className="w-16"/>
          </div>
          <TiltCard intensity={5} glowColor="rgba(236, 72, 153, 0.1)">
            <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-xl border border-pink-100/60 p-6 sm:p-8">
              <div className="text-center mb-6">
                <div className="text-6xl mb-3">🎨</div>
                <h2 className="text-2xl font-display font-bold text-gray-800">Color Quiz</h2>
                <p className="text-gray-600">10 color questions</p>
              </div>

      {phase === 'start' && (
        <div className="text-center space-y-4">
          <p className="text-gray-600 text-sm">Pick the right color for each feeling. 10 points per correct answer!</p>
          <button onClick={start} className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-primary-500 to-rose-500 text-white font-semibold shadow-lg hover:shadow-xl transition-all">
            Start Quiz
          </button>
        </div>
      )}

      {phase === 'playing' && (
      <TiltCard intensity={5} glowColor="rgba(236,72,153,0.1)">
        <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-xl border border-pink-100/60 p-6 space-y-4">
          <div className="w-full bg-white/50 rounded-full h-2 border border-pink-100"><div className="h-2 rounded-full bg-gradient-to-r from-primary-500 to-rose-500" style={{width: (((idx+1)/qs.length)*100)+'%'}}></div></div>
          <p className="text-lg font-semibold text-gray-800 text-center">Q {idx + 1} of {qs.length}: {qs[idx].q}</p>
          <div className="grid grid-cols-1 gap-3">
            {qs[idx].opts.map((opt, i) => {
              let bg = 'bg-white border-gray-200 text-gray-700 hover:border-primary-300';
              if (selected !== null) { if (i === qs[idx].a) bg = 'bg-green-50 border-green-400 text-green-700'; else if (i === selected) bg = 'bg-red-50 border-red-400 text-red-700'; else bg = 'opacity-50 border-gray-200 text-gray-400'; }
              return <button key={i} onClick={() => answer(i)} disabled={selected !== null} className={"w-full text-left px-4 py-3 rounded-xl border-2 font-medium transition-all " + bg}>{String.fromCharCode(65+i)}. {opt}</button>;
            })}
          </div>
        </div>
      </TiltCard>
      )}

      {phase === 'result' && (
        <div className="text-center space-y-4">
          <div className="text-5xl font-black gradient-text">{score}/{qs.length * 10}</div>
          <p className="text-lg font-semibold text-gray-800">
            {score >= qs.length * 7 ? "You're a color expert! 🏆" : score >= qs.length * 4 ? "Nice instincts! 💖" : "Coloring up in progress! 🎨"}
          </p>
          <button onClick={start} className="w-full px-6 py-3 rounded-xl bg-gradient-to-r from-primary-500 to-rose-500 text-white font-semibold shadow-lg hover:shadow-xl transition-all">
            Play Again
          </button>
        </div>
      )}
            </div>
          </TiltCard>
        </div>
      </div>
    
);
}
