'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, Gamepad2, Users, Search, Filter, Flame, Sparkles, Zap, Crown, Film, Clapperboard } from 'lucide-react';
import { ALL_BOLLYWOOD_GAMES } from '@/lib/bollywoodGames';
import GameArt from '@/components/games/GameArt';
import GameArtPro, { PRO_ART_SLUGS } from '@/components/games/GameArtPro';
import { STATIC_GAMES } from '@/lib/staticGames';
import { getGameCatalog } from '@/lib/gameCatalog';

// Showcase Bollywood games on the main catalog page
const BOLLYWOOD_GAMES_SHOWCASE = ALL_BOLLYWOOD_GAMES.slice(0, 24);
const BOLLYWOOD_GAME_COUNT = ALL_BOLLYWOOD_GAMES.length;

type GameCategory = 'all' | 'puzzle' | 'strategy' | 'action' | 'quiz' | 'romantic' | 'multiplayer' | 'creative' | 'funny';

interface Game {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  emoji: string;
  difficulty: string;
  min_players: number;
  max_players: number;
  is_featured: boolean;
  play_count: number;
  route_path: string;
}

const categoryConfig: Record<string, { label: string; icon: any; color: string }> = {
  puzzle: { label: 'Puzzle', icon: '🧩', color: 'from-blue-400 to-cyan-400' },
  strategy: { label: 'Strategy', icon: '♟️', color: 'from-purple-400 to-indigo-400' },
  action: { label: 'Action', icon: '⚡', color: 'from-red-400 to-orange-400' },
  quiz: { label: 'Quiz', icon: '💡', color: 'from-green-400 to-emerald-400' },
  romantic: { label: 'Romantic', icon: '💕', color: 'from-pink-400 to-rose-400' },
  multiplayer: { label: 'Multiplayer', icon: '👥', color: 'from-amber-400 to-yellow-400' },
  creative: { label: 'Creative', icon: '🎨', color: 'from-violet-400 to-purple-400' },
  funny: { label: 'Funny', icon: '😂', color: 'from-amber-400 to-pink-400' },
};

