/**
 * "Spot the Difference" scene data — 100% hardcoded, no external word lists or APIs.
 *
 * Each scene is a cozy 7x8 emoji grid (56 tiles). A deterministic seeded generator
 * (mulberry32) picks 7 cells and applies 7 seeded differences to the "B" panel:
 *   - removed   : the tile disappears in B
 *   - swapped   : the tile is replaced with a sibling emoji from the scene's swap pool
 *   - recolored : the tile is tinted via a CSS filter (hue-rotate / grayscale / sepia)
 *
 * The same 7 differences always appear for the same scene — P1 and P2 race on the
 * identical scene pair, so the duel is fair.
 */

export type DiffType = 'removed' | 'swapped' | 'recolored';

export interface Diff {
  /** Index (0-55) of the tile in the flattened 7x8 grid. */
  cell: number;
  type: DiffType;
  /** What tile `cell` shows on the B panel. */
  bValue: string;
  /** CSS filter applied to the B-panel tile (recolored diffs only). */
  bFilter?: string;
}

export interface SceneData {
  id: string;
  title: string;
  icon: string;
  tagline: string;
  /** The original (A panel) grid, 56 entries. */
  grid: string[];
  /** The spy (B panel) grid with all 7 differences applied. */
  bGrid: string[];
  /** The 7 differences, sorted by cell index. */
  diffs: Diff[];
  /** For each of the 56 tiles: its index into `diffs`, or -1 when it's a normal tile. */
  diffAt: number[];
}

interface RawScene {
  id: string;
  title: string;
  icon: string;
  tagline: string;
  seed: number;
  swaps: string[];
  rows: string[][]; // 8 rows x 7 tiles
}

export const COLS = 7;
export const ROWS = 8;
export const DIFF_COUNT = 7;

