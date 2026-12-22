'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { celebrateWin } from '@/lib/winCelebrate';
import { logAutoMilestone } from '@/lib/relationship';
import { generateGameCode } from '@/lib/gameShare';

export type PlayerInfo = {
  id: string;
  username: string;
};

type SessionStatus = 'idle' | 'waiting' | 'active' | 'completed';
type GameState = Record<string, unknown>;

type GameSessionState = {
  sessionId: string | null;
  sessionCode: string | null;
  players: PlayerInfo[];
  gameState: GameState;
  status: SessionStatus;
  currentTurn: string | null;
};

type GameSessionContextValue = {
  state: GameSessionState;
  createSession: (gameType: string) => Promise<string | null>;
  joinSession: (code: string) => Promise<boolean>;
  leaveSession: () => Promise<void>;
  updateGameState: (state: GameState) => Promise<void>;
  setCurrentTurn: (playerId: string) => Promise<void>;
  completeSession: (winnerId?: string) => Promise<void>;
};

const IDLE_STATE: GameSessionState = {
  sessionId: null,
  sessionCode: null,
  players: [],
  gameState: {},
  status: 'idle',
  currentTurn: null,
};

const GameSessionContext = createContext<GameSessionContextValue>({
  state: IDLE_STATE,
  createSession: async () => null,
  joinSession: async () => false,
  leaveSession: async () => {},
  updateGameState: async () => {},
  setCurrentTurn: async () => {},
  completeSession: async () => {},
});

export function useGameSession() {
  return useContext(GameSessionContext);
}

const POLL_INTERVAL = 2000;
const STATUSES: SessionStatus[] = ['idle', 'waiting', 'active', 'completed'];

function asGameState(value: unknown): GameState | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as GameState
    : null;
}

function asPlayers(value: unknown): PlayerInfo[] | null {
  if (!Array.isArray(value)) return null;
  const players = value.flatMap((player) => {
    if (!player || typeof player !== 'object') return [];
    const record = player as Record<string, unknown>;
    return typeof record.id === 'string'
      ? [{ id: record.id, username: typeof record.username === 'string' ? record.username : '' }]
      : [];
  });
  return players.length > 0 ? players : null;
}

