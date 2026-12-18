/**
 * Chips Golf — all hardcoded course data + juice constants.
 * No external data: everything the sim needs lives here.
 */

export const COURSE_W = 320;
export const COURSE_H = 400;
export const WALL = 12; // wall thickness in course units
export const CHIP_R = 10;
export const HOLE_R = 13;

export const FRICTION = 0.985; // per-frame velocity decay
export const WALL_REST = 0.85; // wall bounce energy kept
export const PICKLE_REST = 0.9; // pickle bounce energy kept
export const STOP_SPEED = 0.06; // below this the chip settles
export const MAX_FRAMES = 900; // hard cap: ~15s per shot, then it settles
export const MIN_SPEED = 1.6;
export const MAX_SPEED = 8.6;

export interface Deco {
  x: number;
  y: number;
  emoji: string;
  size: number;
  rot: number;
}

export interface Course {
  id: number;
  name: string;
  emoji: string;
  tint: string; // light pastel course fill (light theme only)
  tee: { x: number; y: number };
  hole: { x: number; y: number };
  pickles: { x: number; y: number; r: number }[]; // bounce
  pits: { x: number; y: number; r: number }[]; // +1 stroke
  decos: Deco[];
}

export const COURSES: Course[] = [
  {
    id: 0,
    name: 'Cupcake Straight',
    emoji: '🧁',
    tint: '#fdf2f8',
    tee: { x: 50, y: 348 },
    hole: { x: 270, y: 54 },
    pickles: [
      { x: 160, y: 200, r: 26 },
      { x: 62, y: 128, r: 18 },
    ],
    pits: [{ x: 264, y: 268, r: 26 }],
    decos: [
      { x: 268, y: 348, emoji: '🧁', size: 20, rot: -8 },
      { x: 48, y: 46, emoji: '💕', size: 16, rot: 6 },
    ],
  },
  {
    id: 1,
    name: 'Duck Detour',
    emoji: '🦆',
    tint: '#fefce8',
    tee: { x: 54, y: 346 },
    hole: { x: 266, y: 54 },
    pickles: [
      { x: 150, y: 240, r: 24 },
      { x: 210, y: 140, r: 22 },
    ],
    pits: [{ x: 110, y: 300, r: 24 }],
    decos: [
      { x: 272, y: 344, emoji: '🦆', size: 22, rot: 10 },
      { x: 42, y: 56, emoji: '💛', size: 16, rot: -6 },
    ],
  },
  {
    id: 2,
    name: 'Heart Bend',
    emoji: '💗',
    tint: '#ecfdf5',
    tee: { x: 54, y: 346 },
    hole: { x: 160, y: 54 },
    pickles: [
      { x: 120, y: 250, r: 28 },
      { x: 250, y: 300, r: 22 },
    ],
    pits: [
      { x: 70, y: 150, r: 22 },
      { x: 262, y: 140, r: 24 },
    ],
    decos: [
      { x: 160, y: 352, emoji: '💗', size: 18, rot: 0 },
      { x: 36, y: 60, emoji: '🍩', size: 18, rot: 12 },
    ],
  },
];

export const LAUNCH_WORDS = ['YEET!', 'ZOOM!', 'CHIP BLAST!', 'WHOOOOSH!'];
export const BOUNCE_WORDS = ['BOING!', 'SQUISHY BOUNCE!', 'PLUCKY!'];
export const PIT_WORDS = ['CHEESY! +1', 'OH NO, CHEESE! +1'];
export const CLOSE_WORDS = ['SO CLOSE!', 'ALMOST!', 'HOLY CHIPS!'];
export const HOLED_WORDS = ['POTTED!', 'GREAT SHOT!', 'SPLAT-IN!'];

export const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
