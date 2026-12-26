'use client';

// Global "Play with friend" button.
//
// Mounted once in the root layout. It activates ONLY on plain couple-game
// pages (/games/<slug>) and skips pages that already have their own
// friend UI:
//   - /games/bollywood/* (Bollywood pages render their own button)
//   - /games (catalog — has its own button + panel)
//   - /games/[slug] catch-all (its own friend-invite flow — detect it by
//     the absence of the individual game data below, and skip)
//
// It resolves the game name from STATIC_GAMES / bollywood data and offers
// the standard FriendPanel. The ?friend=1 deep-link and the
// ld_friend_pick handoff behave exactly like the per-page button.

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Clapperboard } from 'lucide-react';
import FriendPanel, { Friend } from './FriendPanel';
import { STATIC_GAMES } from '@/lib/staticGames';
import { getBollywoodGame } from '@/lib/bollywoodGames';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { sendPlayInvite, pairId, respondToPlayInvite } from '@/lib/social';
import toast from 'react-hot-toast';
import { inviteGameDestination } from '@/lib/playInviteRoute';

// Games that exist ONLY in the /games/[slug] catch-all page (no
// dedicated directory, not in STATIC_GAMES or the bollywood data).
const CATCHALL_GAME_NAMES: Record<string, string> = {
  'animalquiz': 'Animal Quiz',
  'anniversaryplanner': 'Anniversary Planner',
  'asteroids': 'Asteroids',
  'ballbounce': 'Ball Bounce',
  'balloonpop': 'Balloon Pop',
  'brickbreaker': 'Brick Breaker',
  'cardmatch': 'Card Match',
  'celebritycouples': 'Celebrity Couples',
  'charades': 'Charades',
  'colormatch': 'Color Match',
  'colorpersonality': 'Color Personality',
  'colorswitch': 'Color Switch',
  'couplebucketlist': 'Couple Bucket List',
  'couplechallenges': 'Couple Challenges',
  'couplegoals': 'Couple Goals',
  'coupletrivia': 'Couple Trivia',
  'couplewordsearch': 'Couple Word Search',
  'datenightideas': 'Date Night Ideas',
  'datenightroulette': 'Date Night Roulette',
  'diceroll': 'Dice Roll',
  'dodgeblocks': 'Dodge the Blocks',
  'dreaminterpretation': 'Dream Interpretation',
  'emojiquiz': 'Emoji Quiz',
  'endlessrunner': 'Endless Runner',
  'foodpreference': 'Food Preference',
  'fruitninja': 'Fruit Ninja Love',
  'guessthephoto': 'Guess the Photo',
  'helicopter': 'Helicopter Game',
  'historylovequiz': 'History Love Quiz',
  'jetpack': 'Jetpack Joyride',
  'lovecompatibility': 'Love Compatibility',
  'loveconfessions': 'Love Confessions',
  'lovejournal': 'Love Journal',
  'lovemadlibs': 'Love Mad Libs',
  'lovemessages': 'Love Messages',
  'loveplaylist': 'Love Playlist',
  'lovepoems': 'Love Poems',
  'loveriddle': 'Love Riddle',
  'lovetowerdefense': 'Love Tower Defense',
  'lovetrivia2': 'Love Trivia 2',
  'memorylane': 'Memory Lane',
  'memoryquiz': 'Memory Quiz',
  'movielines': 'Movie Lines',
  'movielovequiz': 'Movie Love Quiz',
  'musictastequiz': 'Music Taste Quiz',
  'neverhaveiever': 'Never Have I Ever',
  'patternmatch': 'Pattern Match',
  'personalityquiz': 'Personality Quiz',
  'pipeconnect': 'Pipe Connect',
  'promisecircle': 'Promise Circle',
  'quickmath': 'Quick Math',
  'refluxtest': 'Reflex Test',
  'relationshipquiz': 'Relationship Quiz',
  'scattergories': 'Scattergories',
  'sciencelove': 'Science of Love',
  'sequencememory': 'Sequence Memory',
  'simonsays': 'Simon Says',
  'spaceinvaders': 'Space Invaders Love',
  'spinthebottle': 'Spin the Bottle',
  'spotifyquiz': 'Spotify Quiz',
  'stacktower': 'Stack Tower',
  'strooptest': 'Stroop Test',
  'thisorthat': 'This or That',
  'travelquiz': 'Travel Quiz',
  'twotruths': 'Two Truths One Lie',
  'wordscramble': 'Word Scramble',
};

