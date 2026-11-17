/**
 * "Yeet the Moth" — data & tuning.
 * Momo the sneaky moth creeps toward your partner's side of the wall.
 * Hold to charge, release inside the golden band to YEET Momo back.
 * 6 waves, P1/P2 alternate defending sides, and Piki the pothos 🪴
 * deflects your sweet band when Momo passes underneath.
 */

export interface WaveCfg {
  /** Momo's creep speed in % of wall width per second. */
  speedPerSec: number;
  /** Progress-space (0..100, from Momo's start edge) where Piki the pothos hangs. */
  plantAt: number | null;
  /** How far the golden band slides (in %) while Momo is under the pothos. */
  plantShift: number;
}

export const WAVES: WaveCfg[] = [
  { speedPerSec: 12, plantAt: null, plantShift: 0 },
  { speedPerSec: 13.5, plantAt: null, plantShift: 0 },
  { speedPerSec: 15, plantAt: 55, plantShift: 8 },
  { speedPerSec: 16.5, plantAt: 35, plantShift: -8 },
  { speedPerSec: 18, plantAt: 65, plantShift: 10 },
  { speedPerSec: 20, plantAt: 50, plantShift: -10 },
];

/** The golden band on the charge meter. */
export const SWEET_LO = 55;
export const SWEET_HI = 85;

/** Charge meter fill speed (% per second) — one full fill ≈ 1 second. */
export const CHARGE_SPEED = 90;
/** Piki the pothos makes the charge meter fill this much faster. */
export const CHARGE_ZONE_SPEED = 1.8;

/** % closer Momo gets when you under- or over-flick. */
export const MISS_PENALTY = 12;

/** Momo is "under" a pothos when within this range of its hang point. */
export const PLANT_ZONE = 10;

/** Big playful per-wave countdown, ms per tick. */
export const COUNTDOWN_MS = 750;

/** Momo creeps a little faster while dodging under a swaying pothos. */
export const IN_ZONE_CREEP = 1.15;

export const YEET_BURSTS = ['YEET!', 'FLY AWAY, MO!', 'PEW PEW!', 'SEE-YA, MO!'];
export const CLOSE_BURSTS = ['SO CLOSE!', 'BARELY A TICKLE!', 'THAT WAS A CARESS!'];
export const WHOOSH_BURSTS = ['WHOOSH!', 'IT DODGED!', 'WAY TOO WILD!'];
export const MADE_IT_BURSTS = ['MOMO MADE IT!', 'SHE GOT THROUGH!'];

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
