'use client';

// Read-only profile for another player — the target of the /profile/<id>
// links on the friends page. Shows public profile fields, play stats and
// badges only; never email or anything account-private.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Flame, Gamepad2, Trophy } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import PremiumBackground from '@/components/PremiumBackground';

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function FriendProfilePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [profile, setProfile] = useState<any>(null);
  const [gameStats, setGameStats] = useState<any[]>([]);
  const [badges, setBadges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      const [profileRes, statsRes, badgeRes] = await Promise.all([
        supabase.from('profiles').select('id, full_name, username, avatar_url, bio, created_at').eq('id', id).maybeSingle(),
        supabase.from('game_stats').select('id, game_type, games_played, total_time_played, wins, losses, last_played').eq('user_id', id).order('total_time_played', { ascending: false }),
        supabase.from('user_badges').select('id, earned_at, badge_id, badges(name, description)').eq('user_id', id).order('earned_at', { ascending: false }),
      ]);
      if (cancelled) return;
      setProfile(profileRes.data || null);
      setGameStats(statsRes.data || []);
      setBadges(badgeRes.data || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <PremiumBackground>
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-pink-200 border-t-pink-500 rounded-full animate-spin" />
        </div>
      </PremiumBackground>
    );
  }

  if (!profile) {
    return (
      <PremiumBackground>
        <div className="min-h-screen flex items-center justify-center px-4">
          <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] border border-pink-100/60 shadow-xl p-8 text-center max-w-sm">
            <div className="text-5xl mb-3">💔</div>
            <h1 className="text-xl font-black text-gray-900 mb-2">Profile not found</h1>
            <p className="text-sm text-gray-500 mb-5">This player may have left LoveDove.</p>
            <Link href="/friends" className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold rounded-xl shadow-lg shadow-pink-200/50">
              <ArrowLeft className="w-4 h-4" /> Back to Friends
            </Link>
          </div>
        </div>
      </PremiumBackground>
    );
  }

  const totalTime = gameStats.reduce((s, x) => s + (x.total_time_played || 0), 0);
  const totalWins = gameStats.reduce((s, x) => s + (x.wins || 0), 0);
  const totalGames = gameStats.reduce((s, x) => s + (x.games_played || 0), 0);
  const name = profile.full_name || profile.username || 'Player';

  return (
    <PremiumBackground>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <Link href="/friends" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-pink-600 transition-colors mb-5">
          <ArrowLeft className="w-4 h-4" /> Back to Friends
        </Link>

        <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] border border-pink-100/60 shadow-xl p-6 sm:p-8 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-400 to-purple-500 flex items-center justify-center text-white text-3xl font-bold shadow-lg overflow-hidden shrink-0">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt="" loading="lazy" decoding="async" width={80} height={80} className="w-20 h-20 rounded-full object-cover" />
              ) : (
                name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-black text-gray-900 truncate">{name}</h1>
              {profile.username && <p className="text-sm text-pink-600 font-semibold">@{profile.username}</p>}
              <p className="text-xs text-gray-400 mt-1">
                Member since {profile.created_at ? new Date(profile.created_at).toLocaleDateString() : 'recently'}
              </p>
            </div>
          </div>
          {profile.bio && (
            <p className="mt-4 p-4 bg-pink-50 rounded-2xl text-sm text-gray-700 italic">“{profile.bio}”</p>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: 'Games Played', value: totalGames, icon: Gamepad2 },
            { label: 'Time Played', value: formatTime(totalTime), icon: Clock },
            { label: 'Wins', value: totalWins, icon: Flame },
            { label: 'Badges', value: badges.length, icon: Trophy },
          ].map((stat) => (
            <div key={stat.label} className="bg-white/70 backdrop-blur-xl rounded-[2rem] border border-pink-100/60 shadow-lg p-4 text-center">
              <stat.icon className="w-6 h-6 mx-auto mb-1 text-pink-500" />
              <p className="text-xl font-black text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-500">{stat.label}</p>
            </div>
          ))}
        </div>

        {badges.length > 0 && (
          <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] border border-pink-100/60 shadow-xl p-6 mb-6">
            <h2 className="text-lg font-black text-gray-900 mb-4 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" /> Achievements ({badges.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {badges.map((b: any) => (
                <span key={b.id} className="px-3 py-1.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-xs font-bold rounded-full shadow-md">
                  {b.badges?.name || 'Badge'}
                </span>
              ))}
            </div>
          </div>
        )}

        {gameStats.length > 0 && (
          <div className="bg-white/70 backdrop-blur-xl rounded-[2rem] border border-pink-100/60 shadow-xl p-6">
            <h2 className="text-lg font-black text-gray-900 mb-4">Game Statistics</h2>
            <div className="space-y-2">
              {gameStats.map((stat) => (
                <div key={stat.id} className="flex items-center justify-between p-3 bg-white/60 rounded-2xl border border-pink-100/60">
                  <div>
                    <p className="font-semibold text-gray-800 text-sm capitalize">{stat.game_type?.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-gray-400">{stat.games_played} games · {formatTime(stat.total_time_played || 0)}</p>
                  </div>
                  <div className="text-right text-sm">
                    <span className="font-bold text-green-600">{stat.wins}W</span>{' '}
                    <span className="text-red-500">{stat.losses}L</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PremiumBackground>
  );
}
