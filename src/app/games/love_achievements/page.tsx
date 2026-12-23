'use client';

import { useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import TiltCard from '@/components/3d/TiltCard';
import { celebrateWin } from '@/lib/winCelebrate';

type Category = 'dates' | 'kindness' | 'adventure' | 'milestones';
type Filter = 'all' | Category;

interface Achievement {
  id: string;
  title: string;
  description: string;
  category: Category;
  points: number;
  emoji: string;
}

const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-date', title: 'First Date', description: 'Plan and enjoy a date that feels like the start of something special.', category: 'dates', points: 20, emoji: '🌹' },
  { id: 'love-note', title: 'Love Note', description: 'Leave each other a handwritten note somewhere unexpected.', category: 'kindness', points: 15, emoji: '💌' },
  { id: 'cook-together', title: 'Cook Together', description: 'Make a full meal together from scratch, start to finish.', category: 'dates', points: 25, emoji: '👨‍🍳' },
  { id: 'photo-memory', title: 'Photo Memory', description: 'Recreate a favorite photo of the two of you.', category: 'milestones', points: 20, emoji: '📸' },
  { id: 'kindness-week', title: 'Kindness Week', description: 'Do seven small kind things for each other in one week.', category: 'kindness', points: 40, emoji: '💗' },
  { id: 'stargazing', title: 'Stargazing', description: 'Spend an evening under the stars with no phones in sight.', category: 'adventure', points: 30, emoji: '✨' },
  { id: 'road-trip', title: 'Road Trip', description: 'Take a trip together, even if it is only to the next town.', category: 'adventure', points: 50, emoji: '🚗' },
  { id: 'meet-friends', title: 'Meet the Friends', description: 'Introduce each other to the people who matter most.', category: 'milestones', points: 25, emoji: '👫' },
  { id: 'love-letter', title: 'Love Letter', description: 'Write and exchange proper love letters, sealed and delivered.', category: 'kindness', points: 35, emoji: '✉️' },
  { id: 'slow-dance', title: 'Slow Dance', description: 'Put on your song and slow dance, wherever you happen to be.', category: 'dates', points: 15, emoji: '💃' },
  { id: 'future-talk', title: 'Future Talk', description: 'Have a deep conversation about the future you want to build.', category: 'milestones', points: 40, emoji: '🔮' },
  { id: 'anniversary', title: 'Anniversary', description: 'Celebrate a relationship milestone in a meaningful way.', category: 'milestones', points: 100, emoji: '💍' },
];

const CATEGORY_LABELS: Record<Category, string> = {
  dates: 'Dates',
  kindness: 'Kindness',
  adventure: 'Adventure',
  milestones: 'Milestones',
};

const STORAGE_KEY = 'love-achievements';
const CHANGE_EVENT = 'love-achievements-change';
const EMPTY_COMPLETED: Record<string, string> = {};

let memoryRaw: string | null = null;
let cachedRaw: string | null | undefined;
let cachedCompleted: Record<string, string> = EMPTY_COMPLETED;

function readCompleted(): Record<string, string> {
  let raw = memoryRaw;
  if (raw === null) {
    try {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  }
  if (raw === cachedRaw) return cachedCompleted;

  let parsed: Record<string, string> = EMPTY_COMPLETED;
  if (raw) {
    try {
      const value: unknown = JSON.parse(raw);
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
        parsed = Object.fromEntries(
          Object.entries(value).filter(
            ([id, date]) => validIds.has(id) && typeof date === 'string',
          ),
        ) as Record<string, string>;
      }
    } catch {
      parsed = EMPTY_COMPLETED;
    }
  }

  cachedRaw = raw;
  cachedCompleted = parsed;
  return parsed;
}

