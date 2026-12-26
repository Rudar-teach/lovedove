'use client';

// Spicy Duo — two-device live-answer sync.
//
// Protocol v2: every payload carries a session id, a per-sender sequence,
// and a round identity (index + id + start time + owner). Receivers ignore
// duplicate/stale sequences and stale rounds, so a delayed pre-restart ping
// can no longer resurrect old answers. Answers/next/restart are queued
// until the channel is SUBSCRIBED and retried with the same sequence when
// the broadcast acknowledgement fails; the 2s presence ping carries a full
// snapshot (round, position, answers) as the reconciliation path for late
// joiners and reconnects.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { SPICY_DUO_QUESTIONS } from '@/lib/spicyGames';

export type DuoAnswers = Record<number, number>;

export function spicyDuoChannelName(idA: string, idB: string): string {
  return `ld-private:spicy-duo:${[idA, idB].sort().join(':')}`;
}

function makeId(): string {
  try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
}

function validateAnswers(input: unknown, total: number): DuoAnswers {
  const out: DuoAnswers = {};
  if (!input || typeof input !== 'object') return out;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || i >= total) continue;
    const options = SPICY_DUO_QUESTIONS[i]?.options.length ?? 0;
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < options) out[i] = v;
  }
  return out;
}

export interface UseSpicyDuo {
  myId: string | null;
  partnerId: string | null;
  partnerPresent: boolean;
  connected: boolean;
  qIndex: number;
  total: number;
  myAnswers: DuoAnswers;
  partnerAnswers: DuoAnswers;
  bothAnswered: boolean;
  answer: (choice: number) => void;
  next: () => void;
  restart: () => void;
}

type Outbound = { event: string; payload: any; attempts: number; timer?: number };

