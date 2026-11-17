'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Flame, Play, RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { celebrateWin } from '@/lib/winCelebrate';
import {
  buildRoundEvents,
  COUNTDOWN_SEQUENCE,
  INITIAL_SEED,
  LEAD_TAUNTS,
  makeTile,
  MAX_ACTIVE_TILES,
  nextSeed,
  RACCOON_LINES,
  ROUND_SECONDS,
  TIME_UP_LINES,
  type Tile,
} from './data';

type Phase = 'idle' | 'countdown' | 'playing' | 'handoff' | 'finished';

const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

interface Floaty {
  id: number;
  text: string;
  x: number;
  y: number;
  tone: 'good' | 'bad' | 'gold';
}

let uid = 1;

export default function SnatchFriesPage() {
  const router = useRouter();

  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');
  const [phase, setPhase] = useState<Phase>('idle');
  const [round, setRound] = useState<1 | 2>(1);
  const [seed, setSeed] = useState(INITIAL_SEED);

  const [count, setCount] = useState(0);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [floaties, setFloaties] = useState<Floaty[]>([]);
  const [burst, setBurst] = useState<{ id: number; text: string } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<{ name: string; score: number }[]>([]);

  // live refs so the rAF loop never chases stale state
  const scoreRef = useRef(0);
  const elapsedRef = useRef(0);
  const eventIdxRef = useRef(0);
  const lastFrameRef = useRef(0);
  const oppBestRef = useRef(0);
  const leadTauntRef = useRef(false);
  const eventsRef = useRef(buildRoundEvents(INITIAL_SEED));
  const burstTimer = useRef(0);
  const endedRef = useRef(false);

  const startMatch = () => {
    const s = nextSeed(INITIAL_SEED + Math.floor(Math.random() * 1e6));
    setSeed(s);
    eventsRef.current = buildRoundEvents(s);
    setResults([]);
    setRound(1);
    runCountdown(1, s);
  };

  const runCountdown = (r: 1 | 2, s: number) => {
    setSeed(s);
    eventsRef.current = buildRoundEvents(s);
    setRound(r);
    scoreRef.current = 0;
    setScore(0);
    elapsedRef.current = 0;
    eventIdxRef.current = 0;
    oppBestRef.current = r === 2 ? (results.length ? results[0]!.score : 0) : 0;
    leadTauntRef.current = false;
    endedRef.current = false;
    setTiles([]);
    setFloaties([]);
    setSecondsLeft(ROUND_SECONDS);
    setCount(0);
    setPhase('countdown');
  };

  // 3-2-1-GO
  useEffect(() => {
    if (phase !== 'countdown') return;
    let i = 0;
    setCount(0);
    const iv = window.setInterval(() => {
      i += 1;
      setCount(i);
      if (i >= COUNTDOWN_SEQUENCE.length) {
        window.clearInterval(iv);
        lastFrameRef.current = performance.now();
        setPhase('playing');
      }
    }, 800);
    return () => window.clearInterval(iv);
  }, [phase]);

  // the 30s race loop — tiny rAF loop, capped dt, freezes while tab is hidden
  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;
    lastFrameRef.current = performance.now();

    const tick = () => {
      const now = performance.now();
      let dt = now - lastFrameRef.current;
      lastFrameRef.current = now;
      if (document.hidden) {
        raf = requestAnimationFrame(tick);
        return; // freeze the clock while peeping is impossible
      }
      dt = Math.min(dt, 500); // cap: no giant jumps after a stall
      elapsedRef.current += dt;
      const elapsed = elapsedRef.current;

      // spawn due tiles (events are pre-sorted by time)
      const events = eventsRef.current;
      const due: Tile[] = [];
      while (
        eventIdxRef.current < events.length &&
        events[eventIdxRef.current]!.at <= elapsed
      ) {
        due.push(makeTile(events[eventIdxRef.current]!, uid++));
        eventIdxRef.current += 1;
      }
      if (due.length) setTiles((ts) => [...ts, ...due.slice(0, MAX_ACTIVE_TILES)]);

      // expire old tiles
      setTiles((ts) => {
        const alive = ts.filter((t) => t.expiresAt > elapsed);
        return alive.length === ts.length ? ts : alive;
      });

      const s = Math.max(0, Math.ceil((ROUND_SECONDS * 1000 - elapsed) / 1000));
      setSecondsLeft((prev) => (prev === s ? prev : s));

      if (elapsed >= ROUND_SECONDS * 1000 && !endedRef.current) {
        endedRef.current = true;
        const final = scoreRef.current;
        setTiles([]);
        if (round === 1) {
          setResults([{ name: p1, score: final }]);
          toast(`P1 scored ${final}. Pass the phone — P2, press READY when you're alone with it!`, {
            icon: '🤫',
          });
          setPhase('handoff');
          return;
        }
        setResults((prev) => [...prev, { name: p2, score: final }]);
        setPhase('finished');
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // celebrate the winner
  useEffect(() => {
    if (phase !== 'finished' || results.length < 2) return;
    const a = results[0]!.score;
    const b = results[1]!.score;
    if (a === b) {
      toast('Dead heat! Split the fries, obviously. 🍟', { icon: '🤝' });
      return;
    }
    const champ = a > b ? p1 : p2;
    celebrateWin(`${champ} snatched the fries ${Math.max(a, b)} to ${Math.min(a, b)}!`);
  }, [phase, results, p1, p2]);

  const showBurst = (text: string) => {
    window.clearTimeout(burstTimer.current);
    setBurst({ id: uid++, text });
    burstTimer.current = window.setTimeout(() => setBurst(null), 900);
  };

  const addFloaty = (f: Floaty) => {
    setFloaties((prev) => [...prev.slice(-7), f]);
    window.setTimeout(() => {
      setFloaties((prev) => prev.filter((x) => x.id !== f.id));
    }, 750);
  };

  const tapTile = (tile: Tile, tapX: number, tapY: number) => {
    if (phase !== 'playing') return;
    const before = scoreRef.current;
    let gained = tile.points;
    let tone: Floaty['tone'] = 'good';
    let comic: string | null = null;

    if (tile.kind === 'steal') {
      gained = before > 0 ? -1 : 0; // the raccoon steals your last point if you have one
      tone = 'bad';
      comic = pick(RACCOON_LINES);
      if (before <= 0) comic = 'NOTHING TO STEAL!';
    } else if (tile.kind === 'decoy') {
      tone = 'bad';
    }

    const after = before + gained;
    scoreRef.current = after;
    setScore(after);

    // lead changed vs the opponent's score -> silly taunt
    if (after > oppBestRef.current && before <= oppBestRef.current && !leadTauntRef.current) {
      leadTauntRef.current = true;
      comic = comic ?? pick(LEAD_TAUNTS);
    }
    if (tile.kind === 'golden') {
      showBurst('GOLDEN FRIES!');
      addFloaty({ id: uid++, text: '+3', x: tapX, y: tapY, tone: 'gold' });
      return;
    }
    if (comic) showBurst(comic);
    if (gained !== 0) {
      addFloaty({
        id: uid++,
        text: gained > 0 ? `+${gained}` : `${gained}`,
        x: tapX,
        y: tapY,
        tone,
      });
    }
  };

  // remove the tapped tile, then score it at the tile's own position
  const handleTileTap = (tile: Tile) => {
    setTiles((ts) => ts.filter((t) => t.id !== tile.id));
    tapTile(tile, tile.x, tile.y);
  };

  const a = results.length ? results[0]!.score : 0;
  const b = results.length > 1 ? results[1]!.score : score;
  const winner = a === b ? null : a > b ? p1 : p2;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <button
        onClick={() => router.push('/games')}
        className="flex items-center gap-2 text-pink-700/80 hover:text-pink-500 mb-6"
      >
        <ArrowLeft size={20} /> Back to Games
      </button>

      {phase === 'idle' && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-xl mx-auto text-center mt-14"
        >
          <motion.div
            animate={{ rotate: [0, -8, 8, -4, 0], scale: [1, 1.06, 1] }}
            transition={{ duration: 1.1, repeat: Infinity }}
            className="text-7xl mb-4"
          >
            🍟
          </motion.div>
          <h1 className="text-5xl font-black text-pink-700 mb-3">Snatch the Fries</h1>
          <p className="text-pink-700/80 mb-6 text-lg">
            30 seconds. Tap the REAL fries 🍟 (+1), grab golden fries ✨🍟 (+3),
            dodge the fakes 🥦 (-1)… and watch out for the raccoon 🦝 — it{' '}
            <em>steals</em> a point if you tap it!
          </p>
          <p className="text-pink-700/60 mb-6 text-sm">
            P1 goes first, then P2 races the EXACT same fry drop. Highest score
            takes the golden fry crown.
          </p>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder="Player 1 name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder="Player 2 name"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
          </div>
          <button
            onClick={startMatch}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Play size={20} /> Drop the Fries
          </button>
        </motion.div>
      )}

      {(phase === 'countdown' || phase === 'playing') && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-lg mx-auto text-center"
        >
          <div className="flex justify-center gap-3 mb-4">
            <span
              className={`px-4 py-2 rounded-full font-bold text-white shadow-md transition-all ${
                round === 1 ? 'bg-pink-500' : 'bg-rose-500'
              }`}
            >
              {round === 1 ? p1 : p2} — round {round} of 2
            </span>
            <span className="bg-white border-2 border-pink-200 px-4 py-2 rounded-full text-pink-700 font-bold shadow-sm">
              🍟 {score}
            </span>
          </div>

          <div className="relative w-full max-w-[420px] mx-auto aspect-square bg-white border-2 border-pink-200 rounded-3xl shadow-lg overflow-hidden select-none">
            {/* timer strip */}
            <div className="absolute top-0 inset-x-0 flex items-center justify-between px-4 py-2 z-10">
              <motion.span
                key={secondsLeft}
                animate={{ scale: secondsLeft <= 5 ? 1.25 : 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                className={`text-2xl font-black tabular-nums ${
                  secondsLeft <= 5 ? 'text-rose-500' : 'text-pink-700'
                }`}
              >
                ⏱ {secondsLeft}
              </motion.span>
              <span className="text-sm text-pink-700/50">grab the real fries!</span>
            </div>

            {/* tiles */}
            <AnimatePresence>
              {tiles.map((t) => (
                <motion.button
                  key={t.id}
                  initial={{ scale: 0, opacity: 0, rotate: -20 }}
                  animate={{
                    scale: 1,
                    opacity: 1,
                    rotate: t.kind === 'golden' ? [0, -14, 14, 0] : 0,
                  }}
                  exit={{ scale: 0, opacity: 0, transition: { duration: 0.18 } }}
                  transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                  whileTap={{ scale: 0.6, rotate: 12 }}
                  onClick={() => handleTileTap(t)}
                  style={{ left: `${t.x}%`, top: `${t.y}%`, position: 'absolute', translate: '-50% -50%' }}
                  className="w-14 h-14 md:w-16 md:h-16 grid place-items-center rounded-2xl bg-white border-2 border-pink-200 shadow-md text-3xl md:text-4xl cursor-pointer"
                  aria-label={t.kind}
                >
                  <span>{t.emoji}</span>
                </motion.button>
              ))}
            </AnimatePresence>

            {/* floating +1 / -1 / +3 */}
            <AnimatePresence>
              {floaties.map((f) => (
                <motion.span
                  key={f.id}
                  initial={{ opacity: 0, scale: 0.4, y: 0 }}
                  animate={{ opacity: 1, scale: 1.2, y: -34 }}
                  exit={{ opacity: 0, y: -52 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 14 }}
                  style={{
                    left: `${f.x}%`,
                    top: `${f.y}%`,
                    position: 'absolute',
                    translate: '-50% -50%',
                    zIndex: 20,
                    pointerEvents: 'none',
                  }}
                  className={`font-black text-2xl ${
                    f.tone === 'gold'
                      ? 'text-amber-500'
                      : f.tone === 'good'
                        ? 'text-pink-500'
                        : 'text-rose-500'
                  }`}
                >
                  {f.text}
                </motion.span>
              ))}
            </AnimatePresence>

            {/* comic burst */}
            <AnimatePresence>
              {burst && (
                <motion.div
                  key={burst.id}
                  initial={{ scale: 0, rotate: -12, opacity: 0 }}
                  animate={{ scale: 1, rotate: 4, opacity: 1 }}
                  exit={{ scale: 1.6, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 14 }}
                  className="absolute left-1/2 top-1/3 z-30 pointer-events-none"
                  style={{ translate: '-50% -50%' }}
                >
                  <span className="bg-amber-300 text-white font-black text-3xl px-6 py-3 rounded-3xl shadow-xl border-4 border-amber-400">
                    {burst.text}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 3-2-1-GO overlay */}
            <AnimatePresence>
              {phase === 'countdown' && (
                <motion.div
                  key="countdown"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-40 grid place-items-center bg-pink-100/70 backdrop-blur-sm"
                >
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={count}
                      initial={{ scale: 0.3, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1, rotate: [0, -6, 6, 0] }}
                      exit={{ scale: 2, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 14 }}
                      className="text-8xl font-black text-pink-600"
                    >
                      {COUNTDOWN_SEQUENCE[Math.min(count, 3)]}
                    </motion.span>
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}

      {phase === 'handoff' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md mx-auto text-center mt-16"
        >
          <div className="text-6xl mb-4">📱</div>
          <h2 className="text-3xl font-black text-pink-700 mb-2">
            {p1} scored {a} 🍟
          </h2>
          <p className="text-pink-700/80 mb-6">
            Pass the phone! {p2}, press READY when you&apos;re the only one looking
            — you&apos;ll face the <strong>exact same fries</strong>.
          </p>
          <div className="bg-white border-2 border-pink-200 rounded-3xl p-6 shadow-md">
            <p className="text-pink-700/60 text-sm mb-4">
              {a === 0 ? `Yikes, ${p1} grabbed zero fries. ${p2} just has to not eat broccoli.` : `Beat ${a} to steal the crown! ${p2}, the fries are dropping.`}
            </p>
            <button
              onClick={() => runCountdown(2, seed)}
              className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
            >
              <Flame size={20} /> {p2}, Ready!
            </button>
          </div>
        </motion.div>
      )}

      {phase === 'finished' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-xl mx-auto text-center mt-14"
        >
          {winner ? (
            <>
              <motion.div
                animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.15, 1] }}
                transition={{ duration: 0.8, repeat: 2 }}
                className="text-7xl mb-3"
              >
                🏆
              </motion.div>
              <h2 className="text-4xl md:text-5xl font-black text-pink-700 mb-2">
                {winner} wins!
              </h2>
              <p className="text-pink-700/70 text-lg mb-6">
                {a > b ? `${p1}` : `${p2}`} snatched the golden fries{' '}
                <strong className="text-pink-600">
                  {Math.max(a, b)} – {Math.min(a, b)}
                </strong>
              </p>
            </>
          ) : (
            <>
              <div className="text-7xl mb-3">🤝</div>
              <h2 className="text-4xl md:text-5xl font-black text-pink-700 mb-2">
                Dead heat!
              </h2>
              <p className="text-pink-700/70 text-lg mb-6">
                {a} to {b}. The raccoon is the only one who truly wins.
              </p>
            </>
          )}

          <div className="bg-white border-2 border-pink-200 rounded-3xl p-5 shadow-md mb-6">
            <div className="flex items-center justify-center gap-6">
              <div className="text-center">
                <div className="text-4xl font-black text-pink-600">{a}</div>
                <div className="text-sm text-pink-700/60">{p1}</div>
              </div>
              <X className="text-pink-300" />
              <div className="text-center">
                <div className="text-4xl font-black text-rose-500">{b}</div>
                <div className="text-sm text-pink-700/60">{p2}</div>
              </div>
            </div>
          </div>

          <div className="flex gap-3 justify-center flex-wrap">
            <button
              onClick={startMatch}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 shadow-md"
            >
              <RotateCcw size={18} /> Rematch (new fries)
            </button>
            <button
              onClick={() => setPhase('idle')}
              className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl font-semibold flex items-center gap-2"
            >
              <Sparkles size={18} /> New Players
            </button>
            <Link
              href="/games"
              className="px-6 py-3 bg-white border-2 border-pink-200 text-pink-700 rounded-2xl font-semibold flex items-center gap-2"
            >
              <Trophy size={18} /> More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
