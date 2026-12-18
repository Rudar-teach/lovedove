'use client';
import { useState } from 'react';

import { motion } from 'framer-motion';
import { ArrowLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';

import TiltCard from '@/components/3d/TiltCard';
import Button from '@/components/ui/Button';

export default function LoveemojiquizPage() {

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number|null>(null);
  const [phase, setPhase] = useState<'start'|'playing'|'result'>('start');
  const qs = [{"q":"🎬💔🚢","opts":["Titanic","Avatar","Inception","Matrix"],"a":0},{"q":"💋🕊️🍫","opts":["Bridget Jones","Forrest Gump","Ghost","Sleepless"],"a":0},{"q":"💍👰🤵","opts":["Wedding","Horror","Action","Sci-Fi"],"a":0},{"q":"🌹👨❤️👩","opts":["Romance","Comedy","Thriller","Mystery"],"a":0},{"q":"💌📮","opts":["Letter","Email","Text","Tweet"],"a":0},{"q":"🌙💋💫","opts":["Twilight","Eclipse","Sunrise","Dawn"],"a":0},{"q":"🕺💃❤️","opts":["Dirty Dancing","Horror","Sci-Fi","Mystery"],"a":0},{"q":"🏰👑","opts":["Royalty","Castle","Horror","Mystery"],"a":0},{"q":"💘🏹","opts":["Cupid","Archer","Horror","Mystery"],"a":0},{"q":"🌹❤️💔","opts":["Love story","Horror","Sci-Fi","Action"],"a":0},{"q":"🐺🌹🧝‍♀️","opts":["Beauty and the Beast","The Little Mermaid","Frozen","Cinderella"],"a":0},{"q":"🌊💛🐚","opts":["The Little Mermaid","Aladdin","Tarzan","Mulan"],"a":0},{"q":"🇬🇧☃️💌","opts":["Love Actually","Notting Hill","Titanic","Casablanca"],"a":0},{"q":"🇬🇧🏨💖","opts":["Notting Hill","Love Actually","Bridget Jones","Eternal Sunshine"],"a":0},{"q":"📖🧓👵","opts":["The Notebook","Pride and Prejudice","Casablanca","Up"],"a":0},{"q":"💀💀💔","opts":["Romeo and Juliet","The Notebook","Casablanca","Ghost"],"a":0},{"q":"☀️⏰💞","opts":["Before Sunrise","Love Story","Eternal Sunshine","The Notebook"],"a":0},{"q":"💙🧠☀️","opts":["Eternal Sunshine","Before Sunset","Memento","Amelie"],"a":0},{"q":"🗼💘👗","opts":["Clueless","Mean Girls","Legally Blonde","Juno"],"a":0},{"q":"💋🇫🇷☕","opts":["Amelie","Notting Hill","The Grand Budapest Hotel","Cinema Paradiso"],"a":0},{"q":"🌃💘✈️","opts":["Casablanca","Love Story","Romeo and Juliet","La La Land"],"a":0},{"q":"🎹🌃💃","opts":["La La Land","Amelie","Cinema Paradiso","Before Sunset"],"a":0}];
  const start = () => { setIdx(0); setScore(0); setSelected(null); setPhase('playing'); };
  const answer = (i: number) => { if (selected !== null) return; setSelected(i); if (i === qs[idx].a) setScore(s => s + 10); setTimeout(() => { if (idx + 1 >= qs.length) setPhase('result'); else { setIdx(i2 => i2 + 1); setSelected(null); } }, 1000); };
  return (
      <div className="min-h-screen py-8 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <Link href="/games"><button className="p-2 hover:bg-white rounded-full transition-colors"><ArrowLeft className="w-6 h-6 text-gray-700"/></button></Link>
            <h1 className="text-xl font-display font-black gradient-text-animated flex items-center gap-1"><Sparkles className="w-4 h-4 text-primary-500"/> Emoji Quiz</h1>
            <div className="w-16"/>
          </div>
          <TiltCard intensity={5} glowColor="rgba(236, 72, 153, 0.1)">
            <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-xl border border-pink-100/60 p-6 sm:p-8">
              <div className="text-center mb-6">
                <div className="text-6xl mb-3">😀</div>
                <h2 className="text-2xl font-display font-bold text-gray-800">Emoji Quiz</h2>
                <p className="text-gray-600">Guess the movie!</p>
              </div>
              
      {phase === 'start' ? (
      <div className="p-4">
          <p className="text-gray-600">{qs.length} emoji riddles — name the movie! {qs.length * 10} points up for grabs.</p>
          <button onClick={start} className="px-8 py-3 bg-gradient-to-r from-primary-500 to-rose-500 text-white rounded-2xl font-bold shadow-lg hover:scale-105 transition">Start Quiz ▶</button>
      </div>
      ) : phase === 'result' ? (
      <div className="p-4">
          <div className="text-6xl">{score >= qs.length * 7 ? '🏆' : score >= qs.length * 4 ? '⭐' : '💪'}</div>
          <h2 className="text-2xl font-display font-bold text-gray-800">Quiz Complete!</h2>
          <div className="text-5xl font-black bg-gradient-to-r from-primary-500 to-rose-500 bg-clip-text text-transparent">{score}</div>
          <p className="text-gray-600">You scored {score} / {qs.length * 10} points</p>
          <button onClick={start} className="px-8 py-3 bg-gradient-to-r from-primary-500 to-rose-500 text-white rounded-2xl font-bold shadow-lg hover:scale-105 transition">Play Again ↻</button>
          <div className="text-center"><Link href="/games"><button className="text-sm text-primary-600 hover:underline">← Back to Games</button></Link></div>
      </div>
      ) : (
      <div className="p-4 space-y-4">
        <div className="w-full bg-white/50 rounded-full h-2 border border-pink-100"><div className="h-2 rounded-full bg-gradient-to-r from-primary-500 to-rose-500" style={{width: (((idx+1)/qs.length)*100)+'%'}}></div></div>
        <p className="text-lg font-semibold text-gray-800 text-center">Question {idx + 1} of {qs.length}: {qs[idx].q}</p>
        <div className="grid grid-cols-1 gap-3">
          {qs[idx].opts.map((opt, i) => {
            let bg = 'bg-white border-gray-200 text-gray-700 hover:border-primary-300';
            if (selected !== null) { if (i === qs[idx].a) bg = 'bg-green-50 border-green-400 text-green-700'; else if (i === selected) bg = 'bg-red-50 border-red-400 text-red-700'; else bg = 'opacity-50 border-gray-200 text-gray-400'; }
            return <button key={i} onClick={() => answer(i)} disabled={selected !== null} className={"w-full text-left px-4 py-3 rounded-xl border-2 font-medium transition-all " + bg}>{String.fromCharCode(65+i)}. {opt}</button>;
          })}
        </div>
      </div>
      )}
            </div>
          </TiltCard>
        </div>
      </div>
    
);
}