export function useSpicyDuo(pairId: string | null, initialMyId?: string | null): UseSpicyDuo {
  const total = SPICY_DUO_QUESTIONS.length;
  const [resolvedMyId, setResolvedMyId] = useState<string | null>(null);
  const myId = initialMyId ?? resolvedMyId;
  const partnerId = useMemo(() => {
    if (!myId || !pairId || !pairId.includes(':')) return null;
    const [a, b] = pairId.split(':');
    const partner = a === myId ? b : b === myId ? a : null;
    return partner && partner !== myId ? partner : null;
  }, [myId, pairId]);
  const [partnerPresent, setPartnerPresent] = useState(false);
  const [connected, setConnected] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [myAnswers, setMyAnswers] = useState<DuoAnswers>({});
  const [partnerAnswers, setPartnerAnswers] = useState<DuoAnswers>({});

  const idxRef = useRef(0);
  const myRef = useRef<DuoAnswers>({});
  const partnerRef = useRef<DuoAnswers>({});
  const myIdRef = useRef<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const subscribedRef = useRef(false);
  const partnerLastPingRef = useRef<number | null>(null);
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
  const lastPingReplyRef = useRef(0);
  const interactedRef = useRef(false);

  useEffect(() => { myIdRef.current = myId; }, [myId]);

  useEffect(() => {
    if (initialMyId) return;
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (alive) setResolvedMyId(user?.id ?? null);
    })();
    return () => { alive = false; };
  }, [initialMyId]);

  const attemptSendRef = useRef<(key: string) => void>(() => {});
  const attemptSend = useCallback((key: string) => {
    const item = outboxRef.current.get(key);
    const channel = channelRef.current;
    if (!item || !channel || !subscribedRef.current) return;
    void channel.send({ type: 'broadcast', event: item.event, payload: item.payload })
      .then((result) => {
        if (result === 'ok') { outboxRef.current.delete(key); return; }
        throw new Error(String(result));
      })
      .catch(() => {
        const current = outboxRef.current.get(key);
        if (!current || current.attempts >= 6) return;
        current.attempts += 1;
        const delay = Math.min(2000, 250 * 2 ** current.attempts);
        current.timer = window.setTimeout(() => attemptSendRef.current(key), delay);
      });
  }, []);
  useEffect(() => {
    attemptSendRef.current = attemptSend;
  }, [attemptSend]);

  const flushOutbox = useCallback(() => {
    outboxRef.current.forEach((item, key) => { item.attempts = 0; attemptSend(key); });
  }, [attemptSend]);

  const buildPayload = useCallback((extra: Record<string, unknown> = {}) => {
    const me = myIdRef.current;
    if (!me) return null;
    mySeqRef.current += 1;
    return {
      v: 2,
      userId: me,
      sessionId: sessionIdRef.current,
      seq: mySeqRef.current,
      sentAt: Date.now(),
      roundId: roundIdRef.current,
      roundIndex: roundIndexRef.current,
      roundStartedAt: roundStartedAtRef.current,
      roundOwner: roundOwnerRef.current,
      qIndex: idxRef.current,
      answers: myRef.current,
      ...extra,
    };
  }, []);

  const sendReliable = useCallback((event: string, payload: any) => {
    if (!payload) return;
    const key = `${event}:${payload.sessionId}:${payload.seq}`;
    outboxRef.current.set(key, { event, payload, attempts: 0 });
    attemptSend(key);
  }, [attemptSend]);

  const sendPing = useCallback((extra: Record<string, unknown> = {}) => {
    const payload = buildPayload(extra);
    if (!payload || !channelRef.current || !subscribedRef.current) return;
    void channelRef.current.send({ type: 'broadcast', event: 'spicy-ping', payload }).catch(() => {});
  }, [buildPayload]);

  // A different partner means a different game: reset round/sequence state.
  useEffect(() => {
    outboxRef.current.forEach((item) => { if (item.timer) window.clearTimeout(item.timer); });
    outboxRef.current.clear();
    idxRef.current = 0; myRef.current = {}; partnerRef.current = {};
    roundIdRef.current = 'initial'; roundIndexRef.current = 0; roundStartedAtRef.current = 0; roundOwnerRef.current = '';
    partnerSessionRef.current = null; partnerSeqRef.current = 0; partnerSentAtRef.current = 0;
    partnerLastPingRef.current = null; interactedRef.current = false;
    setQIndex(0); setMyAnswers({}); setPartnerAnswers({}); setPartnerPresent(false);
  }, [partnerId]);

  useEffect(() => {
    if (!myId || !partnerId) return;
    const me = myId;
    const partner = partnerId;
    subscribedRef.current = false;
    const channel = supabase.channel(spicyDuoChannelName(me, partner), {
      config: { private: true, broadcast: { ack: true } },
    });
    channelRef.current = channel;

    const markPresent = () => {
      partnerLastPingRef.current = Date.now();
      setPartnerPresent((prev) => (prev ? prev : true));
    };
    const resetRound = (body: any) => {
      roundIdRef.current = body.roundId; roundIndexRef.current = body.roundIndex;
      roundStartedAtRef.current = body.roundStartedAt ?? 0; roundOwnerRef.current = body.roundOwner ?? body.userId ?? '';
      idxRef.current = 0; myRef.current = {}; partnerRef.current = {}; interactedRef.current = false;
      setQIndex(0); setMyAnswers({}); setPartnerAnswers({});
    };
    const roundGate = (body: any): 'current' | 'new' | 'stale' => {
      if (!body.roundId || typeof body.roundIndex !== 'number') return roundIndexRef.current === 0 ? 'current' : 'stale';
      if (body.roundIndex < roundIndexRef.current) return 'stale';
      if (body.roundIndex > roundIndexRef.current) { resetRound(body); return 'new'; }
      if (body.roundId === roundIdRef.current) return 'current';
      const newer = (body.roundStartedAt ?? 0) > roundStartedAtRef.current ||
        ((body.roundStartedAt ?? 0) === roundStartedAtRef.current && (body.roundOwner ?? body.userId ?? '') > roundOwnerRef.current);
      if (!newer) return 'stale';
      resetRound(body);
      return 'new';
    };
    const accept = (body: any): boolean => {
      if (!body || body.userId !== partner) return false;
      if (body.v !== 2 || typeof body.seq !== 'number') return true;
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
    const mergePartnerAnswers = (answers: DuoAnswers) => {
      let changed = false;
      const next = { ...partnerRef.current };
      for (const [k, v] of Object.entries(answers)) {
        const i = Number(k);
        if (next[i] !== v) { next[i] = v; changed = true; }
      }
      if (changed) { partnerRef.current = next; setPartnerAnswers(next); }
    };
    const reconcilePosition = (partnerQ: unknown) => {
      if (typeof partnerQ !== 'number' || !Number.isFinite(partnerQ)) return;
      const target = Math.max(0, Math.min(total, Math.floor(partnerQ)));
      if (target <= idxRef.current) return;
      // True late joiner: no local interaction yet, jump to the partner.
      if (!interactedRef.current && idxRef.current === 0 && Object.keys(myRef.current).length === 0) {
        idxRef.current = target; setQIndex(target); return;
      }
      // Active round: advance only through questions both have answered,
      // never silently skip a question the local player has not answered.
      let i = idxRef.current;
      while (i < target && myRef.current[i] !== undefined && partnerRef.current[i] !== undefined) i += 1;
      if (i !== idxRef.current) { idxRef.current = i; setQIndex(i); }
    };
    const replyPing = () => {
      const now = Date.now();
      if (now - lastPingReplyRef.current < 750) return;
      lastPingReplyRef.current = now;
      sendPing({ reply: true });
    };

    channel
      .on('broadcast', { event: 'spicy-answer' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body) || roundGate(body) === 'stale') return;
        markPresent();
        const answeredIndex = typeof body.answeredIndex === 'number' ? body.answeredIndex : body.qIndex;
        mergePartnerAnswers(validateAnswers({ [answeredIndex]: body.choice }, total));
        if (body.answers) mergePartnerAnswers(validateAnswers(body.answers, total));
        reconcilePosition(typeof body.qIndexLatest === 'number' ? body.qIndexLatest : body.qIndex);
      })
      .on('broadcast', { event: 'spicy-ping' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body)) return;
        const wasPresent = partnerLastPingRef.current !== null && Date.now() - partnerLastPingRef.current < 6500;
        markPresent();
        if (roundGate(body) !== 'stale') {
          mergePartnerAnswers(validateAnswers(body.answers, total));
          reconcilePosition(body.qIndex);
        }
        if (!wasPresent || body.syncRequest) replyPing();
      })
      .on('broadcast', { event: 'spicy-sync-request' }, (payload: any) => {
        if (!accept(payload?.payload)) return;
        markPresent();
        replyPing();
      })
      .on('broadcast', { event: 'spicy-restart' }, (payload: any) => {
        const body = payload?.payload;
        if (!accept(body)) return;
        markPresent();
        if (body.v !== 2) {
          if (roundIndexRef.current !== 0) return;
          idxRef.current = 0; myRef.current = {}; partnerRef.current = {}; interactedRef.current = false;
          setQIndex(0); setMyAnswers({}); setPartnerAnswers({});
          return;
        }
        roundGate(body);
      })
      .subscribe((status) => {
        const subscribed = status === 'SUBSCRIBED';
        subscribedRef.current = subscribed;
        setConnected(subscribed);
        if (!subscribed) return;
        flushOutbox();
        sendPing();
        const payload = buildPayload({ syncRequest: true });
        if (payload) void channel.send({ type: 'broadcast', event: 'spicy-sync-request', payload }).catch(() => {});
      });

    const ping = window.setInterval(() => sendPing(), 2000);
    const decay = window.setInterval(() => {
      const present = partnerLastPingRef.current !== null && Date.now() - partnerLastPingRef.current < 6500;
      setPartnerPresent((prev) => (prev === present ? prev : present));
    }, 1000);
    return () => {
      window.clearInterval(ping);
      window.clearInterval(decay);
      subscribedRef.current = false;
      setConnected(false);
      if (channelRef.current === channel) channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [myId, partnerId, total, buildPayload, flushOutbox, sendPing]);

  const answer = useCallback((choice: number) => {
    const i = idxRef.current;
    if (i < 0 || i >= total || myRef.current[i] !== undefined) return;
    const options = SPICY_DUO_QUESTIONS[i]?.options.length ?? 0;
    if (!Number.isInteger(choice) || choice < 0 || choice >= options) return;
    interactedRef.current = true;
    myRef.current = { ...myRef.current, [i]: choice };
    setMyAnswers(myRef.current);
    sendReliable('spicy-answer', buildPayload({ answeredIndex: i, choice, qIndexLatest: i }));
  }, [buildPayload, sendReliable, total]);

  const next = useCallback(() => {
    const i = idxRef.current;
    if (i >= total) return;
    if (myRef.current[i] === undefined || partnerRef.current[i] === undefined) return;
    interactedRef.current = true;
    idxRef.current = i + 1;
    setQIndex(i + 1);
    sendReliable('spicy-ping', buildPayload({ advanced: true }));
  }, [buildPayload, sendReliable, total]);

  const restart = useCallback(() => {
    const me = myIdRef.current;
    if (!me) return;
    roundIndexRef.current += 1;
    roundIdRef.current = makeId();
    roundStartedAtRef.current = Date.now();
    roundOwnerRef.current = me;
    idxRef.current = 0; myRef.current = {}; partnerRef.current = {}; interactedRef.current = false;
    setQIndex(0); setMyAnswers({}); setPartnerAnswers({});
    sendReliable('spicy-restart', buildPayload({ answers: {}, qIndex: 0 }));
  }, [buildPayload, sendReliable]);

  const bothAnswered = myAnswers[qIndex] !== undefined && partnerAnswers[qIndex] !== undefined;
  return { myId, partnerId, partnerPresent, connected, qIndex, total, myAnswers, partnerAnswers, bothAnswered, answer, next, restart };
}
