import type { CupcakeStyle } from './Cupcake';

export const SIZE = 5;
export const CELLS = 25;

/**
 * Region id per cell (5x5, row-major). Handcrafted: every region is a
 * connected 5-cell shape and the whole board is known-solvable — a full
 * valid finish exists under the Moodoku rule (no two of the same cupcake
 * may sit diagonally adjacent). Verified by exhaustive backtracking.
 */
export const REGIONS: number[] = [
  0, 0, 0, 3, 3,
  0, 0, 3, 3, 3,
  2, 2, 2, 1, 1,
  2, 2, 4, 1, 1,
  4, 4, 4, 4, 1,
];

export type RegionInfo = {
  name: string;
  emoji: string;
  /** solid pastels — safe on the light theme */
  cellBg: string;
  cellBorder: string;
};

export const REGION_INFO: RegionInfo[] = [
  { name: 'Blossom', emoji: '🌸', cellBg: '#fff1f2', cellBorder: '#fecdd3' },
  { name: 'Butterscotch', emoji: '🍮', cellBg: '#fffbeb', cellBorder: '#fde68a' },
  { name: 'Minty', emoji: '🌿', cellBg: '#ecfdf5', cellBorder: '#a7f3d0' },
  { name: 'Puddle', emoji: '💧', cellBg: '#f0f9ff', cellBorder: '#bae6fd' },
  { name: 'Lilac', emoji: '🪻', cellBg: '#f5f3ff', cellBorder: '#ddd6fe' },
];

export type Cupcake = {
  name: string;
  emoji: string;
  style: CupcakeStyle;
};

/** The five cupcake types — one of each per row, column and region. */
export const CUPCAKES: Cupcake[] = [
  {
    name: 'Cherry', emoji: '🍒',
    style: { frosting: '#fca5a5', cup: '#ef4444', cupStripe: '#fecaca', topper: '#dc2626', topperType: 'cherry' },
  },
  {
    name: 'Berry', emoji: '💗',
    style: { frosting: '#f9a8d4', cup: '#ec4899', cupStripe: '#fbcfe8', topper: '#be185d', topperType: 'heart' },
  },
  {
    name: 'Sunshine', emoji: '⭐',
    style: { frosting: '#fde68a', cup: '#f59e0b', cupStripe: '#fef3c7', topper: '#b45309', topperType: 'star' },
  },
  {
    name: 'Blueberry', emoji: '🫐',
    style: { frosting: '#bfdbfe', cup: '#60a5fa', cupStripe: '#dbeafe', topper: '#1d4ed8', topperType: 'swirl' },
  },
  {
    name: 'Grape', emoji: '🍇',
    style: { frosting: '#ddd6fe', cup: '#a78bfa', cupStripe: '#ede9fe', topper: '#7c3aed', topperType: 'sprinkles' },
  },
];

export const BURSTS = ['YEET!', 'SO YUM!', 'NICE!', 'SQUISHY!', 'OYE!', 'TASTY!'];
export const CONFLICT_BURSTS = ['SO CLOSE!', 'NOPE!', 'NOT SNUGGLY!', 'TWIN ALERT!'];
