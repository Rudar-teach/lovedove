/**
 * Mini Sudoku core — pure logic, no React.
 *
 * 6x6 grid, 2x3 boxes, digits 1-6.
 * Puzzles are generated deterministically from a seed:
 * randomized backtracking fills the grid, then cells are dug out
 * (fewer clues are kept if uniqueness check fails — acceptable,
 * spec says "unique-ish").
 */

export type Cell = number | 0; // 0 = empty
export type Grid = Cell[]; // 36 cells, row-major

export interface Puzzle {
  clues: Grid; // zeros + givens
  solution: Grid;
  seed: number;
}

const SIZE = 6;
const TOTAL = SIZE * SIZE;
const DIGITS = [1, 2, 3, 4, 5, 6];

/** Deterministic PRNG (mulberry32) — same seed, same puzzle. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 6x6 with 2x3 boxes → 3 box rows x 2 box cols, 6 boxes.
 * box id = floor(r/2) * 2 + floor(c/3)
 */
function boxOf(i: number): number {
  const r = Math.floor(i / SIZE);
  const c = i % SIZE;
  return Math.floor(r / 2) * 2 + Math.floor(c / 3);
}

const BOX_CELLS: number[][] = [
  [0, 1, 2, 6, 7, 8],
  [3, 4, 5, 9, 10, 11],
  [12, 13, 14, 18, 19, 20],
  [15, 16, 17, 21, 22, 23],
  [24, 25, 26, 30, 31, 32],
  [27, 28, 29, 33, 34, 35],
];

function makeCells(): Cell[] {
  return Array(TOTAL).fill(0);
}

function isPlaced(cells: Grid, i: number, d: number): boolean {
  const r = Math.floor(i / SIZE);
  const c = i % SIZE;
  for (let k = 0; k < SIZE; k++) {
    if (cells[r * SIZE + k] === d) return false;
    if (cells[k * SIZE + c] === d) return false;
  }
  for (const j of BOX_CELLS[boxOf(i)]) {
    if (cells[j] === d) return false;
  }
  return true;
}

/** Randomized backtracking — fills a full valid grid. */
function fillFull(cells: Grid, rng: () => number): boolean {
  let i = 0;
  while (i < TOTAL && cells[i] !== 0) i++;
  if (i === TOTAL) return true;

  const digits = [...DIGITS];
  for (let n = digits.length; n > 0; n--) {
    const j = Math.floor(rng() * n);
    const tmp = digits[n - 1];
    digits[n - 1] = digits[j];
    digits[j] = tmp;
  }

  for (const d of digits) {
    if (isPlaced(cells, i, d)) {
      cells[i] = d;
      if (fillFull(cells, rng)) return true;
      cells[i] = 0;
    }
  }
  return false;
}

/**
 * Counts solutions up to `cap` via exact cover (Algorithm X).
 *
 * Standard Sudoku formulation — 144 constraints:
 *   0..35    cell-cell   (each of the 36 cells gets exactly one digit)
 *   36..71   row-digit   (each row has exactly one of each 1-6)
 *   72..107  col-digit   (each column has exactly one of each 1-6)
 *   108..143 box-digit   (each 2x3 box has exactly one of each 1-6)
 *
 * One candidate row per legal (empty cell, digit) placement. Given cells
 * contribute no rows — their four constraints are pre-covered. A solution
 * is a set of rows covering all 144 columns; we stop counting at `cap`.
 */
