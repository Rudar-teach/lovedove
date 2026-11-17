'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Hand, MousePointerClick, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { celebrateWin } from '@/lib/winCelebrate';
import Moth from './Moth';
import {
  WAVES,
  SWEET_LO,
  SWEET_HI,
  CHARGE_SPEED,
  CHARGE_ZONE_SPEED,
  MISS_PENALTY,
  PLANT_ZONE,
  COUNTDOWN_MS,
  IN_ZONE_CREEP,
  YEET_BURSTS,
  CLOSE_BURSTS,
  WHOOSH_BURSTS,
  MADE_IT_BURSTS,
  pick,
} from './data';

type Phase = 'idle' | 'countdown' | 'playing' | 'finished';
type MothStatus = 'alive' | 'flying';

interface WaveInfo {
  num: number;
  defender: 1 | 2;
  progress: number;
  start: number;
  far: number;
  inZone: boolean;
  status: MothStatus;
  plantAt: number | null;
  plantShift: number;
}

interface Burst {
  key: number;
  x: string;
  y: string;
  text: string;
  color: string;
}

function waveDetail(num: number): WaveInfo {
  const w = WAVES[num - 1];
  // Odd waves: P1 is on duty (flicks); even: P2. Momo crawls out from the
  // duty player's side of the wall toward their partner's side.
  const flicker: 1 | 2 = num % 2 === 1 ? 1 : 2;
  return {
    num,
    defender: flicker,
    progress: 0, // progress space: 0 = duty player's side, 100 = partner's side
    start: 0,
    far: 99.5,
    inZone: false,
    status: 'alive',
    plantAt: w.plantAt,
    plantShift: w.plantShift,
  };
}

/** Progress space (0..100) -> screen % on the wall. P1's side is the left. */
function mothX(prog: number, defender: 1 | 2): string {
  const x = defender === 1 ? 10 + 0.8 * prog : 90 - 0.8 * prog;
  return `${x}%`;
}

