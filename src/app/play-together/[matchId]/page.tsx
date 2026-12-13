'use client';

/**
 * Love Dove — two-device game room ("Play with friend").
 *
 * /play-together/[matchId]?g=<game-slug> where matchId = sorted
 * `<idA>:<idB>` pair. The invited friend (from the banner or the
 * "Play with friend" panel) lands here too; both devices share ONE
 * Supabase Realtime BROADCAST channel, so a cell click shows up on the
 * other screen in well under a second (websocket, no polling).
 *
 * Roles: the SENDER of the latest play-invite between the pair is the
 * admin ("Let's play" belongs to them, and they are always X). The
 * room pings presence every 5s so each side can show the other's
 * status and enable "Let's play" only while the friend is present.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Crown, Heart, Loader2, Play, RotateCcw, Trophy, UserCheck,
  Wifi, WifiOff,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import SpicyDuo from '@/components/games/SpicyDuo';
import { inviteGameDestination } from '@/lib/playInviteRoute';

type Cell = 'X' | 'O' | null;
type Winner = Cell | 'draw';

const WIN_LINES: number[][] = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkWinner(board: Cell[]): Winner {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  if (board.every((c) => c !== null)) return 'draw';
  return null;
}

/** Same channel key as the legacy 3D sync (useGameSync): sorted pair. */
function roomChannelName(idA: string, idB: string): string {
  return `ld-private:game:${[idA, idB].sort().join(':')}`;
}

type RoomState = {
  board: Cell[];
  turn: 'X' | 'O';
  winner: Winner;
  lastMove: number | null;
};

const FRESH_STATE: RoomState = {
  board: Array(9).fill(null) as Cell[],
  turn: 'X',
  winner: null,
  lastMove: null,
};

export default function PlayTogetherPage() {
  // useSearchParams requires a Suspense boundary in Next (same pattern as
  // /add-friends and /proposals/new).
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-pink-400 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <PlayTogetherRoom />
    </Suspense>
  );
}

