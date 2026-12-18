'use client';

// Spicy Duo — two-device live-answer sync.
//
// ONE long-lived Supabase Realtime BROADCAST channel per page mount:
//   `ld-private:spicy-duo:<sortedPairA>:<sortedPairB>`
// where the pair is the two auth user ids sorted and joined with ':'.
// Because it is derived from the ids (not from who opened the page), BOTH
// ends compute the SAME channel name, so answers and presence land on each
// screen in under a second.
//
// Two broadcast events ride this channel:
//   'spicy-answer'  payload { userId, qIndex, choice, qIndexLatest }
//       — a partner tapped a choice on question qIndex. Receivers update the
//         live "they picked <option>" readout and, if the other is far ahead,
//         fast-forward (late-joiner catch-up) so both screens stay in sync.
//   'spicy-ping'    payload { userId, qIndex, answers }
//       — presence heartbeat every 5s so each side knows the partner is in
//         the room ("waiting for your partner to join" when absent). The ping
//         also carries the partner's position + answers, so a late-joiner
//         catches up on the first ping.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { SPICY_DUO_QUESTIONS } from '@/lib/spicyGames';

export type DuoAnswers = Record<number, number>; // qIndex -> option index

/** Same pair key as the play-together room: sorted ids joined with ':'. */
export function spicyDuoChannelName(idA: string, idB: string): string {
  return `ld-private:spicy-duo:${[idA, idB].sort().join(':')}`;
}

export interface UseSpicyDuo {
  /** Signed-in user id, or null while the auth token is resolving. */
  myId: string | null;
  /** The partner id, derivable only when `pairId` is a full '<a>:<b>' pair
   *  that includes my id. null when the room pair is unknown yet. */
  partnerId: string | null;
  /** True while the partner is pinging (they are in the room right now). */
  partnerPresent: boolean;
  /** Question index we are currently answering. */
  qIndex: number;
  total: number;
  /** What I answered on each question I have answered. */
  myAnswers: DuoAnswers;
  /** What the partner answered on each question they have answered. */
  partnerAnswers: DuoAnswers;
  /** Both answered the current question. */
  bothAnswered: boolean;
  /** Lock in my choice on `qIndex` and broadcast it. No-op if already set. */
  answer: (choice: number) => void;
  /** Move to the next question (call once both have answered the current one). */
  next: () => void;
  /** Restart the round from question 0 on BOTH devices. */
  restart: () => void;
}