const PICK_KEY = 'ld_friend_pick';

// Friendly names for the dedicated game pages that live in their own
// /games/<slug> directory but are not part of STATIC_GAMES / bollywood.
// Shown in the FriendPanel header ("Playing X").
const DEDICATED_GAME_NAMES: Record<string, string> = {
  anniversary_planner: 'Anniversary Planner',
  boyfriend_rules: 'Boyfriend Rules',
  compatibilitytest: 'Compatibility Test',
  connectfour: 'Four in a Row',
  couple_bucketlist: 'Couple Bucket List',
  couple_drawing: 'Couple Drawing',
  couple_goals: 'Couple Goals',
  couple_goals2: 'Couple Goals 2',
  couple_goals_2: 'Couple Goals 2',
  couple_memory: 'Couple Memory',
  couple_memory_match: 'Couple Memory Match',
  couple_music_quiz: 'Couple Music Quiz',
  couple_photo: 'Couple Photo',
  couple_photo_story: 'Couple Photo Story',
  couple_pictionary: 'Couple Pictionary',
  couple_playlist: 'Couple Playlist',
  couple_poetry: 'Couple Poetry',
  couple_quiz: 'Couple Quiz',
  couple_reflex: 'Couple Reflex',
  couple_riddles: 'Couple Riddles',
  couple_scenarios: 'Couple Scenarios',
  couple_story2: 'Couple Story',
  couple_timecapsule: 'Couple Time Capsule',
  couple_truths: 'Couple Truths',
  couple_typing_race: 'Couple Typing Race',
  couple_word_search: 'Couple Word Search',
  couple_word_search2: 'Couple Word Search 2',
  couplecharades: 'Couple Charades',
  couplegolfs: 'Couple Golfs',
  couplememory2: 'Couple Memory',
  couplepatterns: 'Couple Patterns',
  couplepictionary: 'Couple Pictionary',
  couplequiz2: 'Couple Quiz',
  coupleriddles: 'Couple Riddles',
  couplescramble: 'Couple Scramble',
  coupletrivia2: 'Couple Trivia',
  chipsgolf: 'Chips Golf',
  cupidsarrow: "Cupid's Arrow",
  cuppydoku: 'Cuppydoku',
  dancechallenge: 'Dance Challenge',
  dontfry: "Don't Fry the Doves",
  duckdash: 'Duckling Dash',
  drawingchallenge: 'Drawing Challenge',
  emojicharades: 'Emoji Charades',
  emojistory: 'Emoji Story',
  whichdifferent: 'Odd One Out',
  firstdate: 'First Date',
  flappyheart: 'Flappy Heart',
  future_together: 'Future Together',
  game2048: '2048',
  girlfriend_rules: 'Girlfriend Rules',
  hangman: 'Hangman Love',
  heartcatcher: 'Heart Catcher',
  heartcolors: 'Heart Colors',
  heartmatch: 'Heart Match',
  heartmath: 'Heart Math',
  heartpuzzle: 'Heart Puzzle',
  heartquiz: 'Heart Quiz',
  heartrhythm: 'Heart Rhythm',
  hearts: 'Hearts',
  heartspelling: 'Heart Spelling',
  hoopbattle: 'Hoop Battle',
  howwell_met: 'How Well We Met',
  kissinggame: 'Kissing Spinner',
  love_achievements: 'Love Achievements',
  love_bingo: 'Love Bingo',
  love_challenges: 'Love Challenges',
  love_compatibility: 'Love Compatibility',
  love_compatibility2: 'Love Compatibility 2',
  love_countdown: 'Love Countdown',
  love_dares: 'Love Daress',
  love_dares2: 'Love Daress 2',
  love_emoji2: 'Love Emoji',
  love_emoji_quiz: 'Love Emoji Quiz',
  love_horoscope: 'Love Horoscope',
  love_journal: 'Love Journal',
  love_language_test: 'Love Language Test',
  love_madlibs: 'Love Mad Libs',
  love_qna: 'Love Q&A',
  love_quotes: 'Love Quotes',
  love_quotes_quiz: 'Love Quotes Quiz',
  love_resolutions: 'Love Resolutions',
  love_riddles: 'Love Riddles',
  love_riddles2: 'Love Riddles 2',
  love_scenario: 'Love Scenario',
  love_scenarios: 'Love Scenarios',
  love_scramble2: 'Love Scramble',
  love_story2: 'Love Story',
  love_story_builder: 'Love Story Builder',
  love_truths: 'Love Truths',
  love_wheel: 'Love Wheel',
  love_word_scramble: 'Love Word Scramble',
  love_word_search2: 'Love Word Search',
  lovebingo: 'Love Bingo',
  lovecalculator: 'Love Calculator',
  lovecrossword: 'Love Crossword',
  loveemojiquiz: 'Love Emoji Quiz',
  lovehangman2: 'Love Hangman',
  loveletter: 'Love Letter',
  loveletters: 'Love Letters',
  lovemath: 'Love Math',
  lovemaze: 'Love Maze',
  lovesequences: 'Love Sequences',
  lovesongquiz: 'Love Song Quiz',
  lovetrivia: 'Love Trivia',
  lovetyping: 'Love Typing',
  lovewordsearch: 'Love Word Search',
  loveyouknot: 'Love Knot',
  memory: 'Memory Match',
  memorypalace: 'Memory Palace',
  minisudoku: 'Mini Sudoku',
  numberguess: 'Number Guess',
  photoquiz: 'Photo Quiz',
  pong: 'Pong 2 Player',
  promisechain: 'Promise Chain',
  puzzlelove: 'Puzzle Love',
  quiz: 'Couple Quiz',
  relationship_goals: 'Relationship Goals',
  relationship_quiz: 'Relationship Quiz',
  relationship_riddles: 'Relationship Riddles',
  relationshipbingo: 'Relationship Bingo',
  rockpaperscissors: 'Rock Paper Scissors',
  romantic_calculator: 'Romantic Calculator',
  romantic_riddles2: 'Romantic Riddles',
  romantic_would_you_rather2: 'Romantic Would You Rather',
  seventythree: '73 of Us',
  snake: 'Love Snake',
  snatchfries: 'Snatch the Fries',
  speeddate: 'Speed Date',
  spotdiff: 'Spot the Difference',
  tictactoe: 'Tic-Tac-Toe',
  triviabattle: 'Trivia Battle',
  truthordare: 'Truth or Dare',
  typingrace: 'Typing Race',
  volleyball: 'Love Volley',
  who_knows_who: 'Who Knows Who',
  wordchain: 'Word Chain',
  wordduel: 'Word Duel',
  wordspill: 'Word Spill',
  wordweave: 'Word Weave',
  wouldyourather: 'Would You Rather',
  yeetmoth: 'Yeet the Moth',
};