function PlayTogetherRoom() {
  const params = useParams();
  const searchParams = useSearchParams();
  // The match id comes from the PATH (/play-together/[matchId]), not the
  // query string. In Next 16 it may be a string or a string[], so guard.
  const rawMatch = params.matchId;
  const matchId = typeof rawMatch === 'string' ? rawMatch : Array.isArray(rawMatch) ? rawMatch[0] ?? '' : '';
  const slug = searchParams.get('g') || 'tictactoe';

  const [myId, setMyId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [hostId, setHostId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState(false);
  const [friendName, setFriendName] = useState('your friend');
  const [connected, setConnected] = useState(false);

  // Presence: when we last heard the friend's ping (they ping every 5s).
  const [friendLastPing, setFriendLastPing] = useState<number | null>(null);
  // 5s tick so "friend is in the room" flips off when pings stop arriving.
  const [now, setNow] = useState(Date.now());

  const [started, setStarted] = useState(false);
  const [state, setState] = useState<RoomState>(FRESH_STATE);

  // The one long-lived room channel — kept in a ref so move/start handlers
  // reuse it instead of opening a new socket per send.
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  // Mirrors `started` so the 5s presence ping can carry it (a late-joiner
  // who missed the admin's 'game-start' broadcast catches up on their next
  // ping). `started` only ever goes false→true within a room, so this is safe.
  const startedRef = useRef(false);
  // Mirrors `isAdmin` for the ping payload (the interval closure can't see
  // the state value it captured at mount).
  const roleRef = useRef<'admin' | 'friend'>('admin');


  const otherId = useMemo(() => {
    const halves = matchId.split(':');
    if (halves.length !== 2) return '';
    return halves[0] === myId ? halves[1] : halves[1] === myId ? halves[0] : '';
  }, [matchId, myId]);

  const isAdmin = myId === (hostId ?? [myId, otherId].sort()[0]);
  useEffect(() => { roleRef.current = isAdmin ? 'admin' : 'friend'; }, [isAdmin]);

  const channelName = useMemo(
    () => (myId && otherId ? roomChannelName(myId, otherId) : null),
    [myId, otherId]
  );

  const friendPresent = friendLastPing !== null && now - friendLastPing < 12000;

  // ── Auth + role + friend name (one pass, then a single batch of queries) ──
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!alive) return;
      setMyId(user?.id ?? null);
      setAuthChecked(true);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!myId || !otherId) return;
    let alive = true;

    (async () => {
      // Friend's display name (never block the room on it).
      try {
        const { data } = await supabase
          .from('profiles')
          .select('full_name, username')
          .eq('id', otherId)
          .maybeSingle();
        if (alive) setFriendName(data?.full_name || data?.username || 'your friend');
      } catch { /* table may not have these columns — keep the fallback name */ }

      // Who is the admin? The from_user of the newest invite between us
      // (any status) — "I added my friend, I am the admin". No row: I
      // opened the room first, so I'm the admin.
      try {
        const { data } = await supabase
          .from('play_invites')
          .select('from_user_id, status')
          .or(
            `and(from_user_id.eq.${myId},to_user_id.eq.${otherId}),and(from_user_id.eq.${otherId},to_user_id.eq.${myId})`
          )
          .order('created_at', { ascending: false })
          .limit(1);
        if (alive) setHostId(data?.[0]?.from_user_id ?? null);
      } catch { /* play_invites missing — default (I am admin) stands */ }
    })();

    return () => { alive = false; };
  }, [myId, otherId]);

  // ── Realtime room: presence pings + game sync, one long-lived channel ──
  useEffect(() => {
    if (!myId || !channelName || (slug !== 'tictactoe' && slug !== 'spicy_duo')) return;

    const channel = supabase.channel(channelName, { config: { private: true } });
    roomChannelRef.current = channel;

    channel
      .on('broadcast', { event: 'room-ping' }, (payload: any) => {
        const p = payload?.payload;
        if (p?.userId !== otherId || p.slug !== slug) return;
        setFriendLastPing(Date.now());
        // Late-joiner catch-up: if the friend already started the game,
        // mirror it here so both screens match (a 'game-start' that was
        // missed before this socket connected is recovered this way).
        if (p.started && !startedRef.current) {
          startedRef.current = true;
          setState(FRESH_STATE);
          setStarted(true);
        }
      })
      .on('broadcast', { event: 'game-start' }, (payload: any) => {
        const p = payload?.payload;
        if (p?.userId !== otherId) return;
        startedRef.current = true;
        setState(FRESH_STATE);
        setStarted(true);
      })
      .on('broadcast', { event: 'game-state' }, (payload: any) => {
        const p = payload?.payload;
        if (p?.userId !== otherId) return;
        if (!Array.isArray(p.board) || p.board.length !== 9) return;
        setState({
          board: p.board,
          turn: p.turn === 'O' ? 'O' : 'X',
          winner: p.winner ?? null,
          lastMove: typeof p.lastMove === 'number' ? p.lastMove : null,
        });
      })
      .subscribe((status) => {
        setConnected(status === 'SUBSCRIBED');
        setConnectionError(status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED');
        if (status !== 'SUBSCRIBED') return;
        void channel.send({ type: 'broadcast', event: 'room-ping', payload: { userId: myId, role: roleRef.current, slug, started: startedRef.current } }).catch(() => {});
      });

    // Presence ping every 5s while connected.
    const pingTimer = window.setInterval(() => {
      void channel.send({ type: 'broadcast', event: 'room-ping', payload: { userId: myId, role: roleRef.current, slug, started: startedRef.current } }).catch(() => {});
    }, 5000);
    const tickTimer = window.setInterval(() => setNow(Date.now()), 5000);

    return () => {
      window.clearInterval(pingTimer);
      window.clearInterval(tickTimer);
      roomChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId, otherId, channelName, slug]);

  /** Broadcast on the long-lived room channel (no new socket per send). */
  const sendOnRoom = useCallback((event: 'game-start' | 'game-state', payload: Record<string, unknown>) => {
    void roomChannelRef.current?.send({ type: 'broadcast', event, payload }).catch(() => {});
  }, []);

  const startGame = useCallback(() => {
    if (!myId) return;
    startedRef.current = true;
    sendOnRoom('game-start', { userId: myId });
    setState(FRESH_STATE);
    setStarted(true);
  }, [myId, sendOnRoom]);

  // ── A move: I may only click on MY turn. X is always the admin's mark ──
  const myMark: Cell = isAdmin ? 'X' : 'O';
  const myTurn = started && state.winner === null && state.turn === myMark;

  const playCell = (i: number) => {
    if (!myTurn || !myId || state.board[i] !== null) return;

    const board = [...state.board] as Cell[];
    board[i] = myMark;
    const nextTurn: 'X' | 'O' = state.turn === 'X' ? 'O' : 'X';
    const winner = checkWinner(board);

    // Optimistic: my mark lands instantly; the friend sees it via the
    // room channel — the same long-lived socket the presence pings run on.
    setState({ board, turn: nextTurn, winner, lastMove: i });
    sendOnRoom('game-state', { userId: myId, board, turn: nextTurn, winner: winner ?? null, lastMove: i });
  };

  const rematch = useCallback(() => {
    if (!myId) return;
    // The reset is deterministic on both ends: X = admin always goes first,
    // so a 'game-start' from either side restarts the same way.
    startedRef.current = true;
    sendOnRoom('game-start', { userId: myId });
    setState(FRESH_STATE);
    setStarted(true);
  }, [myId, sendOnRoom]);

  // ── Loading / auth gate ───────────────────────────────────────────────
  if (authChecked && !myId) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Sign in to join your game</h1>
        <Link href="/auth/login" className="mt-4 inline-block font-bold text-rose-700">Sign in</Link>
      </div>
    );
  }

  if (myId === null) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center bg-white rounded-2xl border-2 border-pink-100 shadow-lg px-8 py-10">
          <Loader2 className="w-8 h-8 text-pink-400 animate-spin mx-auto mb-3" />
          <p className="text-sm font-bold text-gray-700">Opening your room…</p>
        </div>
      </div>
    );
  }

  if (!otherId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(otherId) || otherId === myId) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center bg-white rounded-2xl border-2 border-pink-100 shadow-lg px-8 py-10">
          <Heart className="w-8 h-8 text-pink-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-gray-700">This room link looks incomplete.</p>
          <Link href="/games" className="inline-block mt-3 text-xs font-bold text-pink-600 hover:text-rose-600">
            ← Back to Games
          </Link>
        </div>
      </div>
    );
  }

  if (slug !== 'tictactoe' && slug !== 'spicy_duo') {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Open your game</h1>
        <p className="mt-2 text-gray-600">This game runs on your own device.</p>
        <Link href={inviteGameDestination(matchId, slug)} className="mt-4 inline-block font-bold text-rose-700">Go to game</Link>
      </div>
    );
  }

  if (connectionError) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <WifiOff className="mx-auto mb-4 text-rose-600" aria-hidden="true" />
        <h1 className="text-2xl font-bold text-gray-900">Couldn’t connect to this room</h1>
        <p className="mt-2 text-gray-600">Check your connection or ask your friend for a new invite.</p>
        <button type="button" className="mt-5 rounded-full bg-rose-700 px-5 py-2 font-semibold text-white" onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  }

  // ── Spicy Duo (g=spicy_duo): two-device live answers, same question ──
  // Both devices render the same SpicyDuo flow, synced over the
  // ld-spicy-duo-<pair> broadcast channel. No start gate needed — both
  // partners answer the same question at the same time.
  if (slug === 'spicy_duo') {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-gradient-to-br from-pink-50 via-white to-rose-50">
        <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-4">
          {/* header */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href="/games/spicy"
              className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-pink-600 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Spicy Games
            </Link>
            <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
              {connected ? (
                <><Wifi className="w-4 h-4 text-green-500" /> live</>
              ) : (
                <><Loader2 className="w-4 h-4 animate-spin text-pink-400" /> connecting…</>
              )}
            </div>
          </div>

          {/* title card */}
          <div className="bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-4 text-center">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900">
              Spicy Duo <span className="text-pink-500">with</span>{' '}
              <span className="text-rose-500">{friendName}</span>
            </h1>
            <div className="mt-3 inline-flex items-center gap-2 text-xs font-bold rounded-full px-4 py-2 bg-pink-50 border border-pink-100 text-gray-600">
              {friendPresent ? (
                <>
                  <UserCheck className="w-4 h-4 text-green-500" />
                  {friendName} is in the room
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-gray-400" />
                  Waiting for {friendName} to join…
                </>
              )}
            </div>
            <p className="mt-3 text-xs text-gray-400">
              Same question, same time, two devices. The instant {friendName} taps, you see it.
            </p>
          </div>

          {/* the two-device live-answer flow (own spicy broadcast channel) */}
          <SpicyDuo pair={myId ? matchId : null} myId={myId} light />
        </div>
      </div>
    );
  }

  const resultLabel =
    state.winner === 'draw' ? "It's a draw!" :
    state.winner ? (state.winner === myMark ? 'You won! 🎉' : `${friendName} won!`) : '';

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-gradient-to-br from-pink-50 via-white to-rose-50">
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        {/* header */}
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/games"
            className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-pink-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Games
          </Link>
          <div className="flex items-center gap-2 text-xs font-bold text-gray-400">
            {connected ? (
              <><Wifi className="w-4 h-4 text-green-500" /> live</>
            ) : (
              <><Loader2 className="w-4 h-4 animate-spin text-pink-400" /> connecting…</>
            )}
          </div>
        </div>

        {/* title card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-6 text-center"
        >
          <h1 className="text-xl sm:text-2xl font-black text-gray-900">
            Tic-Tac-Toe <span className="text-pink-500">with</span>{' '}
            <span className="text-rose-500">{friendName}</span>
          </h1>

          {/* presence */}
          <div className="mt-3 inline-flex items-center gap-2 text-xs font-bold rounded-full px-4 py-2 bg-pink-50 border border-pink-100 text-gray-600">
            {friendPresent ? (
              <>
                <UserCheck className="w-4 h-4 text-green-500" />
                Your friend is in the room
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-gray-400" />
                Waiting for {friendName} to join the room…
              </>
            )}
          </div>

          <p className="mt-3 text-xs text-gray-400 flex items-center justify-center gap-1.5">
            {isAdmin ? (
              <><Crown className="w-3.5 h-3.5 text-amber-500" /> You&apos;re the admin — you play <b>X</b> and go first</>
            ) : (
              <>{friendName} goes first (X) — you play <b>O</b></>
            )}
          </p>

          {/* start gate */}
          {!started && (
            <div className="mt-5">
              {isAdmin ? (
                <motion.button
                  whileTap={{ scale: friendPresent ? 0.97 : 1 }}
                  onClick={startGame}
                  disabled={!friendPresent}
                  className="inline-flex items-center gap-2 px-7 py-3.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black text-lg rounded-2xl shadow-lg shadow-pink-300/50 disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-xl transition-shadow"
                >
                  <Play className="w-5 h-5" /> Let&apos;s play
                </motion.button>
              ) : (
                <p className="text-sm font-bold text-gray-500 flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-pink-400" />
                  Waiting for {friendName} to start the game…
                </p>
              )}
              {isAdmin && !friendPresent && (
                <p className="text-[11px] text-gray-400 mt-2">
                  {friendName} opens this room (from the invite) and it&apos;ll unlock.
                </p>
              )}
            </div>
          )}

          {/* turn indicator while playing */}
          {started && state.winner === null && (
            <div className="mt-5">
              <AnimatePresence mode="wait">
                <motion.p
                  key={state.turn + (state.winner ?? '')}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="text-sm font-bold text-gray-700"
                >
                  {myTurn ? (
                    <span className="text-pink-600">Your turn — tap a square 💕</span>
                  ) : (
                    <span className="text-gray-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-pink-400" />
                      Waiting for {friendName}&apos;s turn…
                    </span>
                  )}
                </motion.p>
              </AnimatePresence>
            </div>
          )}

          {/* result + rematch */}
          {started && state.winner !== null && (
            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-center gap-2 text-2xl font-black text-rose-500">
                <Trophy className="w-6 h-6" /> {resultLabel}
              </div>
              <div className="flex justify-center">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={rematch}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold rounded-2xl shadow-lg shadow-pink-300/50"
                >
                  <RotateCcw className="w-4 h-4" /> Rematch
                </motion.button>
              </div>
              {!isAdmin && (
                <p className="text-[11px] text-gray-400 text-center">
                  A rematch restarts with {friendName} going first (X).
                </p>
              )}
            </div>
          )}
        </motion.div>

        {/* the board — solid white cells, pink borders (light theme safe) */}
        {started && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-4"
          >
            <div className="grid grid-cols-3 gap-2 max-w-[320px] mx-auto">
              {state.board.map((cell, i) => {
                const inWinLine = state.winner !== null && state.winner !== 'draw'
                  ? WIN_LINES.some(([a, b, c]) =>
                      [a, b, c].includes(i) && state.board[a] === state.winner &&
                      state.board[b] === state.winner && state.board[c] === state.winner)
                  : false;
                return (
                  <motion.button
                    key={i}
                    whileTap={myTurn && cell === null ? { scale: 0.94 } : {}}
                    onClick={() => playCell(i)}
                    aria-label={`Cell ${i + 1}`}
                    className={`aspect-square rounded-xl border-2 flex items-center justify-center text-3xl sm:text-4xl font-black select-none transition-colors ${
                      inWinLine
                        ? 'bg-pink-100 border-pink-400'
                        : 'bg-white border-pink-200'
                    } ${
                      cell === null && myTurn
                        ? 'cursor-pointer hover:border-pink-400 hover:bg-pink-50'
                        : 'cursor-default'
                    }`}
                  >
                    {cell && (
                      <motion.span
                        key={`${i}-${cell}`}
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                        className={cell === 'X' ? 'text-rose-500' : 'text-sky-500'}
                      >
                        {cell}
                      </motion.span>
                    )}
                  </motion.button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-center gap-4 text-xs font-bold text-gray-400">
              <span className="flex items-center gap-1.5"><Crown className="w-3.5 h-3.5 text-amber-500" /> You: {myMark}</span>
              <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-pink-400" /> {friendName}: {myMark === 'X' ? 'O' : 'X'}</span>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