export function GameSessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GameSessionState>(IDLE_STATE);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const clearPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const applyRow = useCallback((data: Record<string, unknown>) => {
    setState((prev) => {
      const playerIds = [data.player1_id, data.player2_id].filter(
        (id): id is string => typeof id === 'string',
      );
      return {
        ...prev,
        sessionId: typeof data.id === 'string' ? data.id : prev.sessionId,
        sessionCode: typeof data.session_code === 'string' ? data.session_code : prev.sessionCode,
        gameState: asGameState(data.game_state) ?? prev.gameState,
        status: STATUSES.includes(data.status as SessionStatus)
          ? data.status as SessionStatus
          : prev.status,
        currentTurn: typeof data.current_turn === 'string' ? data.current_turn : prev.currentTurn,
        players: playerIds.length > 0
          ? playerIds.map((id) => prev.players.find((player) => player.id === id) ?? { id, username: '' })
          : prev.players,
      };
    });
  }, []);

  const fetchSession = useCallback(async (sessionId: string) => {
    if (sessionIdRef.current !== sessionId) return;
    try {
      const { data, error } = await supabase
        .from('game_sessions')
        .select('*')
        .eq('id', sessionId)
        .maybeSingle();
      if (data && !error && sessionIdRef.current === sessionId) {
        applyRow(data as Record<string, unknown>);
      }
    } catch {
      // Polling/realtime will retry; a transient fetch failure is not fatal.
    }
  }, [applyRow]);

  const startPolling = useCallback((sessionId: string) => {
    if (sessionIdRef.current !== sessionId) return;
    clearPolling();
    void fetchSession(sessionId);
    pollTimerRef.current = setInterval(() => {
      void fetchSession(sessionId);
    }, POLL_INTERVAL);
  }, [clearPolling, fetchSession]);

  const broadcastUpdate = useCallback((update: Record<string, unknown>) => {
    const sessionId = sessionIdRef.current;
    const channel = channelRef.current;
    if (!sessionId || !channel) return;
    void channel.send({
      type: 'broadcast',
      event: 'game-update',
      payload: { sessionId, ...update },
    }).catch(() => {
      // The database write plus polling fallback reconcile a failed broadcast.
    });
  }, []);

  const subscribeRealtime = useCallback((sessionId: string) => {
    clearPolling();
    if (channelRef.current) {
      const previous = channelRef.current;
      channelRef.current = null;
      void supabase.removeChannel(previous);
    }

    const channel = supabase
      .channel(`game-session-${sessionId}`, { config: { broadcast: { ack: true } } })
      .on('broadcast', { event: 'game-update' }, (payload: { payload?: Record<string, unknown> }) => {
        const body = payload.payload;
        if (!body || body.sessionId !== sessionId || sessionIdRef.current !== sessionId) return;
        const gameState = asGameState(body.gameState);
        const players = asPlayers(body.players);
        setState((prev) => ({
          ...prev,
          gameState: gameState ?? prev.gameState,
          status: STATUSES.includes(body.status as SessionStatus)
            ? body.status as SessionStatus
            : prev.status,
          currentTurn: typeof body.currentTurn === 'string' ? body.currentTurn : prev.currentTurn,
          players: players ?? prev.players,
        }));
      })
      .subscribe((status) => {
        if (sessionIdRef.current !== sessionId) return;
        if (status === 'SUBSCRIBED') {
          clearPolling();
          void fetchSession(sessionId);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          startPolling(sessionId);
        }
      });
    channelRef.current = channel;
    // Poll until realtime proves it is subscribed; SUBSCRIBED clears this.
    startPolling(sessionId);
  }, [clearPolling, fetchSession, startPolling]);

  const createSession = useCallback(async (gameType: string): Promise<string | null> => {
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession) return null;

      const code = generateGameCode();
      const { data, error } = await supabase
        .from('game_sessions')
        .insert({
          game_type: gameType,
          session_code: code,
          player1_id: authSession.user.id,
          player2_id: null,
          game_state: {},
          status: 'waiting',
          current_turn: authSession.user.id,
        })
        .select('id, session_code')
        .single();

      if (error || !data) {
        console.error('Failed to create session:', error);
        return null;
      }

      sessionIdRef.current = data.id;
      setState({
        sessionId: data.id,
        sessionCode: data.session_code,
        players: [{ id: authSession.user.id, username: authSession.user.email || '' }],
        gameState: {},
        status: 'waiting',
        currentTurn: authSession.user.id,
      });
      subscribeRealtime(data.id);
      return data.session_code;
    } catch (err) {
      console.error('createSession error:', err);
      return null;
    }
  }, [subscribeRealtime]);

  const joinSession = useCallback(async (code: string): Promise<boolean> => {
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      if (!authSession) return false;

      const { data: existing } = await supabase
        .from('game_sessions')
        .select('*')
        .eq('session_code', code)
        .eq('status', 'waiting')
        .is('player2_id', null)
        .maybeSingle();
      if (!existing) return false;

      // Atomic claim: only one joiner can move this exact waiting row to active.
      const { data: claimed, error } = await supabase
        .from('game_sessions')
        .update({ player2_id: authSession.user.id, status: 'active' })
        .eq('id', existing.id)
        .eq('status', 'waiting')
        .is('player2_id', null)
        .select('*')
        .maybeSingle();
      if (error || !claimed) return false;

      sessionIdRef.current = claimed.id;
      setState({
        sessionId: claimed.id,
        sessionCode: claimed.session_code,
        players: [
          { id: claimed.player1_id, username: '' },
          { id: authSession.user.id, username: authSession.user.email || '' },
        ],
        gameState: asGameState(claimed.game_state) ?? {},
        status: 'active',
        currentTurn: claimed.player1_id,
      });
      subscribeRealtime(claimed.id);
      return true;
    } catch (err) {
      console.error('joinSession error:', err);
      return false;
    }
  }, [subscribeRealtime]);

  const leaveSession = useCallback(async () => {
    sessionIdRef.current = null;
    clearPolling();
    if (channelRef.current) {
      const channel = channelRef.current;
      channelRef.current = null;
      try { await supabase.removeChannel(channel); } catch { /* already closed */ }
    }
    setState(IDLE_STATE);
  }, [clearPolling]);

  const updateGameState = useCallback(async (newState: GameState) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    // Optimistic locally and over broadcast first; persistence follows.
    setState((prev) => ({ ...prev, gameState: newState }));
    broadcastUpdate({ gameState: newState });
    const { error } = await supabase
      .from('game_sessions')
      .update({ game_state: newState })
      .eq('id', sessionId);
    if (error) {
      console.error('updateGameState error:', error);
      void fetchSession(sessionId);
    }
  }, [broadcastUpdate, fetchSession]);

  const setCurrentTurn = useCallback(async (playerId: string) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    setState((prev) => ({ ...prev, currentTurn: playerId }));
    broadcastUpdate({ currentTurn: playerId });
    const { error } = await supabase
      .from('game_sessions')
      .update({ current_turn: playerId })
      .eq('id', sessionId);
    if (error) void fetchSession(sessionId);
  }, [broadcastUpdate, fetchSession]);

  const completeSession = useCallback(async (winnerId?: string) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    setState((prev) => ({ ...prev, status: 'completed' }));
    broadcastUpdate({ status: 'completed' });
    clearPolling();
    try {
      const { data: { session: authSession } } = await supabase.auth.getSession();
      await supabase
        .from('game_sessions')
        .update({
          status: 'completed',
          winner_id: winnerId || null,
          ended_at: new Date().toISOString(),
        })
        .eq('id', sessionId);
      const me = authSession?.user.id;
      if (me && (!winnerId || winnerId === me)) celebrateWin();
      if (me) void logAutoMilestone(me, 'first_game', 'We finished our first game together', '🎮');
    } catch (err) {
      console.error('completeSession error:', err);
    }
  }, [broadcastUpdate, clearPolling]);

  useEffect(() => () => {
    sessionIdRef.current = null;
    clearPolling();
    if (channelRef.current) void supabase.removeChannel(channelRef.current);
  }, [clearPolling]);

  const value: GameSessionContextValue = {
    state,
    createSession,
    joinSession,
    leaveSession,
    updateGameState,
    setCurrentTurn,
    completeSession,
  };

  return <GameSessionContext.Provider value={value}>{children}</GameSessionContext.Provider>;
}