function countSolutions(cells: Grid, cap: number): number {
  const NCOLS = 144;
  const covered: boolean[] = new Array(NCOLS).fill(false);
  const cols: number[][] = Array.from({ length: NCOLS }, () => []);
  const rows: number[][] = [];

  cells.forEach((v, i) => {
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    const b = boxOf(i);
    if (v !== 0) {
      covered[i] = true;
      covered[36 + r * 6 + (v - 1)] = true;
      covered[72 + c * 6 + (v - 1)] = true;
      covered[108 + b * 6 + (v - 1)] = true;
      return;
    }
    for (const d of DIGITS) {
      if (isPlaced(cells, i, d)) {
        rows.push([i, 36 + r * 6 + (d - 1), 72 + c * 6 + (d - 1), 108 + b * 6 + (d - 1)]);
      }
    }
  });

  rows.forEach((coveredBy, idx) => {
    for (const cc of coveredBy) cols[cc].push(idx);
  });

  let count = 0;

  /** -1 = every column covered (a solution), -2 = dead end, else a column index. */
  function pick(): number {
    let best = -1;
    let bestSize = Infinity;
    for (let cc = 0; cc < NCOLS; cc++) {
      if (covered[cc]) continue;
      const n = cols[cc].length;
      if (n === 0) return -2; // uncovered column with no candidate → dead end
      if (n < bestSize) {
        bestSize = n;
        best = cc;
      }
    }
    return best;
  }

  function search(): void {
    if (count >= cap) return;
    const cc = pick();
    if (cc === -2) return;
    if (cc === -1) {
      count++;
      return;
    }
    // Try every candidate row in this column (each is a distinct choice).
    // Snapshot first: undo below restores cols[cc] to full membership,
    // so iterating the live array would still be safe but opaque.
    for (const row of cols[cc].slice()) {
      const affected = rows[row].slice();
      const hit: number[] = [];
      for (const c2 of affected) {
        covered[c2] = true;
        for (const r2 of cols[c2]) {
          if (r2 !== row) hit.push(r2, c2);
        }
        cols[c2] = [];
      }
      search();
      if (count >= cap) return;
      // undo
      for (let i = hit.length - 1; i >= 0; i -= 2) {
        cols[hit[i + 1]].push(hit[i]);
      }
      for (const c2 of affected) {
        covered[c2] = false;
        cols[c2].push(row);
      }
    }
  }

  search();
  return count;
}

/**
 * Deterministic puzzle from a seed.
 * Digs out `targetRemove` cells; if the dig breaks uniqueness,
 * tries removing fewer cells (a few clues are kept — acceptable).
 */
export function generatePuzzle(seed: number, targetRemove = 21): Puzzle {
  const rng = mulberry32(seed);
  const solution = makeCells();
  if (!fillFull(solution, rng)) {
    // Practically impossible for 6x6, but be safe: fall back to a
    // known-valid static grid.
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        solution[r * SIZE + c] = ((r + c) % 6) + 1;
      }
    }
  }

  let clues = makeCells();
  let removed = 0;
  for (let attempt = targetRemove; attempt >= 10; attempt--) {
    clues = solution.slice();
    removed = 0;
    for (let t = 0; t < attempt; t++) {
      const i = Math.floor(rng() * TOTAL);
      clues[i] = 0;
      removed++;
    }
    if (countSolutions(clues, 2) === 1) break; // unique enough
  }

  return { clues, solution, seed };
}

/** True if every cell matches the solution (full valid grid). */
export function isSolved(grid: Grid, solution: Grid): boolean {
  for (let i = 0; i < TOTAL; i++) {
    if (grid[i] !== solution[i]) return false;
  }
  return true;
}

export interface ConflictSet {
  cells: Set<number>;
  any: boolean;
}

/**
 * Set of cell indices where the value clashes with an identical
 * value elsewhere in the same row, column, or 2x3 box.
 */
export function getConflicts(grid: Grid): ConflictSet {
  const out = new Set<number>();
  const groups: number[][] = [];
  for (let r = 0; r < SIZE; r++) {
    groups.push(Array.from({ length: SIZE }, (_, c) => r * SIZE + c));
  }
  for (let c = 0; c < SIZE; c++) {
    groups.push(Array.from({ length: SIZE }, (_, r) => r * SIZE + c));
  }
  for (const cells of BOX_CELLS) groups.push(cells);

  for (const group of groups) {
    const seen = new Map<number, number[]>();
    for (const i of group) {
      const v = grid[i];
      if (v === 0) continue;
      const arr = seen.get(v);
      if (arr) arr.push(i);
      else seen.set(v, [i]);
    }
    for (const arr of seen.values()) {
      if (arr.length > 1) for (const i of arr) out.add(i);
    }
  }
  return { cells: out, any: out.size > 0 };
}

/** 1234.5 → "20:34.5" */
export function formatTime(ms: number): string {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const d = Math.floor((total % 1000) / 100);
  return `${m}:${String(s).padStart(2, '0')}.${d}`;
}