/**
 * Pages that are NOT games but still offer the friend-list button:
 * picking a friend there sends a real play invite ("reunite & play")
 * instead of opening a specific game.
 */
const TOGETHER_PAGES: Record<string, string> = {
  '/miss-meter': 'Miss Meter',
};

type WaitingInvite = {
  name: string;
  matchId: string;
  slug: string;
  inviteId: string;
};

export default function GlobalPlayWithFriend() {
  const pathname = usePathname();
  const router = useRouter();
  const [active, setActive] = useState(false);
  const [gameName, setGameName] = useState('');
  const [gameSlug, setGameSlug] = useState('');
  const [together, setTogether] = useState(false);
  const [open, setOpen] = useState(false);
  /** Set while we wait for the friend to accept the invite before entering the room. */
  const [waiting, setWaiting] = useState<WaitingInvite | null>(null);
  // The realtime channel that watches our sent invite for the friend's reply.
  const watchChannelRef = useRef<RealtimeChannel | null>(null);
  const invitePollRef = useRef<number | null>(null);
  const inviteTimeoutRef = useRef<number | null>(null);
  const inviteSettledRef = useRef(false);
  // True once we cancel our own wait, so a racing "declined" event from our
  // own decline update doesn't toast "your friend declined".
  const cancelingRef = useRef(false);

  const stopWatching = () => {
    if (invitePollRef.current !== null) {
      window.clearInterval(invitePollRef.current);
      invitePollRef.current = null;
    }
    if (inviteTimeoutRef.current !== null) {
      window.clearTimeout(inviteTimeoutRef.current);
      inviteTimeoutRef.current = null;
    }
    if (watchChannelRef.current) {
      void supabase.removeChannel(watchChannelRef.current);
      watchChannelRef.current = null;
    }
  };

  const handleInviteStatus = (
    status: string | undefined,
    matchId: string,
    slug: string,
    friendName: string,
  ) => {
    if (inviteSettledRef.current) return;
    if (status === 'accepted') {
      inviteSettledRef.current = true;
      stopWatching();
      setWaiting(null);
      toast.success(`Let's go! Playing with ${friendName} 💕`);
      router.push(inviteGameDestination(matchId, slug));
    } else if (status === 'declined' || status === 'expired') {
      if (cancelingRef.current) return; // we declined it ourselves — stay quiet
      inviteSettledRef.current = true;
      stopWatching();
      setWaiting(null);
      toast(status === 'expired' ? 'That invite expired.' : `${friendName} declined the invite.`);
    }
  };

  // Durable fallback for the subscribe-after-insert race and for realtime
  // delivery failures: read the invite row directly. The settled guard makes
  // concurrent realtime/poll results idempotent.
  const checkInviteStatus = async (
    inviteId: string,
    matchId: string,
    slug: string,
    friendName: string,
  ) => {
    if (inviteSettledRef.current) return;
    try {
      const { data } = await supabase
        .from('play_invites')
        .select('status')
        .eq('id', inviteId)
        .maybeSingle();
      handleInviteStatus(data?.status, matchId, slug, friendName);
    } catch {
      // Realtime and the next bounded poll remain available.
    }
  };

  // Watch for our own invite being accepted/declined, then enter the shared
  // room. Realtime is the fast path; immediate + 2.5s status checks cover an
  // acceptance that lands before the subscription is established.
  const startWatching = (inviteId: string, matchId: string, slug: string, friendName: string) => {
    stopWatching();
    cancelingRef.current = false;
    inviteSettledRef.current = false;
    const channel = supabase.channel(`play-invite-watch-${inviteId}`);
    channel
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'play_invites', filter: `id=eq.${inviteId}` },
        (payload: { new?: { status?: string } }) => {
          handleInviteStatus(payload.new?.status, matchId, slug, friendName);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          void checkInviteStatus(inviteId, matchId, slug, friendName);
        }
      });
    watchChannelRef.current = channel;
    void checkInviteStatus(inviteId, matchId, slug, friendName);
    invitePollRef.current = window.setInterval(() => {
      void checkInviteStatus(inviteId, matchId, slug, friendName);
    }, 2500);
    inviteTimeoutRef.current = window.setTimeout(() => {
      if (inviteSettledRef.current || cancelingRef.current) return;
      inviteSettledRef.current = true;
      stopWatching();
      setWaiting(null);
      toast(`${friendName} didn't respond yet — you can invite them again.`);
    }, 180000);
  };

  // Unmount cleanup so a stale channel or timer never lingers.
  useEffect(() => () => stopWatching(), []);

  const inviteToRoom = async (f: Friend, slug: string, gameLabel: string) => {
    // Local session read — getUser() is a network round trip that delays
    // the invite (and therefore the friend's banner) on every tap.
    const { data: { session } } = await supabase.auth.getSession();
    const me = session?.user ?? null;
    if (!me) {
      // Signed out on this device — pass-and-play fallback (one screen).
      toast(`Sign in to invite ${f.name} to ${gameLabel}.`);
      setOpen(false);
      return;
    }
    const res = await sendPlayInvite(me.id, f.id, slug);
    if (!res.ok) {
      toast.error(res.error || 'Could not send the invite');
      return;
    }
    const matchId = pairId(me.id, f.id);
    setOpen(false);
    // Watch for the reply when we know which invite row to track.
    if (res.inviteId) {
      setWaiting({ name: f.name, matchId, slug, inviteId: res.inviteId });
      toast(`Waiting for ${f.name} to accept…`);
      startWatching(res.inviteId, matchId, slug, f.name);
    } else {
      // Could not read back the invite id — still send the friend into the room.
      router.push(inviteGameDestination(matchId, slug));
    }
  };

  const cancelWaiting = () => {
    cancelingRef.current = true;
    inviteSettledRef.current = true;
    const inviteId = waiting?.inviteId;
    stopWatching();
    setWaiting(null);
    if (inviteId) void respondToPlayInvite(inviteId, false);
  };

  useEffect(() => {
    const segs = pathname.split('/').filter(Boolean);

    // "Reunite & play" pages (Miss Meter / Our Story): friend list + invite.
    const togetherName = TOGETHER_PAGES[pathname];
    if (togetherName) {
      setGameSlug('tictactoe');
      setGameName('a game together');
      setTogether(true);
      setActive(true);
      const q = new URLSearchParams(window.location.search).get('friend');
      if (q === '1' || q === 'true') setOpen(true);
      return;
    }

    // /games/<slug> exactly — two segments, first is "games"
    if (segs.length !== 2 || segs[0] !== 'games') {
      setActive(false);
      setTogether(false);
      setOpen(false);
      return;
    }
    const slug = segs[1];
    // Pages that already provide a friend flow of their own
    if (slug === 'bollywood') return;

    setTogether(false); // leaving a "together" page — reset the flag
    const staticGame = STATIC_GAMES.find((g) => g.slug === slug || g.route_path === `/games/${slug}`);
    const bolly = getBollywoodGame(slug);
    const catchallName = CATCHALL_GAME_NAMES[slug];
    const dedicatedName = DEDICATED_GAME_NAMES[slug];
    if (!staticGame && !bolly && !dedicatedName && !catchallName) {
      // Unknown slug — probably the [slug] catch-all's own layout; stay quiet.
      setActive(false);
      return;
    }
    setGameSlug(slug);
    setGameName(staticGame?.name || bolly?.name || dedicatedName || catchallName || 'Game');
    setActive(true);

    // Deep-link: open the panel when arriving with ?friend=1
    const q = new URLSearchParams(window.location.search).get('friend');
    if (q === '1' || q === 'true') setOpen(true);

    // Handoff: a friend picked on the catalog page should auto-open here
    try {
      const pick = sessionStorage.getItem(PICK_KEY);
      if (pick) {
        const f = JSON.parse(pick);
        if (f?.name) {
          toast(`Continuing with ${f.name} — pick Play to invite them to the game 💕`);
        }
        sessionStorage.removeItem(PICK_KEY);
      }
    } catch {
      /* sessionStorage unavailable — ignore */
    }
  }, [pathname]);

  if (!active) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={!!waiting}
        className="fixed bottom-24 left-4 sm:left-6 z-50 inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-sm font-bold rounded-2xl shadow-lg shadow-orange-500/30 hover:shadow-xl hover:scale-105 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
      >
        <Clapperboard className="w-4 h-4" />
        {waiting ? `Waiting for ${waiting.name}…` : 'Play with friend'}
      </button>

      {/* Inline "waiting for accept" state with a Cancel (decline) path. */}
      {waiting && (
        <div className="fixed bottom-40 left-4 sm:left-6 z-50 inline-flex items-center gap-3 px-3 py-2 bg-white rounded-2xl shadow-lg border border-orange-100 text-xs font-bold text-gray-600">
          <span className="inline-block w-3 h-3 rounded-full bg-orange-400 animate-pulse" />
          Waiting for {waiting.name} to accept…
          <button
            onClick={cancelWaiting}
            className="text-gray-400 hover:text-rose-500 transition-colors font-bold"
            aria-label="Cancel invite"
          >
            Cancel
          </button>
        </div>
      )}

      <FriendPanel
        gameName={gameName}
        gameSlug={gameSlug}
        open={open}
        onClose={() => setOpen(false)}
        onPlayFriend={async (f: Friend) => {
          // Both the "reunite & play" pages and specific game pages now go
          // through the real two-device room: send the invite, wait for the
          // friend to accept, then enter the shared game.
          const slug = together ? 'tictactoe' : (gameSlug || 'tictactoe');
          await inviteToRoom(f, slug, gameName);
        }}
      />
    </>
  );
}
