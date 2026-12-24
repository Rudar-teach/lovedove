'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Heart, LogOut, Gamepad2, Trophy, Users, Settings, Clock, Sparkles, ChevronRight, Flame, Mail, Bell } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Profile, GameStats, UserBadge } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import PremiumBackground from '@/components/PremiumBackground';
import PartnerActivityFeed from '@/components/PartnerActivityFeed';
import FriendListCard from '@/components/FriendListCard';
import ErrorBoundary from '@/components/ErrorBoundary';

/** 5-minute TTL cache for dashboard stats so revisits don't refetch. Keyed by user id. */
const DASH_TTL_MS = 5 * 60 * 1000;
const dashCache = new Map<string, { stats: GameStats[]; badges: UserBadge[]; sessions: any[]; ts: number }>();

const getCachedDashboard = (userId: string): { stats: GameStats[]; badges: UserBadge[]; sessions: any[] } | null => {
  const entry = dashCache.get(userId);
  if (entry && Date.now() - entry.ts < DASH_TTL_MS) return { stats: entry.stats, badges: entry.badges, sessions: entry.sessions };
  return null;
};

const setCachedDashboard = (userId: string, stats: GameStats[], badges: UserBadge[], sessions: any[]) => {
  dashCache.set(userId, { stats, badges, sessions, ts: Date.now() });
};
import Link from 'next/link';

