// "Snatch the Fries" game data. Kept in one small sibling file so the page
// stays presentational and other agents never touch this folder.

export const ROUND_SECONDS = 30;

/** How many tiles may be on the board at once. */
export const MAX_ACTIVE_TILES = 6;

export type TileKind = 'fries' | 'decoy' | 'golden' | 'steal';

export interface SpawnEvent {
  /** Milliseconds into the round when this tile pops in. */
  at: number;
  kind: TileKind;
  /** Horizontal position, % of board width. */
  x: number;
  /** Vertical position, % of board height. */
  y: number;
  /** Which decoy emoji to use (only meaningful for kind === 'decoy'). */
  decoy: number;
  /** How long this tile stays tappable before it flies away. */
  ttl: number;
}

export interface Tile {
  id: number;
  kind: TileKind;
  x: number;
  y: number;
  /** Point value when tapped. */
  points: number;
  emoji: string;
  /** When the tile flies away on its own. */
  expiresAt: number;
}

export const FRIES_EMOJI = '🍟';
export const GOLDEN_EMOJI = '✨🍟';
export const STEAL_EMOJI = '🦝';
export const DECOY_EMOJIS = ['🥦', '🍦', '🌽', '🧊'] as const;

/** Big-overlay sequence: 3, 2, 1, GO. */
export const COUNTDOWN_SEQUENCE: readonly string[] = ['3', '2', '1', 'GO!'];

export const TILE_POINTS: Record<TileKind, number> = {
  fries: 1,
  decoy: -1,
  golden: 3,
  steal: 0,
};

/** Seed that starts the first match; each rematch derives the next one. */
export const INITIAL_SEED = 0x5f3c0ffee;

/** Simple deterministic next seed so P1 and P2 always face the SAME round. */
export function nextSeed(seed: number): number {
  let x = seed;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return (x >>> 0) % 1_000_000_007;
}

/**
 * Builds a deterministic spawn schedule for a 30s round from a seed.
 * Same seed -> same events -> P2 plays the identical board P1 saw.
 * Pacing: roughly one new tile every 350-450ms, capped at MAX_ACTIVE_TILES
 * on screen (older tiles expire via ttl).
 */
export function buildRoundEvents(seed: number): SpawnEvent[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const events: SpawnEvent[] = [];
  let t = 800;
  while (t < ROUND_SECONDS * 1000 - 400) {
    const r = rand();
    let kind: TileKind;
    if (r < 0.55) kind = 'fries';
    else if (r < 0.75) kind = 'decoy';
    else if (r < 0.92) kind = 'steal';
    else kind = 'golden';

    const x = 6 + rand() * 84;
    const y = 8 + rand() * 76;

    events.push({
      at: t,
      kind,
      x,
      y,
      decoy: Math.floor(rand() * DECOY_EMOJIS.length),
      ttl: kind === 'golden' ? 1800 : kind === 'fries' ? 1400 : 1600,
    });

    // Faster pace in the final third of the round (juice it up).
    const late = t > ROUND_SECONDS * 1000 * 0.66;
    t += (late ? 300 : 400) + rand() * 150;
  }
  return events;
}

export function makeTile(e: SpawnEvent, id: number): Tile {
  const emoji =
    e.kind === 'fries'
      ? FRIES_EMOJI
      : e.kind === 'decoy'
        ? DECOY_EMOJIS[e.decoy]
        : e.kind === 'golden'
          ? GOLDEN_EMOJI
          : STEAL_EMOJI;
  return {
    id,
    kind: e.kind,
    x: e.x,
    y: e.y,
    points: TILE_POINTS[e.kind],
    emoji,
    expiresAt: e.at + e.ttl,
  };
}

/** Funny leader-flip taunts. */
export const LEAD_TAUNTS = [
  'YEET!',
  'SO CLOSE!',
  'HEH HEH!',
  'FRY RAGE!',
  'GOT SNACKED!',
  'NICE GRAB!',
  'BIG MOUTH!',
  'CRUNCHY!',
];

/** One-liners when P2 finishes and overtakes P1. */
export const STEAL_TAUNTS = [
  'THE RACCOON DID ITS THING!',
  'STOLE A FRY!',
  'FUR-IOUS FRENCH FRIES!',
];

/** Taunt shown when someone taps the raccoon steal tile. */
export const RACCOON_LINES = [
  '🦝 SNATCHED ONE!',
  'THE RACCOON BIT YOU!',
  'FUR FURY!',
];

export const TIME_UP_LINES = [
  'TIME\'S UP!',
  'FRY-O-FREEZE!',
  'NO MORE FRIES!',
];