function writeCompleted(next: Record<string, string>) {
  const raw = JSON.stringify(next);
  memoryRaw = raw;
  cachedRaw = raw;
  cachedCompleted = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Storage can be unavailable in private browsing; the in-memory copy
    // still keeps the page working for this session.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export default function LoveAchievementsPage() {
  const completed = useSyncExternalStore(subscribe, readCompleted, () => EMPTY_COMPLETED);
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const completedCount = ACHIEVEMENTS.filter((a) => completed[a.id]).length;
  const earnedPoints = ACHIEVEMENTS.reduce(
    (sum, a) => sum + (completed[a.id] ? a.points : 0),
    0,
  );
  const totalPoints = ACHIEVEMENTS.reduce((sum, a) => sum + a.points, 0);
  const progress = Math.round((completedCount / ACHIEVEMENTS.length) * 100);
  const visible = ACHIEVEMENTS.filter((a) => filter === 'all' || a.category === filter);

  const toggle = (achievement: Achievement) => {
    const isDone = Boolean(completed[achievement.id]);
    const next = { ...completed };
    if (isDone) {
      delete next[achievement.id];
    } else {
      next[achievement.id] = new Date().toISOString();
    }
    writeCompleted(next);
    setConfirmReset(false);
    if (!isDone && Object.keys(next).length === ACHIEVEMENTS.length) {
      celebrateWin('Every love achievement unlocked! 🏆');
    }
  };

  const reset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    writeCompleted({});
    setConfirmReset(false);
  };

  return (
    <div className="min-h-screen py-8 px-4 pb-20">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/games"
          className="inline-flex items-center gap-2 text-sm font-bold text-pink-700 hover:text-rose-600 mb-6"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Games
        </Link>

        <TiltCard intensity={4} glowColor="rgba(236, 72, 153, 0.12)">
          <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] shadow-xl border border-pink-100/60 p-8 text-center">
            <div className="text-6xl mb-4">🏆</div>
            <h1 className="text-3xl font-display font-black text-gray-900 mb-2 flex items-center justify-center gap-2">
              <Trophy className="w-7 h-7 text-amber-500" /> Love Achievements
            </h1>
            <p className="text-gray-600 mb-6">
              Track the milestones, adventures, and small kind moments that make your story yours.
            </p>

            <div className="h-3 rounded-full bg-pink-100 overflow-hidden mb-5" aria-hidden="true">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-500 to-rose-500 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-pink-50 rounded-2xl p-3">
                <p className="text-xl font-black text-gray-900">{completedCount}/{ACHIEVEMENTS.length}</p>
                <p className="text-xs text-gray-500">unlocked</p>
              </div>
              <div className="bg-pink-50 rounded-2xl p-3">
                <p className="text-xl font-black text-gray-900">{earnedPoints}</p>
                <p className="text-xs text-gray-500">of {totalPoints} points</p>
              </div>
              <div className="bg-pink-50 rounded-2xl p-3">
                <p className="text-xl font-black text-gray-900">{progress}%</p>
                <p className="text-xs text-gray-500">complete</p>
              </div>
            </div>

            {completedCount === ACHIEVEMENTS.length && (
              <p className="mt-5 inline-flex items-center gap-2 font-bold text-rose-600">
                <Sparkles className="w-5 h-5" /> Every achievement unlocked — what a couple!
              </p>
            )}
          </div>
        </TiltCard>

        <div className="flex flex-wrap gap-2 mt-6 mb-4">
          {(['all', 'dates', 'kindness', 'adventure', 'milestones'] as Filter[]).map((value) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
                filter === value
                  ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md'
                  : 'bg-white/70 border border-pink-100 text-gray-600 hover:bg-pink-50'
              }`}
            >
              {value === 'all' ? 'All' : CATEGORY_LABELS[value]}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {visible.map((achievement) => {
            const completedAt = completed[achievement.id];
            const isDone = Boolean(completedAt);
            return (
              <motion.div
                key={achievement.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`backdrop-blur-xl rounded-[2rem] shadow-lg border p-5 ${
                  isDone
                    ? 'bg-green-50/80 border-green-300'
                    : 'bg-white/70 border-pink-100/60'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <span className="w-12 h-12 rounded-2xl bg-pink-50 flex items-center justify-center text-2xl">
                    {isDone ? '✅' : achievement.emoji}
                  </span>
                  <span className="text-xs font-bold text-gray-500 text-right">
                    {CATEGORY_LABELS[achievement.category]}
                    <span className="block text-pink-600">{achievement.points} pts</span>
                  </span>
                </div>
                <h2 className="font-bold text-gray-900 mb-1">{achievement.title}</h2>
                <p className="text-sm text-gray-600 mb-3">{achievement.description}</p>
                {completedAt && (
                  <p className="text-xs text-green-700 mb-3">
                    Unlocked {new Date(completedAt).toLocaleDateString()}
                  </p>
                )}
                <button
                  onClick={() => toggle(achievement)}
                  aria-pressed={isDone}
                  title={isDone ? 'Tap to mark as not done yet' : 'Mark this achievement complete'}
                  className={`w-full py-2.5 rounded-xl text-sm font-bold transition-all inline-flex items-center justify-center gap-2 ${
                    isDone
                      ? 'bg-white border-2 border-green-300 text-green-700 hover:border-green-400'
                      : 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md hover:shadow-lg'
                  }`}
                >
                  {isDone && <Check className="w-4 h-4" />}
                  {isDone ? 'Completed' : 'Mark complete'}
                </button>
              </motion.div>
            );
          })}
        </div>

        <div className="text-center mt-8">
          <button
            onClick={reset}
            className={`inline-flex items-center gap-2 text-sm font-bold transition-colors ${
              confirmReset ? 'text-red-600' : 'text-gray-500 hover:text-rose-600'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {confirmReset ? 'Tap again to reset all achievements' : 'Reset achievements'}
          </button>
        </div>
      </div>
    </div>
  );
}
