export const PADS = 8;
export const GOAL = 7;
export const MAX_FRIES = 3;

export interface Level {
  id: number;
  name: string;
  tagline: string;
  tickMs: number;
  safePads: number[];
}

export const LEVELS: Level[] = [
  {
    id: 1,
    name: 'Warm-Up Kitchen',
    tagline: 'A few warm pans. Nothing scary yet.',
    tickMs: 850,
    safePads: [1, 3, 5],
  },
  {
    id: 2,
    name: 'Sizzling Skillet',
    tagline: 'The pans just got spicy.',
    tickMs: 660,
    safePads: [2, 4],
  },
  {
    id: 3,
    name: 'Deep-Fry Inferno',
    tagline: 'Maximum wobble. Blink and you fry.',
    tickMs: 500,
    safePads: [1, 4],
  },
];

export const SAFE_COMICS = ['YEET!', 'GOT IT!', 'PERFECT HOP!', 'WOO!', 'NICE LANDING!'];
export const FRY_COMICS = ['SIZZLE!!', 'CRISPY!', 'OOF!', 'WHY DID WE TAP THAT?!'];