const GAME_INFO: Record<string, { name: string; icon: string; color: string }> = {
  tictactoe: { name: 'Tic-Tac-Toe', icon: '⭕❌', color: 'from-pink-400 to-rose-500' },
  memory: { name: 'Memory Match', icon: '🎴', color: 'from-purple-400 to-pink-500' },
  quiz: { name: 'Couple Quiz', icon: '💡', color: 'from-rose-400 to-red-500' },
  wouldyourather: { name: 'Would You Rather', icon: '🤔', color: 'from-orange-400 to-pink-500' },
  wordchain: { name: 'Word Chain', icon: '🔤', color: 'from-cyan-400 to-blue-500' },
};

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [gameStats, setGameStats] = useState<GameStats[]>([]);
  const [badges, setBadges] = useState<UserBadge[]>([]);
  const [recentGames, setRecentGames] = useState<any[]>([]);
  const [totalTime, setTotalTime] = useState(0);
  const [greeting, setGreeting] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated || !user) { router.push('/auth/login'); return; }
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good Morning');
    else if (hour < 18) setGreeting('Good Afternoon');
    else setGreeting('Good Evening');
    loadData();
  }, [isAuthenticated, authLoading, user?.id]);

  const loadData = async () => {
    if (!user) return;
    // Each query is independent and error-checked: a missing table or a
    // schema drift must never take the whole dashboard down. They run in
    // parallel so the dashboard waits on the slowest one, not all three.
    const cached = getCachedDashboard(user.id);
    if (cached) {
      setGameStats(cached.stats);
      setBadges(cached.badges);
      setRecentGames(cached.sessions);
      setTotalTime(cached.stats.reduce((sum, s) => sum + (s.total_time_played || 0), 0));
      return;
    }
    let stats: GameStats[] = [];
    let badges: UserBadge[] = [];
    let sessions: any[] = [];
    await Promise.all([
      (async () => {
        try {
          const { data: s, error: statsErr } = await supabase.from('game_stats').select('id, user_id, total_time_played, wins, last_played').eq('user_id', user.id).order('last_played', { ascending: false });
          if (s && !statsErr) {
            stats = s as GameStats[];
            setGameStats(s as GameStats[]);
            setTotalTime(s.reduce((sum, s) => sum + (s.total_time_played || 0), 0));
          }
        } catch { /* degrade: no stats */ }
      })(),
      (async () => {
        try {
          const { data: userBadges, error: badgesErr } = await supabase.from('user_badges').select('id, user_id, earned_at, badges(name, icon)').eq('user_id', user.id).order('earned_at', { ascending: false });
          if (userBadges && !badgesErr) {
            badges = userBadges as unknown as UserBadge[];
            setBadges(userBadges as unknown as UserBadge[]);
          }
        } catch { /* degrade: no badges */ }
      })(),
      (async () => {
        try {
          const { data: sess, error: sessErr } = await supabase.from('game_sessions').select('id, user1_id, user2_id, game_type, status, started_at').or(`player1_id.eq.${user.id},player2_id.eq.${user.id}`).order('started_at', { ascending: false }).limit(5);
          if (sess && !sessErr) {
            sessions = sess;
            setRecentGames(sess);
          }
        } catch { /* degrade: no recent games */ }
      })(),
    ]);
    setCachedDashboard(user.id, stats, badges, sessions);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success('Logged out successfully');
    router.push('/');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-pink-50 to-purple-50">
        <div className="text-6xl animate-spin">💕</div>
      </div>
    );
  }
  if (!isAuthenticated || !user) return null;

  const hours = Math.floor(totalTime / 3600);
  const minutes = Math.floor((totalTime % 3600) / 60);

  const statCards = [
    { label: 'Games', value: gameStats.length, icon: Gamepad2, gradient: 'from-primary-500 to-rose-500', bg: 'bg-primary-50' },
    { label: 'Time Played', value: `${hours}h ${minutes}m`, icon: Clock, gradient: 'from-blue-500 to-cyan-500', bg: 'bg-blue-50' },
    { label: 'Badges', value: badges.length, icon: Trophy, gradient: 'from-yellow-500 to-orange-500', bg: 'bg-yellow-50' },
    { label: 'Wins', value: gameStats.reduce((a, b) => a + (b.wins || 0), 0), icon: Flame, gradient: 'from-rose-500 to-red-500', bg: 'bg-rose-50' },
  ];

  return (
    <ErrorBoundary>
    <PremiumBackground>
      <div className="min-h-screen pt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          {/* Welcome */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
            <div className="flex items-center gap-3 mb-2">
              <span className="text-4xl">💕</span>
              <div>
                <h1 className="text-3xl md:text-4xl font-display font-black text-gray-900">
                  {greeting}, <span className="gradient-text-animated">{user.full_name}</span>
                </h1>
              </div>
            </div>
            <p className="text-gray-600 text-lg font-light mt-1 ml-1">Here&apos;s what&apos;s happening in your love story...</p>
          </motion.div>

          {/* Stats */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
            {statCards.map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 + i * 0.08 }}
              >
                <div className={`${stat.bg} rounded-[1.5rem] p-5 border border-pink-100/60 shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 bg-gradient-to-br ${stat.gradient} rounded-xl flex items-center justify-center shadow-lg`}>
                      <stat.icon className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <p className="text-2xl font-black text-gray-900">{stat.value}</p>
                      <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main */}
            <div className="lg:col-span-2 space-y-8">
              {/* Your People — friends + live presence + message/miss-meter ranking */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
              >
                <FriendListCard />
              </motion.div>

              {/* Games */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                <h2 className="text-2xl font-display font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Gamepad2 className="w-6 h-6 text-primary-500" />
                  Play Games Together
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {Object.entries(GAME_INFO).map(([key, game]) => (
                    <Link key={key} href={`/games/${key}`}>
                      <div className="group bg-white rounded-[1.5rem] border border-pink-100/60 shadow-lg hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 p-5 cursor-pointer">
                        <div className="flex items-center gap-4">
                          <div className={`w-14 h-14 bg-gradient-to-br ${game.color} rounded-2xl flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 group-hover:rotate-3 transition-all duration-300`}>
                            {game.icon}
                          </div>
                          <div className="flex-1">
                            <h3 className="font-bold text-gray-900">{game.name}</h3>
                            <p className="text-sm text-gray-500">Play with partner</p>
                          </div>
                          <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-primary-500 group-hover:translate-x-1 transition-all" />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </motion.div>

              {/* Recent Games */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <h2 className="text-2xl font-display font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <Clock className="w-6 h-6 text-primary-500" />
                  Recent Games
                </h2>
                {recentGames.length > 0 ? (
                  <div className="space-y-3">
                    {recentGames.map((game, i) => (
                      <div key={i} className="bg-white rounded-[1.5rem] border border-pink-100/60 shadow-lg p-4 flex items-center justify-between hover:shadow-xl transition-all">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{GAME_INFO[game.game_type]?.icon || '🎮'}</span>
                          <div>
                            <p className="font-semibold text-gray-900">{GAME_INFO[game.game_type]?.name || game.game_type}</p>
                            <p className="text-sm text-gray-500">{game.status === 'completed' ? 'Completed' : 'In Progress'}</p>
                          </div>
                        </div>
                        <span className="text-xs text-gray-400">{new Date(game.started_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-white rounded-[1.5rem] border border-pink-100/60 shadow-lg p-10 text-center">
                    <Sparkles className="w-12 h-12 text-primary-300 mx-auto mb-3" />
                    <p className="text-gray-600 font-medium">No games played yet. Start playing with your partner!</p>
                  </div>
                )}
              </motion.div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Our Story shortcut + partner activity feed */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                <div className="bg-white rounded-[1.5rem] border border-pink-100/60 shadow-lg p-6 mb-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-1 flex items-center gap-2">
                    <Heart className="w-5 h-5 text-pink-500" fill="currentColor" />
                    Our Story
                  </h3>
                  <p className="text-xs text-gray-500 mb-4">
                    Day counter, &ldquo;reasons I love you&rdquo;, and your shared timeline.
                  </p>
                  <Link
                    href="/our-story"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-pink-500 to-purple-500 text-white text-sm font-bold rounded-xl shadow-lg shadow-pink-200/50 hover:scale-105 transition-transform w-full justify-center"
                  >
                    Open our story <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
                <PartnerActivityFeed />
              </motion.div>

              {/* Badges */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                <div className="bg-white rounded-[1.5rem] border border-pink-100/60 shadow-lg p-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-500" />
                    Your Badges
                  </h3>
                  {badges.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {badges.map((ub) => (
                        <div
                          key={ub.id}
                          className="w-12 h-12 rounded-full bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-2xl shadow-lg hover:scale-110 transition-transform cursor-default"
                          title={(ub as any).badges?.name}
                        >
                          {(ub as any).badges?.icon}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 text-center py-4">Play games to earn badges! 🏆</p>
                  )}
                </div>
              </motion.div>

              {/* Quick Actions */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                <div className="bg-white rounded-[1.5rem] border border-pink-100/60 shadow-lg p-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Actions</h3>
                  <div className="space-y-3">
                    <Link href="/friends"><Button variant="outline" className="w-full justify-between"><span className="flex items-center gap-2"><Users className="w-4 h-4" /> Manage Friends</span><ChevronRight className="w-4 h-4" /></Button></Link>
                    <Link href="/proposals"><Button variant="outline" className="w-full justify-between"><span className="flex items-center gap-2"><Mail className="w-4 h-4" /> Proposals</span><ChevronRight className="w-4 h-4" /></Button></Link>
                    <Link href="/notifications"><Button variant="outline" className="w-full justify-between"><span className="flex items-center gap-2"><Bell className="w-4 h-4" /> Notifications</span><ChevronRight className="w-4 h-4" /></Button></Link>
                    <Link href="/profile"><Button variant="outline" className="w-full justify-between"><span className="flex items-center gap-2"><Settings className="w-4 h-4" /> View Profile</span><ChevronRight className="w-4 h-4" /></Button></Link>
                    <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-2.5 text-red-600 hover:bg-red-50 rounded-full transition-colors font-medium text-sm">
                      <LogOut className="w-4 h-4" /> Log Out
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </PremiumBackground>
    </ErrorBoundary>
  );
}