export default function YeetMothPage() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [waveNum, setWaveNum] = useState(1);
  const [count, setCount] = useState(3);
  const [moth, setMoth] = useState<WaveInfo>(waveDetail(1));
  const [chargeLevel, setChargeLevel] = useState(0);
  const [charging, setCharging] = useState(false);
  const [mothStatus, setMothStatus] = useState<MothStatus>('alive');
  const [burst, setBurst] = useState<Burst | null>(null);
  const [score, setScore] = useState({ p1: 0, p2: 0 });
  const [p1, setP1] = useState('Player 1');
  const [p2, setP2] = useState('Player 2');

  const moths = useRef(moth);
  const phaseRef = useRef(phase);
  const chargingRef = useRef(false);
  const chargeFill = useRef(0);
  const rafRef = useRef(0);
  const chargeIv = useRef<ReturnType<typeof setInterval> | null>(null);
  const cdIv = useRef<ReturnType<typeof setInterval> | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const waveRef = useRef(1);
  const scoreRef = useRef({ p1: 0, p2: 0 });
  const nameRef = useRef({ p1, p2 });
  useEffect(() => {
    nameRef.current = { p1, p2 };
  });

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      if (chargeIv.current) clearInterval(chargeIv.current);
      if (cdIv.current) clearInterval(cdIv.current);
      timers.current.forEach(clearTimeout);
    },
    []
  );

  // Pause everything when the tab hides — tiny, capped, tidy.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafRef.current);
        if (chargeIv.current) {
          clearInterval(chargeIv.current);
          chargeIv.current = null;
        }
        if (cdIv.current) {
          clearInterval(cdIv.current);
          cdIv.current = null;
        }
        chargingRef.current = false;
        setCharging(false);
        setChargeLevel(0);
        chargeFill.current = 0;
      } else if (phaseRef.current === 'playing') {
        loop();
      } else if (phaseRef.current === 'countdown' && !cdIv.current) {
        cdIv.current = setInterval(tickCountdown, COUNTDOWN_MS);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const inZoneOf = (prog: number, w: WaveInfo) =>
    w.plantAt !== null && Math.abs(prog - w.plantAt) <= PLANT_ZONE;

  const sweetBand = (w: WaveInfo) => ({
    lo: SWEET_LO + (w.inZone ? w.plantShift : 0),
    hi: SWEET_HI + (w.inZone ? w.plantShift : 0),
  });

  function showBurst(x: string, y: string, text: string, color: string) {
    setBurst({ key: Date.now(), x, y, text, color });
  }

  function tickCountdown() {
    setCount((c) => {
      const n = c - 1;
      if (n <= 0) {
        if (cdIv.current) clearInterval(cdIv.current);
        cdIv.current = null;
        setPhase('playing');
        loop();
      }
      return n;
    });
  }

  function startCountdown(nextWave: number) {
    setWaveNum(nextWave);
    const wd = waveDetail(nextWave);
    waveRef.current = nextWave;
    setMoth(wd);
    moths.current = wd;
    setMothStatus('alive');
    setChargeLevel(0);
    chargeFill.current = 0;
    setPhase('countdown');
    setCount(3);
    cdIv.current = setInterval(tickCountdown, COUNTDOWN_MS);
  }

  function loop() {
    cancelAnimationFrame(rafRef.current);
    const step = () => {
      const m = moths.current;
      const w = WAVES[m.num - 1];
      m.inZone = inZoneOf(m.progress, m);
      m.progress += (w.speedPerSec * (m.inZone ? IN_ZONE_CREEP : 1)) * 0.016;
      m.progress = Math.min(m.progress, 100);
      setMoth({ ...m });
      if (m.progress >= m.far - 0.5) {
        mothArrived();
        return;
      }
      if (moths.current.status === 'flying') return; // Momo already yeeted; wait for next wave
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }

  function bumpScore(who: 1 | 2) {
    if (who === 1) scoreRef.current = { p1: scoreRef.current.p1 + 1, p2: scoreRef.current.p2 };
    else scoreRef.current = { p1: scoreRef.current.p1, p2: scoreRef.current.p2 + 1 };
    setScore({ ...scoreRef.current });
  }

  function nextWave() {
    const next = waveRef.current + 1;
    if (next > WAVES.length) {
      const s = scoreRef.current;
      const n = nameRef.current;
      const winner =
        s.p1 === s.p2
          ? 'It’s a perfect tie!'
          : s.p1 > s.p2
            ? `${n.p1} wins!`
            : `${n.p2} wins!`;
      setPhase('finished');
      celebrateWin(winner);
      return;
    }
    waveRef.current = next;
    startCountdown(next);
    const duty = next % 2 === 1 ? nameRef.current.p1 : nameRef.current.p2;
    const other = next % 2 === 1 ? nameRef.current.p2 : nameRef.current.p1;
    toast(`Wave ${next} — ${duty} flicks, ${other} hold your side!`, { icon: '🦋' });
  }

  function mothArrived() {
    const m = moths.current;
    if (m.status !== 'alive') return;
    m.status = 'flying';
    setMothStatus('flying');
    showBurst(mothX(m.progress, m.defender), '46%', pick(MADE_IT_BURSTS), 'text-rose-500');
    const partner: 1 | 2 = m.defender === 1 ? 2 : 1;
    bumpScore(partner);
    timers.current.push(setTimeout(nextWave, 1600));
  }

  function beginCharge() {
    if (phase !== 'playing' || chargingRef.current) return;
    if (moths.current.status !== 'alive') return; // Momo already handled this wave
    chargingRef.current = true;
    setCharging(true);
    chargeFill.current = 0;
    setChargeLevel(0);
    chargeIv.current = setInterval(() => {
      if (!chargingRef.current) return;
      const m = moths.current;
      if (phaseRef.current !== 'playing' || m.status !== 'alive') return;
      const spd = CHARGE_SPEED * (m.inZone ? CHARGE_ZONE_SPEED : 1);
      chargeFill.current = Math.min(100, chargeFill.current + spd * 0.016);
      setChargeLevel(chargeFill.current);
    }, 16);
  }

  function releaseFlick() {
    if (!chargingRef.current) return;
    chargingRef.current = false;
    setCharging(false);
    if (chargeIv.current) {
      clearInterval(chargeIv.current);
      chargeIv.current = null;
    }
    if (phaseRef.current !== 'playing') return;
    const m = moths.current;
    if (m.status !== 'alive') return;
    const lvl = chargeFill.current;
    const { lo, hi } = sweetBand(m);
    const landed = Math.min(m.progress + MISS_PENALTY, 100);
    if (lvl >= lo && lvl <= hi) {
      const flyX = mothX(m.progress, m.defender);
      m.status = 'flying';
      setMothStatus('flying');
      m.progress = m.start; // YEETed all the way back to the flicker's side
      setMoth({ ...m });
      showBurst(flyX, '40%', pick(YEET_BURSTS), 'text-pink-600');
      bumpScore(m.defender); // flicker clears the wave
      chargeFill.current = 0;
      setChargeLevel(0);
      timers.current.push(setTimeout(nextWave, 1400));
    } else {
      m.progress = landed;
      m.status = 'alive';
      setMoth({ ...m });
      showBurst(
        mothX(m.progress, m.defender),
        '30%',
        lvl < lo ? pick(CLOSE_BURSTS) : pick(WHOOSH_BURSTS),
        'text-amber-500'
      );
      toast('Momo dodged! She shuffled closer…', { icon: '🦋' });
    }
  }

  function startGame() {
    scoreRef.current = { p1: 0, p2: 0 };
    setScore({ p1: 0, p2: 0 });
    startCountdown(1);
    toast(`Wave 1 — ${p1} flicks, ${p2} hold your side!`, { icon: '🦋' });
  }

  function rematch() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    scoreRef.current = { p1: 0, p2: 0 };
    setScore({ p1: 0, p2: 0 });
    setMothStatus('alive');
    startCountdown(1);
  }

  const partnerName = moth.defender === 1 ? p2 : p1;
  const dutyName = moth.defender === 1 ? p1 : p2;
  const band = sweetBand(moth);
  const mX = mothX(moth.progress, moth.defender);
  const mY = moth.status === 'flying' ? 28 : 58; // wall-hugging crawl, arcs up when yeeted
  const mRot =
    moth.status === 'flying' ? (moth.defender === 1 ? -70 : 70) : moth.inZone ? 14 : -6;

  return (
    <div className="min-h-screen p-4 md:p-8">
      <style>{`
        @keyframes vineSway {
          0%, 100% { transform: rotate(-4deg); }
          50% { transform: rotate(4deg); }
        }
      `}</style>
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
          className="max-w-2xl mx-auto text-center mt-12"
        >
          <div className="relative inline-block mb-6">
            <motion.div
              animate={{ rotate: [0, -14, 0, 14, 0], y: [0, -8, 0, -8, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="text-7xl"
            >
              🦋
            </motion.div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-2xl">🪴</div>
          </div>
          <h1 className="text-5xl font-bold text-pink-700 mb-3">Yeet the Moth</h1>
          <p className="text-pink-700/80 mb-6 text-lg">
            Momo the sneaky moth creeps across your wall. Hold to charge, flick at the golden
            band, and YEET her back before she reaches your partner! 🫶
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 max-w-lg mx-auto text-left">
            <div className="bg-white border border-pink-200 rounded-2xl p-4 shadow-sm">
              <MousePointerClick className="text-pink-500 mb-2" size={22} />
              <p className="text-sm font-semibold text-pink-700">Tap & hold to charge</p>
              <p className="text-xs text-pink-600/70">The meter fills while Momo creeps closer.</p>
            </div>
            <div className="bg-white border border-pink-200 rounded-2xl p-4 shadow-sm">
              <Hand className="text-pink-500 mb-2" size={22} />
              <p className="text-sm font-semibold text-pink-700">Release in the golden band</p>
              <p className="text-xs text-pink-600/70">Sweet flick = Momo flies away. Miss = she shuffles closer!</p>
            </div>
            <div className="bg-white border border-pink-200 rounded-2xl p-4 shadow-sm">
              <Sparkles className="text-pink-500 mb-2" size={22} />
              <p className="text-sm font-semibold text-pink-700">Watch the pothos</p>
              <p className="text-xs text-pink-600/70">Under Piki the plant, the golden band slides and Momo creeps faster!</p>
            </div>
          </div>
          <div className="max-w-xs mx-auto mb-6 space-y-2">
            <input
              value={p1}
              onChange={(e) => setP1(e.target.value)}
              placeholder="Player 1 name (waves 1, 3, 5)"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
            <input
              value={p2}
              onChange={(e) => setP2(e.target.value)}
              placeholder="Player 2 name (waves 2, 4, 6)"
              className="w-full bg-pink-100 text-pink-700 placeholder-pink-300 rounded-2xl px-4 py-3 outline-none text-center"
            />
          </div>
          <button
            onClick={startGame}
            className="px-8 py-4 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl font-semibold flex items-center gap-2 mx-auto shadow-lg"
          >
            <Sparkles size={20} /> Yeet It!
          </button>
        </motion.div>
      )}

      {(phase === 'countdown' || phase === 'playing') && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-2xl mx-auto"
        >
          <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
            <span className="bg-pink-100 border border-pink-200 text-pink-700 px-4 py-2 rounded-full text-sm font-semibold">
              Wave {waveNum} / {WAVES.length}
            </span>
            <span
              className={`px-4 py-2 rounded-full font-semibold text-white shadow-md text-sm ${
                moth.defender === 1 ? 'bg-pink-500' : 'bg-rose-500'
              }`}
            >
              {dutyName} flicks · {partnerName} hold your side 🛡️
            </span>
            <div className="flex gap-2">
              <span className="bg-pink-500 px-3 py-2 rounded-full text-white text-sm font-bold shadow-sm">
                {p1}: {score.p1}
              </span>
              <span className="bg-rose-500 px-3 py-2 rounded-full text-white text-sm font-bold shadow-sm">
                {p2}: {score.p2}
              </span>
            </div>
          </div>

          <div className="relative h-72 md:h-80 bg-white border-2 border-pink-200 rounded-3xl overflow-hidden shadow-md">
            <div className="absolute inset-x-4 top-[30%] border-t-2 border-dashed border-pink-100" />
            <div className="absolute inset-x-4 bottom-[30%] border-t-2 border-dashed border-pink-100" />
            <motion.div
              className="absolute left-4 top-4 text-2xl"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1.4, repeat: Infinity }}
            >
              💗
            </motion.div>
            <motion.div
              className="absolute right-4 bottom-4 text-2xl"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: 0.7 }}
            >
              💗
            </motion.div>

            {moth.plantAt !== null && (
              <div
                className="absolute top-0"
                style={{ left: mothX(moth.plantAt, moth.defender), transform: 'translateX(-50%)' }}
              >
                <div className="mx-auto w-3 h-3 rounded-b-lg bg-pink-300 border border-pink-400" />
                <div
                  className="mx-auto w-16 h-14 rounded-b-2xl bg-emerald-100 border-2 border-emerald-300 relative overflow-hidden"
                >
                  <div className="absolute inset-x-1 top-1 h-3 rounded-full bg-emerald-200" />
                  <div className="absolute left-1/2 top-2 -translate-x-1/2 text-sm">🪴</div>
                </div>
                <div
                  style={{ animation: 'vineSway 2.6s ease-in-out infinite', transformOrigin: 'top center' }}
                  className="mx-auto w-10 h-16 flex flex-col items-center gap-1"
                >
                  <span className="text-lg">🌿</span>
                  <span className="text-base">🌿</span>
                  <span className="text-sm">🌿</span>
                </div>
              </div>
            )}

            <AnimatePresence>
              <Moth
                key={waveNum}
                left={mX}
                top={`${mY}%`}
                rotate={mRot}
                charging={charging}
                flying={mothStatus === 'flying'}
              />
            </AnimatePresence>

            <AnimatePresence>
              {burst && (
                <motion.div
                  key={burst.key}
                  className="absolute font-extrabold text-3xl md:text-4xl whitespace-nowrap"
                  initial={{ opacity: 0, scale: 0.3, x: '-50%' }}
                  animate={{ opacity: 1, scale: 1.15, rotate: [0, -6, 8, 0], x: '-50%' }}
                  exit={{ opacity: 0, scale: 1.6, y: -40, x: '-50%' }}
                  transition={{ duration: 0.5 }}
                  style={{ left: burst.x, top: burst.y }}
                >
                  <span className={burst.color}>{burst.text}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {phase === 'countdown' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 backdrop-blur-[2px]">
                <p className="text-pink-500 font-semibold mb-2">
                  {dutyName}, defend your wall & yeet!
                </p>
                <AnimatePresence>
                  <motion.span
                    key={count}
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: 1.4, opacity: 1 }}
                    exit={{ scale: 2.2, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className="text-8xl font-black text-pink-600"
                  >
                    {count}
                  </motion.span>
                </AnimatePresence>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-center gap-4">
            <p className="text-sm text-pink-600/70">
              Release while the meter is in the golden band! 🥇
            </p>
            <div className="relative h-40 w-12 bg-white border-2 border-pink-200 rounded-full overflow-hidden shadow-sm">
              <div
                className="absolute inset-x-0 rounded-full bg-amber-200 border-y-2 border-amber-300"
                style={{
                  bottom: `${band.lo}%`,
                  height: `${Math.max(band.hi - band.lo, 4)}%`,
                  transition: 'bottom 0.3s, height 0.3s',
                }}
              />
              <motion.div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-pink-500 to-rose-400"
                animate={{ height: `${chargeLevel}%` }}
                transition={{ duration: 0.08 }}
              />
            </div>
            <motion.button
              onPointerDown={beginCharge}
              onPointerUp={releaseFlick}
              onPointerCancel={releaseFlick}
              onPointerLeave={releaseFlick}
              whileTap={{ scale: 0.92 }}
              animate={charging ? { scale: 1.06 } : { scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
              className={`px-6 py-5 rounded-3xl font-bold text-white shadow-lg select-none touch-none min-w-[130px] ${
                mothStatus === 'alive' ? 'bg-gradient-to-r from-pink-500 to-rose-500' : 'bg-pink-300'
              }`}
            >
              {charging ? 'CHARGING…' : mothStatus === 'alive' ? 'HOLD TO YEET' : 'MOMO GONE!'}
            </motion.button>
          </div>
          {moth.inZone && phase === 'playing' && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center text-amber-600 text-sm font-semibold mt-2"
            >
              Piki the pothos is swaying! The golden band slides {moth.plantShift > 0 ? 'up' : 'down'} —
              and Momo creeps faster! 🪴
            </motion.p>
          )}
        </motion.div>
      )}

      {phase === 'finished' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-2xl mx-auto text-center mt-12"
        >
          <Trophy className="w-20 h-20 text-amber-400 mx-auto mb-6" fill="currentColor" />
          <h2 className="text-4xl font-bold text-pink-700 mb-2">
            {score.p1 === score.p2
              ? 'Perfectly matched! 🤝'
              : score.p1 > score.p2
                ? `${p1} wins!`
                : `${p2} wins!`}
          </h2>
          <p className="text-pink-700/80 mb-6">Momo has officially given up on this wall. 🦋</p>
          <div className="bg-pink-100 rounded-3xl p-8 mb-8 border border-pink-200">
            <div className="text-5xl font-bold text-pink-600 mb-2">
              {p1} {score.p1} – {score.p2} {p2}
            </div>
            <p className="text-pink-700/80 italic">
              “Some walls are made for moths. Yours are made for love.”
            </p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <button
              onClick={rematch}
              className="px-6 py-3 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl flex items-center gap-2 font-semibold shadow-md"
            >
              <RotateCcw size={18} /> Rematch
            </button>
            <Link
              href="/games"
              className="px-6 py-3 bg-pink-100 border border-pink-200 text-pink-700 rounded-2xl flex items-center gap-2 font-semibold"
            >
              <Sparkles size={18} /> More Games
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}