/* Deterministic PRNG — same seed, same differences, every time. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIFF_TYPES: DiffType[] = [
  'removed', 'swapped', 'recolored', 'swapped', 'removed', 'recolored', 'swapped',
];

const RECOLOR_FILTERS = ['hue-rotate(90deg) saturate(1.4)', 'grayscale(1)', 'sepia(0.9)'];

function build(raw: RawScene): SceneData {
  const grid = raw.rows.slice(0, ROWS).flatMap((r) => r.slice(0, COLS));
  if (grid.length !== COLS * ROWS) throw new Error(`scene ${raw.id}: expected ${COLS * ROWS} tiles`);

  const rng = mulberry32(raw.seed);
  const order = grid.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const cells = order.slice(0, DIFF_COUNT).sort((a, b) => a - b);

  let swapK = 0;
  let recolorK = 0;
  const diffs: Diff[] = cells.map((cell, k) => {
    const type = DIFF_TYPES[k];
    const original = grid[cell];
    if (type === 'removed') return { cell, type, bValue: '' };
    if (type === 'recolored') {
      return { cell, type, bValue: original, bFilter: RECOLOR_FILTERS[recolorK++ % RECOLOR_FILTERS.length] };
    }
    // swapped: pick from the scene's swap pool, skipping a value equal to the original
    let i = swapK++;
    while (raw.swaps[i % raw.swaps.length] === original) i++;
    return { cell, type, bValue: raw.swaps[i % raw.swaps.length] };
  });

  const diffAt = Array<number>(COLS * ROWS).fill(-1);
  diffs.forEach((d, i) => {
    diffAt[d.cell] = i;
  });
  const bGrid = grid.map((e, i) => (diffAt[i] >= 0 ? diffs[diffAt[i]].bValue : e));

  return {
    id: raw.id,
    title: raw.title,
    icon: raw.icon,
    tagline: raw.tagline,
    grid,
    bGrid,
    diffs,
    diffAt,
  };
}

const RAW_SCENES: RawScene[] = [
  {
    id: 'dove-daybreak',
    title: 'Dove Daybreak',
    icon: '🕊️',
    tagline: 'A dawn garden full of doves and blossoms',
    seed: 101,
    swaps: ['🍒', '🌻', '💞'],
    rows: [
      ['☀️', '🕊️', '🌸', '💗', '🌷', '🐣', '☀️'],
      ['🌸', '☁️', '🕊️', '🍓', '☀️', '🐣', '💗'],
      ['🕊️', '🌷', '☕', '🫐', '🌸', '☁️', '🌷'],
      ['💗', '🍪', '☀️', '🕊️', '🌷', '🍓', '☕'],
      ['🐣', '🌸', '💗', '☁️', '🕊️', '🌷', '🍪'],
      ['☁️', '🕊️', '🌷', '☀️', '🫐', '🌸', '💗'],
      ['🌷', '☀️', '🍪', '🕊️', '🍓', '💗', '🐣'],
      ['☀️', '🌸', '💗', '🕊️', '🌷', '☀️', '☕'],
    ],
  },
  {
    id: 'cupcake-corner',
    title: 'Cupcake Corner',
    icon: '🧁',
    tagline: 'A sugar rush of frosting and sprinkles',
    seed: 202,
    swaps: ['🍩', '🎂', '🍦'],
    rows: [
      ['🧁', '🍓', '🍫', '🥛', '🍬', '🍒', '🧁'],
      ['🍭', '🧁', '🍓', '🍫', '🥛', '🧁', '🍬'],
      ['🥛', '🍒', '🧁', '🍬', '🍓', '🍭', '🍫'],
      ['🧁', '🍬', '🥛', '🍒', '🍫', '🧁', '🍓'],
      ['🍓', '🍭', '🧁', '🥛', '🍒', '🍬', '🧁'],
      ['🍫', '🧁', '🍓', '🍬', '🍭', '🥛', '🍒'],
      ['🧁', '🍒', '🍬', '🍓', '🍫', '🍭', '🧁'],
      ['🥛', '🍬', '🍫', '🍓', '🧁', '🍒', '🍭'],
    ],
  },
  {
    id: 'duck-pond-date',
    title: 'Duck Pond Date',
    icon: '🦆',
    tagline: 'A lily-leaf picnic by the wiggly pond',
    seed: 303,
    swaps: ['🐟', '🌼', '💞'],
    rows: [
      ['🦆', '🌿', '💗', '🪷', '☀️', '🍄', '🐌'],
      ['💗', '🦆', '🌿', '☀️', '🪷', '🌿', '🍄'],
      ['🪷', '☀️', '🌿', '🦆', '💗', '🐌', '🦆'],
      ['🍄', '💗', '🪷', '🌿', '☀️', '🦆', '🌿'],
      ['🐌', '🦆', '☀️', '💗', '🍄', '🪷', '🐌'],
      ['🌿', '💗', '🦆', '🍄', '☀️', '🌿', '🦆'],
      ['☀️', '🪷', '💗', '🐌', '🍄', '🦆', '💗'],
      ['🦆', '🐌', '🍄', '☀️', '💗', '🪷', '🌿'],
    ],
  },
  {
    id: 'starlight-picnic',
    title: 'Starlight Picnic',
    icon: '🌙',
    tagline: 'Snacks under a sprinkle of stars',
    seed: 404,
    swaps: ['🧀', '🌻', '💞'],
    rows: [
      ['🌙', '⭐️', '🍕', '🐇', '🥨', '🧺', '⭐️'],
      ['🧺', '🌙', '⭐️', '🍇', '🍕', '🐇', '🌙'],
      ['⭐️', '🐇', '🧺', '🌙', '🥨', '⭐️', '🍇'],
      ['🍇', '⭐️', '🐇', '🧺', '🌙', '🥨', '🧺'],
      ['🥨', '🍕', '⭐️', '🍇', '🐇', '🧺', '🌙'],
      ['🌙', '🧺', '🥨', '⭐️', '🍕', '🍇', '⭐️'],
      ['🐇', '⭐️', '🍇', '🌙', '🧺', '🥨', '🐇'],
      ['⭐️', '🧺', '🍕', '🌙', '⭐️', '🍇', '🍕'],
    ],
  },
  {
    id: 'bunny-ballroom',
    title: 'Bunny Ballroom',
    icon: '🐰',
    tagline: 'Hops, top hats and rose petals',
    seed: 505,
    swaps: ['🎪', '💞', '🍰'],
    rows: [
      ['🐰', '🎩', '🏵️', '🎀', '🐇', '🌹', '🍪'],
      ['🌹', '🐰', '🎩', '🍪', '🏵️', '🎀', '🐇'],
      ['🏵️', '🎀', '🐇', '🌹', '🐰', '🍪', '🎩'],
      ['🎀', '🌹', '🍪', '🐇', '🎩', '🐰', '🏵️'],
      ['🐇', '🏵️', '🎩', '🐰', '🍪', '🎀', '🌹'],
      ['🍪', '🐇', '🌹', '🎀', '🏵️', '🐰', '🎩'],
      ['🐰', '🍪', '🎀', '🌹', '🐇', '🏵️', '🎩'],
      ['🎩', '🏵️', '🐇', '🍪', '🐰', '🎀', '🌹'],
    ],
  },
];

export const SCENES: SceneData[] = RAW_SCENES.map(build);
