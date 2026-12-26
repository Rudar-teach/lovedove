export type GiftAnimationStyle =
  | 'digital-rose'
  | 'heart-constellation'
  | 'petal-shower'
  | 'forever-bouquet';

export type GiftPaletteId = 'rose' | 'lavender' | 'sunset' | 'mint';

export interface GiftAnimationDefinition {
  id: GiftAnimationStyle;
  label: string;
  description: string;
  durationMs: number;
  missMeter: boolean;
  birthdayTemplate: boolean;
}

export interface GiftPalette {
  id: GiftPaletteId;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  leaf: string;
  background: string;
}

export const DEFAULT_GIFT_ANIMATION: GiftAnimationStyle = 'digital-rose';
export const DEFAULT_GIFT_PALETTE: GiftPaletteId = 'rose';

export const GIFT_ANIMATIONS: GiftAnimationDefinition[] = [
  {
    id: 'digital-rose',
    label: 'Digital Rose',
    description: 'A glowing rose grows from falling code.',
    durationMs: 5200,
    missMeter: true,
    birthdayTemplate: false,
  },
  {
    id: 'heart-constellation',
    label: 'Heart Constellation',
    description: 'Stars connect into a shining heart.',
    durationMs: 4600,
    missMeter: true,
    birthdayTemplate: false,
  },
  {
    id: 'petal-shower',
    label: 'Petal Shower',
    description: 'Soft petals fall around a glowing heart.',
    durationMs: 4400,
    missMeter: true,
    birthdayTemplate: false,
  },
  {
    id: 'forever-bouquet',
    label: 'Forever Bouquet',
    description: 'A customizable bouquet that blooms and stays.',
    durationMs: 5600,
    missMeter: false,
    birthdayTemplate: true,
  },
];

export const MISS_METER_GIFT_ANIMATIONS = GIFT_ANIMATIONS.filter(
  (animation) => animation.missMeter,
);

export const GIFT_PALETTES: GiftPalette[] = [
  {
    id: 'rose',
    label: 'Rose',
    primary: '#e11d48',
    secondary: '#fb7185',
    accent: '#fda4af',
    leaf: '#15803d',
    background: '#fff1f2',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    primary: '#7c3aed',
    secondary: '#a78bfa',
    accent: '#ddd6fe',
    leaf: '#166534',
    background: '#f5f3ff',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    primary: '#ea580c',
    secondary: '#fb923c',
    accent: '#fde68a',
    leaf: '#3f6212',
    background: '#fff7ed',
  },
  {
    id: 'mint',
    label: 'Mint',
    primary: '#059669',
    secondary: '#34d399',
    accent: '#f9a8d4',
    leaf: '#14532d',
    background: '#ecfdf5',
  },
];

export function normalizeGiftAnimationStyle(
  value: string | null | undefined,
): GiftAnimationStyle {
  return GIFT_ANIMATIONS.some((animation) => animation.id === value)
    ? (value as GiftAnimationStyle)
    : DEFAULT_GIFT_ANIMATION;
}

export function normalizeGiftPalette(
  value: string | null | undefined,
): GiftPaletteId {
  return GIFT_PALETTES.some((palette) => palette.id === value)
    ? (value as GiftPaletteId)
    : DEFAULT_GIFT_PALETTE;
}

export function getGiftAnimation(style: string | null | undefined) {
  const normalized = normalizeGiftAnimationStyle(style);
  return (
    GIFT_ANIMATIONS.find((animation) => animation.id === normalized) ??
    GIFT_ANIMATIONS[0]
  );
}

export function getGiftPalette(palette: string | null | undefined) {
  const normalized = normalizeGiftPalette(palette);
  return (
    GIFT_PALETTES.find((item) => item.id === normalized) ?? GIFT_PALETTES[0]
  );
}
