// Hoop Battle data — all hardcoded, no external fetches.
// Field units are % of the court (500x400 logical). y: 0 = top, 100 = floor.

export const TURN_SECONDS = 45;

// Meter: full oscillation period in seconds.
export const MET_PERIOD = 1.1;

// Projectile tuning (% units).
export const GRAVITY = 225; // % per s^2
export const BALL_START_X = 14;
export const BALL_START_Y = 82.5;
export const VX_BASE = 28; // % per s at meter 0
export const VX_PER = 44; // % per s added at meter 1
export const VY_BASE = 85; // % per s (upward) at meter 0
export const VY_PER = 115; // % per s added at meter 1
export const RIM_Y = 37.5;
export const LANDING_Y = 90; // ball rests / resets here
export const WHIFF_X = 104; // flew off the court
export const MAX_ROT = 360; // ball spin cap so it never spins wildly

// Sweet-zone hint shown on the meter (the zone where buckets actually drop).
export const SWEET_MIN = 0.58;
export const SWEET_MAX = 0.8;

// Hoop sway (Hz) — speeds up as the turn's score climbs.
export const HOOP_CX = 72; // center x (%)
export const HOOP_AMP = 8; // sway amplitude (%)
export const HOOP_BASE_FREQ = 0.12;
export const HOOP_FREQ_PER_SCORE = 0.02;
export const HOOP_MAX_FREQ = 0.4;

// Scoring distances from the rim center (%) at the moment of crossing.
export const SWISH_DIST = 2.8;
export const MAKE_DIST = 5.2;
export const CLOSE_DIST = 8.8;
export const SWISH_POINTS = 3;
export const MAKE_POINTS = 2;
export const MAX_COMBO_MULT = 3;

export const LAUNCH_WORDS = ['YEET!', 'BOOM!', 'SEND IT!', 'WHOA!'];
export const SWISH_WORDS = ['SWISH!', 'CLEAN!', 'BUCKETS!', 'MAGIC!'];
export const MAKE_WORDS = ['BUCKET!', 'COUNT IT!', 'IN IT GOES!'];
export const CLOSE_WORDS = ['SO CLOSE!', 'OFF THE RIM!', 'WHY NOT!'];
export const MISS_WORDS = ['OOF!', 'NOT EVEN!', 'AIR BALL!', 'TOO SOFT!'];

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
