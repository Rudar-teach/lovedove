// Data for "Four in a Row" — all hardcoded, no external sources.

export const COUNTDOWN_STEPS = 3;

export const WIN_TAUNTS = [
  'FOLLOWED ME!',
  'OUTSMARTED!',
  'TOO SLOW, BABE!',
  'CUPID APPROVED!',
  'YOU PLAYED YOUR HEART!',
  "DIDN'T EVEN SEE THAT COMING!",
];

export const NEAR_MISS = [
  'SO CLOSE!',
  'NEAR MISS!',
  'ALMOST!!',
  'HEARTBEAT AWAY!',
];

export const BLOCKED_BURSTS = ['BLOCKED!', 'YIKES!', 'NO ROOM!'];

export function pickOne<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
