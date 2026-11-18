'use client';

/**
 * Spicy Duo — Live Answers (two-device mode).
 *
 * Both partners open this route, each with the SAME ?pair=<idA>:<idB>
 * (sorted ids, the key of the shared `ld-spicy-duo-<pair>` broadcast
 * channel). They answer the same question on their own devices and each
 * screen shows the other's pick live. The room at
 * /play-together/<pair>?g=spicy_duo renders the exact same SpicyDuo flow.
 *
 * The pair normally arrives with the play-invite flow (the room link). Opened
 * directly with no pair, the screen tells the user how to get one.
 */

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import SpicyDuo from '@/components/games/SpicyDuo';

export default function SpicyDuoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="w-12 h-12 border-4 border-pink-400 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <SpicyDuoRoom />
    </Suspense>
  );
}

function SpicyDuoRoom() {
  const searchParams = useSearchParams();
  const pairParam = searchParams.get('pair');
  // Only accept a well-formed '<a>:<b>' pair so the channel key stays sane.
  const pairId = pairParam && pairParam.includes(':') ? pairParam : null;

  const hasPair = pairParam !== null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-950 to-black">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <Link
            href={hasPair ? `/play-together/${pairParam!}?g=spicy_duo` : '/games/spicy'}
            className="flex items-center gap-1 text-purple-300 hover:text-white transition-colors text-sm"
          >
            <ChevronLeft className="w-4 h-4" /> {hasPair ? 'Live room' : 'Back'}
          </Link>
          <div className="text-xs font-bold uppercase tracking-widest text-purple-400">18+ Live</div>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-black bg-gradient-to-r from-pink-400 to-rose-400 bg-clip-text text-transparent">
            💞 Spicy Duo — Live Answers
          </h1>
          <p className="text-sm text-purple-300 mt-1">
            Both of you answer the same question on your own devices — each screen shows the other&apos;s
            pick the instant it happens.
          </p>
        </div>

        {pairId ? (
          <SpicyDuo pairId={pairId} />
        ) : (
          <div className="rounded-3xl border border-purple-500/30 bg-white/5 p-8 text-center text-white">
            <div className="text-4xl mb-3">🔗</div>
            <p className="text-sm font-bold text-purple-100 mb-2">No partner link yet.</p>
            <p className="text-xs text-purple-300 mb-5">
              Use the <b>Play with friend</b> button on the Spicy hub to invite your partner — you both land
              in the live room with the same question.
            </p>
            <Link
              href="/games/spicy"
              className="inline-block px-5 py-2.5 bg-gradient-to-r from-pink-500 to-rose-500 text-white text-sm font-bold rounded-xl hover:shadow-lg transition-all"
            >
              Back to Spicy hub
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
