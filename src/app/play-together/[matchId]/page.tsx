'use client';

/**
 * Love Dove two-device game room.
 *
 * The room owns the tic-tac-toe state and passes it into the lazy-loaded
 * 3D scene. Broadcast protocol v2 carries a session id, per-sender
 * sequence, round identity, and a full validated snapshot. Presence pings
 * reconcile late joiners/reconnects; reliable sends queue until subscribed
 * and retry with the same sequence when acknowledgement fails.
 */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { RealtimeChannel } from '@supabase/supabase-js';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Crown, Heart, Loader2, Play, RotateCcw, Trophy, UserCheck, Wifi, WifiOff } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import SpicyDuo from '@/components/games/SpicyDuo';
import { inviteGameDestination } from '@/lib/playInviteRoute';

const GameScene3D = dynamic(() => import('./GameScene3D'), {
  ssr: false,
  loading: () => <div className="flex h-[340px] w-full items-center justify-center rounded-2xl bg-gradient-to-br from-pink-100 via-rose-50 to-sky-100 text-sm font-bold text-rose-700 sm:h-[420px]">Loading the 3D board…</div>,
});

type Cell = 'X' | 'O' | null;
type Winner = Cell | 'draw';
type RoomState = { board: Cell[]; turn: 'X' | 'O'; winner: Winner; lastMove: number | null };
type Outbound = { event: string; payload: any; attempts: number; timer?: number };

const WIN_LINES: number[][] = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const freshState = (): RoomState => ({ board: Array(9).fill(null) as Cell[], turn: 'X', winner: null, lastMove: null });
const makeId = () => { try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; } };

function checkWinner(board: Cell[]): Winner {
  for (const [a,b,c] of WIN_LINES) if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  return board.every((cell) => cell !== null) ? 'draw' : null;
}

function validateSnapshot(input: any): RoomState | null {
  if (!input || !Array.isArray(input.board) || input.board.length !== 9) return null;
  if (!input.board.every((cell: unknown) => cell === null || cell === 'X' || cell === 'O')) return null;
  const board = [...input.board] as Cell[];
  const xCount = board.filter((cell) => cell === 'X').length;
  const oCount = board.filter((cell) => cell === 'O').length;
  if (!(xCount === oCount || xCount === oCount + 1)) return null;
  const winner = checkWinner(board);
  const turn: 'X' | 'O' = xCount === oCount ? 'X' : 'O';
  let lastMove = typeof input.lastMove === 'number' && Number.isInteger(input.lastMove) ? input.lastMove : null;
  if (lastMove !== null) {
    const expectedLast = xCount === oCount ? 'O' : 'X';
    if (lastMove < 0 || lastMove > 8 || board[lastMove] !== expectedLast) lastMove = null;
  }
  return { board, turn, winner, lastMove };
}

function isSuperset(incoming: RoomState, current: RoomState): boolean {
  return current.board.every((cell, i) => cell === null || incoming.board[i] === cell);
}

function roomChannelName(idA: string, idB: string): string {
  return `ld-private:game:${[idA, idB].sort().join(':')}`;
}

export default function PlayTogetherPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center"><div className="w-12 h-12 border-4 border-pink-400 border-t-transparent rounded-full animate-spin" /></div>}>
      <PlayTogetherRoom />
    </Suspense>
  );
}