export default function GamesCatalog() {
  const [games, setGames] = useState<Game[]>(STATIC_GAMES);
  const [category, setCategory] = useState<GameCategory>('all');
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('all');

  useEffect(() => {
    let cancelled = false;
    const fetchGames = async () => {
      try {
        // Cached (5min TTL) so navigating back to /games doesn't re-query
        // the whole table + re-run the 150-row merge on every mount.
        const data = await getGameCatalog();
        if (cancelled) return;
        // The static catalog is the source of truth for the 150+ shipped
        // games; the live table is a thin overlay (admin-added entries).
        // Merge live-unique slugs onto the static list so a sparse live
        // table can never shrink the grid.
        if (data && data.length > 0) {
          const liveBySlug = new Map<string, any>(data.map((lg: any) => [lg.slug, lg]));
          const shipped = STATIC_GAMES.map((sg) => {
            const live = liveBySlug.get(sg.slug);
            if (!live) return sg;
            liveBySlug.delete(sg.slug);
            return {
              ...sg,
              ...live,
              // The shipped route/category win over stale live rows, so an
              // outdated route_path in Supabase can never dead-link a game
              // that exists, and an unknown category still gets a badge.
              route_path: sg.route_path,
              category: categoryConfig[live.category] ? live.category : sg.category,
              is_featured: live.is_featured ?? sg.is_featured,
              play_count: live.play_count ?? sg.play_count,
            };
          });
          const overlay = [...liveBySlug.values()].map((lg: any) => ({
            description: '',
            emoji: '🎮',
            difficulty: 'easy',
            min_players: 2,
            max_players: 2,
            is_featured: false,
            play_count: 0,
            ...lg,
            category: categoryConfig[lg.category] ? lg.category : 'romantic',
          }));
          setGames([...shipped, ...overlay] as Game[]);
        }
      } catch (err) {
        console.error('Failed to load games:', err);
      }
    };
    fetchGames();
    return () => { cancelled = true; };
  }, []);

  const query = search.trim().toLowerCase();
  const filteredGames = games.filter(game =>
    (category === 'all' || game.category === category) &&
    (difficulty === 'all' || game.difficulty === difficulty) &&
    (!query || game.name.toLowerCase().includes(query) || game.description?.toLowerCase().includes(query))
  );

  const featuredGames = games.filter(g => g.is_featured);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-rose-50">
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-7 sm:px-6 sm:pt-10">
        <section className="relative isolate grid overflow-hidden rounded-[2rem] bg-[#23132e] text-white shadow-xl shadow-purple-950/15 lg:grid-cols-[1.15fr_1fr]">
          <div className="relative z-10 flex flex-col items-start justify-center px-6 py-11 sm:px-12 sm:py-16">
            <h1 className="font-display text-5xl font-bold leading-none tracking-tight sm:text-7xl">Game night<br />starts here</h1>
            <p className="mt-5 max-w-sm text-base leading-relaxed text-violet-100/85">
              Pick from {games.length} love, trivia, and arcade games. Bring a friend or play a round on your own.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/games/tictactoe?friend=1"
                className="inline-flex items-center gap-2 rounded-full bg-[#f9cb93] px-5 py-3 font-bold text-[#2d1733] transition-colors hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                <Users className="h-4 w-4" aria-hidden="true" /> Play with a friend
              </Link>
              <a href="#game-catalog" className="rounded-full border border-white/40 px-5 py-3 font-semibold transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                Browse games
              </a>
            </div>
          </div>
          <div aria-hidden="true" className="relative mx-5 mb-5 min-h-36 overflow-hidden rounded-[1.6rem] bg-[radial-gradient(ellipse_at_35%_80%,#bf527c,#5d325e_58%,#301c44)] sm:mx-9 lg:m-5">
            <div className="absolute inset-0 bg-[radial-gradient(circle,#ffffff50_1px,transparent_1.5px)] bg-[size:24px_24px] [mask-image:radial-gradient(ellipse,#000,transparent_75%)]" />
            <div className="absolute left-1/2 top-1/2 grid aspect-square w-[65%] max-w-[19rem] -translate-x-1/2 -translate-y-1/2 rotate-[-12deg] place-items-center rounded-[2rem] border border-white/20 bg-[#f8dda7] text-[#4e2758] shadow-2xl shadow-black/40">
              <div className="absolute inset-[8%] rounded-[1.6rem] border-2 border-[#4e2758]/25" />
              <Gamepad2 className="h-1/2 w-1/2" strokeWidth={1.25} />
              <Heart className="absolute right-[13%] top-[13%] h-[12%] w-[12%] fill-[#bb3d68] text-[#bb3d68]" />
            </div>
            <Sparkles className="absolute right-[10%] top-[17%] h-8 w-8 text-[#fbe1bc]" />
          </div>
        </section>

        <nav aria-label="Game collections" className="mb-9 mt-5 grid gap-3 sm:grid-cols-3">
          <a href="#game-catalog" onClick={() => { setCategory('funny'); setSearch(''); setDifficulty('all'); }}
            className="group flex items-center gap-3 rounded-2xl border border-rose-100 bg-white p-4 font-semibold text-[#522647] shadow-sm transition-colors hover:border-rose-300">
            <Zap className="h-5 w-5 text-rose-600" aria-hidden="true" /> Funny games
          </a>
          <Link href="/games/bollywood" className="group flex items-center gap-3 rounded-2xl border border-rose-100 bg-white p-4 font-semibold text-[#522647] shadow-sm transition-colors hover:border-rose-300">
            <Clapperboard className="h-5 w-5 text-rose-600" aria-hidden="true" /> Bollywood
          </Link>
          <Link href="/games/spicy" className="group flex items-center gap-3 rounded-2xl border border-rose-100 bg-white p-4 font-semibold text-[#522647] shadow-sm transition-colors hover:border-rose-300">
            <Flame className="h-5 w-5 text-rose-600" aria-hidden="true" /> Spicy games <span className="ml-auto text-xs text-rose-800">18+</span>
          </Link>
        </nav>

        {/* Filters */}
        <div id="game-catalog" className="scroll-mt-24 rounded-2xl border border-purple-100 bg-white p-4 shadow-sm mb-8">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search games"
                aria-label="Search games"
                className="w-full pl-10 pr-4 py-3 bg-gray-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400 border border-gray-200"
              />
            </div>

            {/* Category Filter */}
            <div className="flex gap-2 flex-wrap">
              {['all', ...Object.keys(categoryConfig)].map(cat => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={category === cat}
                  onClick={() => setCategory(cat as GameCategory)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    category === cat
                      ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-md'
                      : 'bg-gray-100 text-gray-600 hover:bg-purple-100'
                  }`}
                >
                  {cat === 'all' ? 'All Games' : `${categoryConfig[cat]?.icon} ${categoryConfig[cat]?.label}`}
                </button>
              ))}
            </div>

            {/* Difficulty Filter */}
            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={e => setDifficulty(e.target.value)}
              className="px-4 py-3 bg-gray-50 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400 border border-gray-200 text-sm"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        {/* Featured Games */}
        {category === 'all' && search === '' && difficulty === 'all' && featuredGames.length > 0 && (
          <div className="mb-10">
            <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Crown className="w-6 h-6 text-amber-500" />
              Featured Games
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredGames.map(game => (
                <Link key={game.id} href={/^\/games\/[a-z0-9_/-]+$/i.test(game.route_path) ? game.route_path : `/games/${encodeURIComponent(game.slug)}`}
                  className="group bg-white rounded-2xl p-5 shadow-md hover:shadow-xl transition-all border-2 border-amber-200 hover:border-amber-400 relative overflow-hidden">
                  <div className="absolute top-3 right-3">
                    <Crown className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">{game.emoji}</div>
                  <h3 className="font-bold text-gray-800 mb-1">{game.name}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2 mb-3">{game.description}</p>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-medium px-2 py-1 rounded-full bg-gradient-to-r ${categoryConfig[game.category]?.color || 'from-gray-400 to-gray-500'} text-white`}>
                      {categoryConfig[game.category]?.label || game.category}
                    </span>
                    <span className="text-xs font-medium text-purple-800">{game.slug === 'tictactoe' ? 'Play on two devices' : game.max_players === 1 ? 'Solo play' : 'Play on one screen'}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Bollywood Games Section */}
        {category === 'all' && search === '' && difficulty === 'all' && (
          <div className="mb-10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                <Film className="w-6 h-6 text-amber-500" />
                Bollywood Games
                <span className="text-sm font-normal text-gray-500">({BOLLYWOOD_GAME_COUNT})</span>
              </h2>
              <Link href="/games/bollywood" className="text-sm font-semibold text-amber-600 hover:text-amber-800 flex items-center gap-1">
                See all <Clapperboard className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {BOLLYWOOD_GAMES_SHOWCASE.map(g => (
                <Link key={g.slug} href={`/games/bollywood/${g.slug}`}
                  className="group bg-white rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-all border border-amber-100 hover:border-amber-300">
                  {PRO_ART_SLUGS.has(g.slug)
                    ? <GameArtPro title={g.name} subtitle={g.category} emoji={g.emoji} gradient={g.gradient} slug={g.slug} />
                    : <GameArt title={g.name} subtitle={g.category} emoji={g.emoji} gradient={g.gradient} pattern="auto" />}
                  <div className="p-3">
                    <div className="text-xs font-bold text-gray-800 mb-1 truncate">{g.name}</div>
                    <div className="text-[10px] text-gray-400 line-clamp-1">{g.tagline}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* All Games Grid */}
        <div>
          <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Gamepad2 className="w-6 h-6 text-purple-500" />
            {category === 'all' ? 'All Games' : `${categoryConfig[category]?.label} Games`}
            <span className="text-sm font-normal text-gray-500">({filteredGames.length})</span>
          </h2>

          {filteredGames.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-gray-500 text-lg">No games found matching your filters</p>
              <button onClick={() => { setCategory('all'); setSearch(''); setDifficulty('all'); }}
                className="mt-4 px-6 py-2 bg-purple-500 text-white rounded-xl hover:bg-purple-600 transition-all">
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredGames.map(game => (
                <Link key={game.id} href={/^\/games\/[a-z0-9_/-]+$/i.test(game.route_path) ? game.route_path : `/games/${encodeURIComponent(game.slug)}`}
                  className="group bg-white rounded-2xl p-5 shadow-md hover:shadow-xl transition-all border border-gray-100 hover:border-purple-200 relative overflow-hidden">
                  <div className="text-4xl mb-3 group-hover:scale-110 transition-transform">{game.emoji}</div>
                  <h3 className="font-bold text-gray-800 mb-1">{game.name}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2 mb-3">{game.description}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-medium px-2 py-1 rounded-full bg-gradient-to-r ${categoryConfig[game.category]?.color || 'from-gray-400 to-gray-500'} text-white`}>
                        {categoryConfig[game.category]?.label || game.category}
                      </span>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        game.difficulty === 'easy' ? 'bg-green-100 text-green-700' :
                        game.difficulty === 'medium' ? 'bg-amber-100 text-amber-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {game.difficulty}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <Users className="w-3 h-3" />
                      {game.min_players === game.max_players ? game.min_players : `${game.min_players}-${game.max_players}`}
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                    <span className="text-xs font-medium text-purple-800">{game.slug === 'tictactoe' ? 'Play on two devices' : game.max_players === 1 ? 'Solo play' : 'Play on one screen'}</span>
                    <span className="text-xs text-purple-600 font-medium group-hover:translate-x-1 transition-transform">
                      Play Now →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