export function useSpicyDuo(pairId: string | null, initialMyId?: string | null): UseSpicyDuo {
  const total = SPICY_DUO_QUESTIONS.length;

  const [myId, setMyId] = useState<string | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [partnerPresent, setPartnerPresent] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [myAnswers, setMyAnswers] = useState<DuoAnswers>({});
  const [partnerAnswers, setPartnerAnswers] = useState<DuoAnswers>({});

  // Refs so the channel handlers and the answer()/next() callbacks always read
  // CURRENT values without re-subscribing the channel (one socket, for life).
  const idxRef = useRef(0);
  const myRef = useRef<DuoAnswers>({});
  const partnerRef = useRef<DuoAnswers>({});
  const myIdRef = useRef<string | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  // When we last HEARD a ping from the partner (drives "partnerPresent").
  const partnerLastPingRef = useRef<number | null>(null);

  useEffect(() => { myIdRef.current = myId; }, [myId]);

  // Resolve my id: use the id the hosting page already has (the room page
  // resolves auth for its own presence), else fall back to the auth token.
  useEffect(() => {
    if (initialMyId) {
      setMyId(initialMyId);
      return;
    }
    let alive = true;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!alive) return;
      setMyId(user?.id ?? null);
    })();
    return () => { alive = false; };
  }, [initialMyId]);

  // Derive the partner id from the pair key ('<a>:<b>' sorted ids): it is
  // whichever half is NOT me.
  useEffect(() => {
    if (myId && pairId && pairId.includes(':')) {
      const [a, b] = pairId.split(':');
      const partner = a === myId ? b : b === myId ? a : null;
      setPartnerId(partner && partner !== myId ? partner : null);
    } else {
      setPartnerId(null);
    }
  }, [pairId, myId]);

  // The one long-lived duo channel — opened once the pair is known.
  useEffect(() => {
    if (!myId || !partnerId) return;
    const me = myId;
    const channel = supabase.channel(spicyDuoChannelName(me, partnerId), { config: { private: true } });
    channelRef.current = channel;

    const upsertPartner = (i: number, c: number) => {
      const p = partnerRef.current;
      if (p[i] === c) return;
      partnerRef.current = { ...p, [i]: c };
      setPartnerAnswers(partnerRef.current);
    };

    /** Jump to the partner's position if they are ahead, keeping only my
     *  in-range answers (late-joiner catch-up so both screens match). */
    const catchUp = (latest: number) => {
      if (latest <= idxRef.current) return;
      myRef.current = Object.fromEntries(
        Object.entries(myRef.current).filter(([k]) => Number(k) < latest),
      ) as DuoAnswers;
      setMyAnswers(myRef.current);
      idxRef.current = latest;
      setQIndex(latest);
    };

    channel
      .on('broadcast', { event: 'spicy-answer' }, (payload: unknown) => {
        const body = (payload as { payload?: { userId?: string; qIndex?: number; choice?: number; qIndexLatest?: number } })?.payload;
        if (!body || body.userId !== partnerId) return;
        if (typeof body.qIndex !== 'number' || typeof body.choice !== 'number') return;
        upsertPartner(body.qIndex, body.choice);
        catchUp(typeof body.qIndexLatest === 'number' ? body.qIndexLatest : body.qIndex);
      })
      .on('broadcast', { event: 'spicy-ping' }, (payload: unknown) => {
        const body = (payload as { payload?: { userId?: string; qIndex?: number; answers?: DuoAnswers } })?.payload;
        if (!body || body.userId !== partnerId) return;
        partnerLastPingRef.current = Date.now();
        setPartnerPresent(true);
        if (body.answers) {
          for (const [k, v] of Object.entries(body.answers)) {
            if (typeof v === 'number') upsertPartner(Number(k), v);
          }
        }
        if (typeof body.qIndex === 'number') catchUp(body.qIndex);
      })
      .on('broadcast', { event: 'spicy-restart' }, (payload: unknown) => {
        const body = (payload as { payload?: { userId?: string } })?.payload;
        if (!body || body.userId !== partnerId) return;
        myRef.current = {};
        partnerRef.current = {};
        idxRef.current = 0;
        setMyAnswers({});
        setPartnerAnswers({});
        setQIndex(0);
      })
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        // Announce ourselves so the partner sees us the instant they arrive.
        void channel.send({
          type: 'broadcast',
          event: 'spicy-ping',
          payload: { userId: me, qIndex: idxRef.current, answers: myRef.current },
        }).catch(() => {});
      });

    // Presence heartbeat every 5s — the other screen uses it to show "in the room".
    const ping = window.setInterval(() => {
      void channel.send({
        type: 'broadcast',
        event: 'spicy-ping',
        payload: { userId: me, qIndex: idxRef.current, answers: myRef.current },
      }).catch(() => {});
    }, 5000);
    // 5s tick: flip "present" off when pings stop arriving (partner left).
    const decay = window.setInterval(() => {
      setPartnerPresent(partnerLastPingRef.current !== null && Date.now() - partnerLastPingRef.current < 12000);
    }, 5000);

    return () => {
      window.clearInterval(ping);
      window.clearInterval(decay);
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [myId, partnerId]);

  const answer = useCallback((choice: number) => {
    const me = myIdRef.current;
    if (!me) return;
    const i = idxRef.current;
    if (myRef.current[i] !== undefined) return; // locked in — no re-answering
    myRef.current = { ...myRef.current, [i]: choice };
    setMyAnswers(myRef.current);
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'spicy-answer',
      payload: { userId: me, qIndex: i, choice, qIndexLatest: i },
    }).catch(() => {});
  }, []);

  const next = useCallback(() => {
    const i = idxRef.current + 1;
    idxRef.current = i;
    setQIndex(i);
    const me = myIdRef.current;
    if (!me) return;
    // Carry our new position on a ping so the partner fast-forwards in step.
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'spicy-ping',
      payload: { userId: me, qIndex: i, answers: myRef.current },
    }).catch(() => {});
  }, []);

  const restart = useCallback(() => {
    myRef.current = {};
    partnerRef.current = {};
    idxRef.current = 0;
    setMyAnswers({});
    setPartnerAnswers({});
    setQIndex(0);
    const me = myIdRef.current;
    if (!me) return;
    void channelRef.current?.send({
      type: 'broadcast',
      event: 'spicy-restart',
      payload: { userId: me },
    }).catch(() => {});
  }, []);

  const myAns = myAnswers[qIndex];
  const partnerAns = partnerAnswers[qIndex];
  const bothAnswered = myAns !== undefined && partnerAns !== undefined;

  return { myId, partnerId, partnerPresent, qIndex, total, myAnswers, partnerAnswers, bothAnswered, answer, next, restart };
}
