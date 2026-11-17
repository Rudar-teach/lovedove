/**
 * Duckling Dash — handcrafted level layouts.
 * The stream is 100 units long; the duckling auto-swims forward while
 * obstacles scroll past. 3 lanes (0 = top, 1 = middle, 2 = bottom).
 */

export type ObstacleKind = 'leaf' | 'cap' | 'fish';

export interface Obstacle {
  lane: 0 | 1 | 2;
  dist: number; // 0-100 along the stream
  kind: ObstacleKind;
}

export interface Level {
  id: number;
  name: string;
  speed: number; // units per second
  obstacles: Obstacle[];
}

export const OBSTACLE_EMOJI: Record<ObstacleKind, string> = {
  leaf: '🍃',
  cap: '🪙',
  fish: '🐟',
};

export const LEVELS: Level[] = [
  {
    id: 1,
    name: 'Sunny Paddles',
    speed: 13,
    obstacles: [
      { lane: 1, dist: 20, kind: 'leaf' },
      { lane: 0, dist: 40, kind: 'leaf' },
      { lane: 2, dist: 60, kind: 'leaf' },
      { lane: 1, dist: 80, kind: 'leaf' },
    ],
  },
  {
    id: 2,
    name: 'Bubble Bay',
    speed: 15,
    obstacles: [
      { lane: 0, dist: 16, kind: 'cap' },
      { lane: 2, dist: 30, kind: 'leaf' },
      { lane: 1, dist: 44, kind: 'cap' },
      { lane: 0, dist: 58, kind: 'fish' },
      { lane: 2, dist: 72, kind: 'cap' },
      { lane: 1, dist: 86, kind: 'leaf' },
    ],
  },
  {
    id: 3,
    name: 'Wiggly Weir',
    speed: 17,
    obstacles: [
      { lane: 1, dist: 14, kind: 'fish' },
      { lane: 0, dist: 26, kind: 'cap' },
      { lane: 2, dist: 38, kind: 'leaf' },
      { lane: 1, dist: 50, kind: 'cap' },
      { lane: 2, dist: 62, kind: 'fish' },
      { lane: 0, dist: 74, kind: 'leaf' },
      { lane: 1, dist: 86, kind: 'cap' },
    ],
  },
  {
    id: 4,
    name: 'Nest Sprint',
    speed: 19,
    obstacles: [
      { lane: 0, dist: 12, kind: 'cap' },
      { lane: 2, dist: 24, kind: 'cap' },
      { lane: 1, dist: 36, kind: 'fish' },
      { lane: 0, dist: 48, kind: 'leaf' },
      { lane: 1, dist: 60, kind: 'cap' },
      { lane: 2, dist: 72, kind: 'fish' },
      { lane: 1, dist: 84, kind: 'leaf' },
    ],
  },
];

/** Clean-lane comic bursts (near misses on a combo). */
export const PASS_WORDS = ['YEET!', 'SO CLOSE!', 'WHEEE!', 'SPLASH!', 'ZOOM!'];

/** Bloop comic bursts on hits. */
export const HIT_WORDS = ['BLOOP!', 'OOPS!', 'SPLOOSH!'];

export const pickWord = (words: string[]) =>
  words[Math.floor(Math.random() * words.length)];
