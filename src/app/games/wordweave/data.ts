// Word Weave — handcrafted 5x5 letter boards.
// Each puzzle's `path` is a known-good sequence of cell indices (row*5+col)
// whose letters spell the word, where every step is an 8-neighbor hop.

export interface WeavePuzzle {
  word: string;
  grid: string; // 25 letters, row-major, 5x5
  path: number[]; // non-repeating 8-neighbor path spelling the word
  emoji: string;
}

export const WEAVE_PUZZLES: WeavePuzzle[] = [
  {
    word: 'LOVEDOVE',
    grid: 'LOVEDKMEVOSUPPYCAFTNGHRWB',
    path: [0, 1, 2, 3, 4, 9, 8, 7],
    emoji: '💗',
  },
  {
    word: 'PUCK',
    grid: 'PUCKZDOGGYMEWRSTLABINFEHG',
    path: [0, 1, 2, 3],
    emoji: '🐤',
  },
  {
    word: 'KISSYDUCK',
    grid: 'KISSYDSSYDUCKDUCKLOCAKESK',
    path: [0, 1, 6, 7, 8, 13, 14, 19, 24],
    emoji: '🦆',
  },
  {
    word: 'PINKYFLUFF',
    grid: 'PINKYFFULFQOREXMTGAWBCZSV',
    path: [0, 1, 2, 3, 4, 9, 8, 7, 6, 5],
    emoji: '🐹',
  },
  {
    word: 'BROWNIE',
    grid: 'BROWNTYEEIPKMASGULDHCFXBQ',
    path: [0, 1, 2, 3, 4, 9, 8],
    emoji: '🧁',
  },
  {
    word: 'SWEETDIVE',
    grid: 'SWEETMPZODBGEVIHJSRLKTUWX',
    path: [0, 1, 2, 3, 4, 9, 14, 13, 12],
    emoji: '🌊',
  },
  {
    word: 'DUCKDIVE',
    grid: 'DUCKDTPEVIAFGSMOBLRXNHYQW',
    path: [0, 1, 2, 3, 4, 9, 8, 7],
    emoji: '🛶',
  },
  {
    word: 'SUGAR',
    grid: 'STPMBKUXQWOAGFSERAADCHBNR',
    path: [0, 6, 12, 18, 24],
    emoji: '🍬',
  },
];

/**
 * Dev-time sanity check: verifies each path has the right length, no repeated
 * cells, all 8-neighbor hops, and letters matching the word.
 * Returns a list of issues (empty = all good).
 */
export function verifyWeavePuzzles(puzzles: WeavePuzzle[] = WEAVE_PUZZLES): string[] {
  const issues: string[] = [];
  for (const p of puzzles) {
    if (p.grid.length !== 25) issues.push(`${p.word}: grid not 25 letters (got ${p.grid.length})`);
    if (p.path.length !== p.word.length) issues.push(`${p.word}: path length mismatch`);
    const seen = new Set<number>();
    for (let i = 0; i < p.path.length; i++) {
      const c = p.path[i];
      if (seen.has(c)) issues.push(`${p.word}: repeated cell ${c}`);
      seen.add(c);
      if (p.grid.charAt(c) !== p.word[i]) {
        issues.push(`${p.word}: letter at cell ${c} is "${p.grid.charAt(c)}", expected "${p.word[i]}"`);
      }
      if (i > 0) {
        const a = p.path[i - 1];
        const dr = Math.abs(Math.floor(a / 5) - Math.floor(c / 5));
        const dc = Math.abs((a % 5) - (c % 5));
        if (dr > 1 || dc > 1) issues.push(`${p.word}: cells ${a}->${c} are not 8-neighbors`);
      }
    }
  }
  return issues;
}