function PlayTogetherRoom() {
  const params = useParams();
  const searchParams = useSearchParams();
  const rawMatch = params.matchId;
  const matchId = typeof rawMatch === 'string' ? rawMatch : Array.isArray(rawMatch) ? rawMatch[0] ?? '' : '';
  const slug = searchParams.get('g') || 'tictactoe';
  const reducedMotion = useReducedMotion() ?? false;

  const [myId, setMyId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [hostResolution, setHostResolution] = useState<{ key: string; hostId: string | null } | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [friendName, setFriendName] = useState('your friend');
  const [connected, setConnected] = useState(false);
  const [friendPresent, setFriendPresent] = useState(false);
  const [started, setStarted] = useState(false);
  const [state, setState] = useState<RoomState>(freshState);
  const [roundView, setRoundView] = useState({ id: 'initial', index: 0 });

  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const friendLastPingRef = useRef<number | null>(null);
  const subscribedRef = useRef(false);
  const startedRef = useRef(false);
  const stateRef = useRef<RoomState>(freshState());
  const roleRef = useRef<'admin' | 'friend'>('admin');
  const outboxRef = useRef(new Map<string, Outbound>());
  const sessionIdRef = useRef('');
  useEffect(() => {
    if (!sessionIdRef.current) sessionIdRef.current = makeId();
  }, []);
  const mySeqRef = useRef(0);
  const roundIdRef = useRef('initial');
  const roundIndexRef = useRef(0);
  const roundStartedAtRef = useRef(0);
  const roundOwnerRef = useRef('');
  const partnerSessionRef = useRef<string | null>(null);
  const partnerSeqRef = useRef(0);
  const partnerSentAtRef = useRef(0);
  const partnerV2Ref = useRef(false);
  const lastPingReplyRef = useRef(0);

  const otherId = useMemo(() => {
    const halves = matchId.split(':');
    if (halves.length !== 2) return '';
    return halves[0] === myId ? halves[1] : halves[1] === myId ? halves[0] : '';
  }, [matchId, myId]);
  const hostKey = myId && otherId ? `${myId}:${otherId}:${slug}` : '';
  const hostId = hostResolution?.key === hostKey ? hostResolution.hostId : null;
  const hostResolved = !!hostKey && hostResolution?.key === hostKey;
  const isAdmin = !!myId && myId === (hostId ?? [myId, otherId].sort()[0]);
  useEffect(() => { roleRef.current = isAdmin ? 'admin' : 'friend'; }, [isAdmin]);
  const channelName = useMemo(() => (myId && otherId ? roomChannelName(myId, otherId) : null), [myId, otherId]);
  // friendPresent is transition-only state: 2s presence pings update a ref,
  // not state, so they never re-render the page or the 3D board.

  const applyState = useCallback((next: RoomState, nextStarted = true) => {
    stateRef.current = next;
    startedRef.current = nextStarted;
    setState(next);
    setStarted(nextStarted);
  }, []);

  const buildPayload = useCallback((extra: Record<string, unknown> = {}) => {
    if (!myId) return null;
    mySeqRef.current += 1;
    return {
      v: 2, userId: myId, sessionId: sessionIdRef.current, seq: mySeqRef.current, sentAt: Date.now(),
      slug, role: roleRef.current, started: startedRef.current,
      roundId: roundIdRef.current, roundIndex: roundIndexRef.current,
      roundStartedAt: roundStartedAtRef.current, roundOwner: roundOwnerRef.current,
      snapshot: { board: [...stateRef.current.board], turn: stateRef.current.turn, winner: stateRef.current.winner, lastMove: stateRef.current.lastMove },
      ...extra,
    };
  }, [myId, slug]);

  const attemptSendRef = useRef<(key: string) => void>(() => {});
  const attemptSend = useCallback((key: string) => {
    const item = outboxRef.current.get(key);
    const channel = roomChannelRef.current;
    if (!item || !channel || !subscribedRef.current) return;
    void channel.send({ type: 'broadcast', event: item.event, payload: item.payload })
      .then((result) => { if (result === 'ok') { outboxRef.current.delete(key); return; } throw new Error(String(result)); })
      .catch(() => {
        const current = outboxRef.current.get(key);
        if (!current || current.attempts >= 6) return;
        current.attempts += 1;
        current.timer = window.setTimeout(() => attemptSendRef.current(key), Math.min(2000, 250 * 2 ** current.attempts));
      });
  }, []);
  useEffect(() => {
    attemptSendRef.current = attemptSend;
  }, [attemptSend]);

  const flushOutbox = useCallback(() => {
    outboxRef.current.forEach((item, key) => { item.attempts = 0; attemptSend(key); });
  }, [attemptSend]);

  const sendReliable = useCallback((event: 'game-start' | 'game-state', payload: any) => {
    if (!payload) return;
    const key = `${event}:${payload.sessionId}:${payload.seq}`;
    outboxRef.current.set(key, { event, payload, attempts: 0 });
    attemptSend(key);
  }, [attemptSend]);

  const sendPing = useCallback((extra: Record<string, unknown> = {}) => {
    const payload = buildPayload(extra);
    if (!payload || !roomChannelRef.current || !subscribedRef.current) return;
    void roomChannelRef.current.send({ type: 'broadcast', event: 'room-ping', payload }).catch(() => {});
  }, [buildPayload]);

  useEffect(() => () => {
    outboxRef.current.forEach((item) => { if (item.timer) window.clearTimeout(item.timer); });
    outboxRef.current.clear();
  }, []);

  // Fast local session read; auth changes keep the room identity current.
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!alive) return;
      setMyId(session?.user?.id ?? null);
      setAuthChecked(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      setMyId(session?.user?.id ?? null);
      setAuthChecked(true);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  // Friend name and host role load in parallel and never block the socket.
  useEffect(() => {
    if (!myId || !otherId) return;
    let alive = true;
    const resolutionKey = `${myId}:${otherId}:${slug}`;
    const pairFilter = `and(from_user_id.eq.${myId},to_user_id.eq.${otherId}),and(from_user_id.eq.${otherId},to_user_id.eq.${myId})`;
    const loadName = async () => {
      try {
        const { data } = await supabase.from('profiles').select('full_name, username').eq('id', otherId).maybeSingle();
        if (alive) setFriendName(data?.full_name || data?.username || 'your friend');
      } catch { /* keep fallback */ }
    };
    const loadHost = async () => {
      try {
        // Both lookups in parallel — host resolution gates Start/myTurn,
        // so it must not pay two sequential round trips.
        const [accepted, latest] = await Promise.all([
          supabase.from('play_invites').select('from_user_id')
            .eq('game_slug', slug).eq('status', 'accepted').or(pairFilter)
            .order('created_at', { ascending: false }).limit(1),
          supabase.from('play_invites').select('from_user_id').or(pairFilter)
            .order('created_at', { ascending: false }).limit(1),
        ]);
        const host = (accepted.data?.[0]?.from_user_id ?? latest.data?.[0]?.from_user_id) as string | undefined;
        if (alive) setHostResolution({ key: resolutionKey, hostId: host ?? null });
      } catch { if (alive) setHostResolution({ key: resolutionKey, hostId: null }); }
    };
    void Promise.allSettled([loadName(), loadHost()]);
    return () => { alive = false; };
  }, [myId, otherId, slug]);

  useEffect(() => {
    if (!myId || !otherId || !channelName || (slug !== 'tictactoe' && slug !== 'spicy_duo')) return;
    const me = myId;
    const partner = otherId;
    subscribedRef.current = false;
    const channel = supabase.channel(channelName, { config: { private: true, broadcast: { ack: true } } });
    roomChannelRef.current = channel;

    const accept = (body: any): boolean => {
      if (!body || body.userId !== partner) return false;
      if (body.slug && body.slug !== slug) return false;
      if (body.v !== 2 || typeof body.seq !== 'number') return !partnerV2Ref.current;
      partnerV2Ref.current = true;
      if (body.sessionId !== partnerSessionRef.current) {
        if (typeof body.sentAt === 'number' && body.sentAt < partnerSentAtRef.current) return false;
        partnerSessionRef.current = body.sessionId ?? null;
        partnerSeqRef.current = 0;
      }
      if (body.seq <= partnerSeqRef.current) return false;
      partnerSeqRef.current = body.seq;
      if (typeof body.sentAt === 'number') partnerSentAtRef.current = body.sentAt;
      return true;
    };

    const resetRound = (body: any) => {
      roundIdRef.current = body.roundId;
      roundIndexRef.current = body.roundIndex;
      roundStartedAtRef.current = body.roundStartedAt ?? 0;
      roundOwnerRef.current = body.roundOwner ?? body.userId ?? '';
      setRoundView({ id: body.roundId, index: body.roundIndex });
      applyState(freshState(), true);
    };

    const roundGate = (body: any): 'current' | 'new' | 'stale' => {
      if (body.v !== 2 || !body.roundId || typeof body.roundIndex !== 'number') return roundIndexRef.current === 0 ? 'current' : 'stale';
      if (body.roundIndex < roundIndexRef.current) return 'stale';
      if (body.roundIndex > roundIndexRef.current) { resetRound(body); return 'new'; }
      if (body.roundId === roundIdRef.current) return 'current';
      const newer = (body.roundStartedAt ?? 0) > roundStartedAtRef.current ||
        ((body.roundStartedAt ?? 0) === roundStartedAtRef.current && (body.roundOwner ?? body.userId ?? '') > roundOwnerRef.current);
      if (!newer) return 'stale';
      resetRound(body);
      return 'new';
    };

    const processSnapshot = (body: any, fallbackFresh = false): boolean => {
      const gate = roundGate(body);
      if (gate === 'stale') return false;
      const snapshot = validateSnapshot(body.snapshot ?? body) ?? (fallbackFresh ? freshState() : null);
      if (!snapshot) return gate === 'new';
      if (gate === 'current' && startedRef.current && !isSuperset(snapshot, stateRef.current)) return false;
      applyState(snapshot, true);
      return true;
    };

    const replyPing = () => {
      const nowMs = Date.now();
      if (nowMs - lastPingReplyRef.current < 750) return;
      lastPingReplyRef.current = nowMs;
      sendPing({ reply: true });
    };
    const markPresent = () => {
      friendLastPingRef.current = Date.now();
      setFriendPresent((prev) => (prev ? prev : true));
    };

    channel
      .on('broadcast', { event: 'room-ping' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body)) return;
        const wasPresent = friendLastPingRef.current !== null && Date.now() - friendLastPingRef.current < 6500;
        markPresent();
        let reconciled = true;
        if (body.started) reconciled = processSnapshot(body);
        else if (body.v === 2) roundGate(body);
        if (!wasPresent || body.syncRequest || !reconciled) replyPing();
      })
      .on('broadcast', { event: 'room-sync-request' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body)) return;
        markPresent();
        if (body.started) processSnapshot(body);
        replyPing();
      })
      .on('broadcast', { event: 'game-start' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body)) return;
        markPresent();
        processSnapshot(body, true);
      })
      .on('broadcast', { event: 'game-state' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body)) return;
        markPresent();
        if (!processSnapshot(body)) replyPing();
      })
      .subscribe((status) => {
        const subscribed = status === 'SUBSCRIBED';
        subscribedRef.current = subscribed;
        setConnected(subscribed);
        setReconnecting(!subscribed && status !== 'CLOSED');
        if (!subscribed) return;
        flushOutbox();
        sendPing();
        const payload = buildPayload({ syncRequest: true });
        if (payload) void channel.send({ type: 'broadcast', event: 'room-sync-request', payload }).catch(() => {});
      });

    const pingTimer = window.setInterval(() => sendPing(), 2000);
    // Presence decay: only flips state on the present→away transition.
    const decayTimer = window.setInterval(() => {
      const present = friendLastPingRef.current !== null && Date.now() - friendLastPingRef.current < 6500;
      setFriendPresent((prev) => (prev === present ? prev : present));
    }, 1000);
    return () => {
      window.clearInterval(pingTimer);
      window.clearInterval(decayTimer);
      subscribedRef.current = false;
      setConnected(false);
      if (roomChannelRef.current === channel) roomChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [myId, otherId, channelName, slug, applyState, buildPayload, flushOutbox, sendPing]);

  const startGame = useCallback(() => {
    if (!myId || !hostResolved) return;
    roundIndexRef.current += 1;
    roundIdRef.current = makeId();
    roundStartedAtRef.current = Date.now();
    roundOwnerRef.current = myId;
    setRoundView({ id: roundIdRef.current, index: roundIndexRef.current });
    applyState(freshState(), true);
    sendReliable('game-start', buildPayload());
  }, [myId, hostResolved, applyState, buildPayload, sendReliable]);

  const myMark: 'X' | 'O' = isAdmin ? 'X' : 'O';
  const myTurn = hostResolved && started && state.winner === null && state.turn === myMark;

  const playCell = useCallback((i: number) => {
    const current = stateRef.current;
    if (!myId || !hostResolved || !startedRef.current || current.winner !== null || current.turn !== myMark || current.board[i] !== null) return;
    const board = [...current.board] as Cell[];
    board[i] = myMark;
    const next: RoomState = { board, turn: current.turn === 'X' ? 'O' : 'X', winner: checkWinner(board), lastMove: i };
    applyState(next, true);
    sendReliable('game-state', buildPayload({ snapshot: next }));
  }, [myId, hostResolved, myMark, applyState, buildPayload, sendReliable]);

  if (authChecked && !myId) {
    return <div className="mx-auto max-w-md px-5 py-20 text-center"><h1 className="text-2xl font-bold text-gray-900">Sign in to join your game</h1><Link href="/auth/login" className="mt-4 inline-block font-bold text-rose-700">Sign in</Link></div>;
  }
  if (!authChecked || myId === null) {
    return <div className="min-h-[60vh] flex items-center justify-center"><div className="text-center bg-white rounded-2xl border-2 border-pink-100 shadow-lg px-8 py-10"><Loader2 className="w-8 h-8 text-pink-400 animate-spin mx-auto mb-3" /><p className="text-sm font-bold text-gray-700">Opening your room…</p></div></div>;
  }
  if (!otherId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(otherId) || otherId === myId) {
    return <div className="min-h-[60vh] flex items-center justify-center"><div className="text-center bg-white rounded-2xl border-2 border-pink-100 shadow-lg px-8 py-10"><Heart className="w-8 h-8 text-pink-300 mx-auto mb-3" /><p className="text-sm font-bold text-gray-700">This room link looks incomplete.</p><Link href="/games" className="inline-block mt-3 text-xs font-bold text-pink-600 hover:text-rose-600">← Back to Games</Link></div></div>;
  }
  if (slug !== 'tictactoe' && slug !== 'spicy_duo') {
    return <div className="mx-auto max-w-md px-5 py-20 text-center"><h1 className="text-2xl font-bold text-gray-900">Open your game</h1><p className="mt-2 text-gray-600">This game runs on your own device.</p><Link href={inviteGameDestination(matchId, slug)} className="mt-4 inline-block font-bold text-rose-700">Go to game</Link></div>;
  }

  const reconnectBanner = reconnecting ? (
    <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-800" role="status">
      <Loader2 className="h-4 w-4 animate-spin" /> Reconnecting… your game stays right here.
    </div>
  ) : null;

  if (slug === 'spicy_duo') {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-gradient-to-br from-pink-50 via-white to-rose-50">
        <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Link href="/games/spicy" className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-pink-600 transition-colors"><ArrowLeft className="w-4 h-4" /> Spicy Games</Link>
            <div className="flex items-center gap-2 text-xs font-bold text-gray-400">{connected ? <><Wifi className="w-4 h-4 text-green-500" /> live</> : <><Loader2 className="w-4 h-4 animate-spin text-pink-400" /> connecting…</>}</div>
          </div>
          {reconnectBanner}
          <div className="bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-4 text-center">
            <h1 className="text-xl sm:text-2xl font-black text-gray-900">Spicy Duo <span className="text-pink-500">with</span> <span className="text-rose-500">{friendName}</span></h1>
            <div className="mt-3 inline-flex items-center gap-2 text-xs font-bold rounded-full px-4 py-2 bg-pink-50 border border-pink-100 text-gray-600">
              {friendPresent ? <><UserCheck className="w-4 h-4 text-green-500" />{friendName} is in the room</> : <><WifiOff className="w-4 h-4 text-gray-400" />Waiting for {friendName} to join…</>}
            </div>
            <p className="mt-3 text-xs text-gray-400">Same question, same time, two devices. The instant {friendName} taps, you see it.</p>
          </div>
          <SpicyDuo pair={matchId} myId={myId} light />
        </div>
      </div>
    );
  }

  const resultLabel = state.winner === 'draw' ? "It’s a draw!" : state.winner ? (state.winner === myMark ? 'You won! 🎉' : `${friendName} won!`) : '';
  const moveCount = state.board.filter(Boolean).length;

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-gradient-to-br from-pink-50 via-white to-rose-50">
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Link href="/games" className="flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-pink-600 transition-colors"><ArrowLeft className="w-4 h-4" /> Games</Link>
          <div className="flex items-center gap-2 text-xs font-bold text-gray-400">{connected ? <><Wifi className="w-4 h-4 text-green-500" /> live</> : <><Loader2 className="w-4 h-4 animate-spin text-pink-400" /> connecting…</>}</div>
        </div>
        {reconnectBanner}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-6 text-center">
          <h1 className="text-xl sm:text-2xl font-black text-gray-900">Tic-Tac-Toe <span className="text-pink-500">with</span> <span className="text-rose-500">{friendName}</span></h1>
          <div className="mt-3 inline-flex items-center gap-2 text-xs font-bold rounded-full px-4 py-2 bg-pink-50 border border-pink-100 text-gray-600">
            {friendPresent ? <><UserCheck className="w-4 h-4 text-green-500" />Your friend is in the room</> : <><WifiOff className="w-4 h-4 text-gray-400" />Waiting for {friendName} to join the room…</>}
          </div>
          <p className="mt-3 text-xs text-gray-400 flex items-center justify-center gap-1.5">
            {!hostResolved ? <>Resolving who goes first…</> : isAdmin ? <><Crown className="w-3.5 h-3.5 text-amber-500" /> You&apos;re the admin — Bear plays <b>X</b> for you</> : <>{friendName} goes first (X) — Panda plays <b>O</b> for you</>}
          </p>
          {!started && (
            <div className="mt-5">
              {isAdmin ? (
                <motion.button whileTap={{ scale: friendPresent && hostResolved ? 0.97 : 1 }} onClick={startGame} disabled={!friendPresent || !hostResolved} className="inline-flex items-center gap-2 px-7 py-3.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-black text-lg rounded-2xl shadow-lg shadow-pink-300/50 disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-xl transition-shadow"><Play className="w-5 h-5" /> Let&apos;s play</motion.button>
              ) : <p className="text-sm font-bold text-gray-500 flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin text-pink-400" />Waiting for {friendName} to start the game…</p>}
              {isAdmin && !friendPresent && <p className="text-[11px] text-gray-400 mt-2">{friendName} opens this room from the invite and it&apos;ll unlock.</p>}
            </div>
          )}
          {started && state.winner === null && (
            <div className="mt-5"><AnimatePresence mode="wait"><motion.p key={`${roundView.id}-${state.turn}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="text-sm font-bold text-gray-700">{myTurn ? <span className="text-pink-600">Your turn — tap a glowing cell 💕</span> : <span className="text-gray-400 flex items-center justify-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin text-pink-400" />Waiting for {friendName}&apos;s turn…</span>}</motion.p></AnimatePresence></div>
          )}
          {started && state.winner !== null && (
            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-center gap-2 text-2xl font-black text-rose-500"><Trophy className="w-6 h-6" /> {resultLabel}</div>
              <div className="flex justify-center"><motion.button whileTap={{ scale: 0.96 }} onClick={startGame} disabled={!hostResolved} className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold rounded-2xl shadow-lg shadow-pink-300/50 disabled:opacity-40"><RotateCcw className="w-4 h-4" /> Rematch</motion.button></div>
              {!isAdmin && <p className="text-[11px] text-gray-400 text-center">A rematch restarts with {friendName} going first (X).</p>}
            </div>
          )}
        </motion.div>

        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-2xl border-2 border-pink-100 shadow-lg shadow-pink-100/40 p-3 sm:p-4">
          <GameScene3D board={state.board} turn={state.turn} winner={state.winner} lastMove={state.lastMove} myMark={myMark} myTurn={myTurn} started={started} reducedMotion={reducedMotion} roundId={roundView.id} seq={roundView.index * 10 + moveCount} onCellSelect={playCell} />
          {started && (
            <div className="mt-4">
              <p className="mb-2 text-center text-[11px] font-black uppercase tracking-wide text-gray-400">Accessible board controls</p>
              <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto" aria-label="Tic-tac-toe board controls">
                {state.board.map((cell, i) => {
                  const inWinLine = state.winner !== null && state.winner !== 'draw' && WIN_LINES.some(([a,b,c]) => [a,b,c].includes(i) && state.board[a] === state.winner && state.board[b] === state.winner && state.board[c] === state.winner);
                  return (
                    <motion.button key={i} whileTap={myTurn && cell === null ? { scale: 0.94 } : {}} onClick={() => playCell(i)} disabled={!myTurn || cell !== null} aria-label={`Cell ${i + 1}${cell ? `, ${cell}` : ', empty'}`} className={`aspect-square rounded-xl border-2 flex items-center justify-center text-3xl font-black select-none transition-colors ${inWinLine ? 'bg-pink-100 border-pink-400' : 'bg-white border-pink-200'} ${cell === null && myTurn ? 'cursor-pointer hover:border-pink-400 hover:bg-pink-50' : 'cursor-default'}`}>
                      {cell && <motion.span key={`${roundView.id}-${i}-${cell}`} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }} className={cell === 'X' ? 'text-rose-500' : 'text-sky-500'}>{cell}</motion.span>}
                    </motion.button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-center gap-4 text-xs font-bold text-gray-400">
                <span className="flex items-center gap-1.5"><Crown className="w-3.5 h-3.5 text-amber-500" /> You: {myMark}</span>
                <span className="flex items-center gap-1.5"><Heart className="w-3.5 h-3.5 text-pink-400" /> {friendName}: {myMark === 'X' ? 'O' : 'X'}</span>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
