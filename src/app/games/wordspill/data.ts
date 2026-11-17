// Word Spill — hardcoded round pool (30 rounds). A game plays 8 of them.
// A guess is valid only if it is in the round's word list, contains the
// syllable as a substring, and is at least `minLen` letters long.

export interface SpillRound {
  syllable: string;
  minLen: number;
  words: string[];
}

export const ROUNDS: SpillRound[] = [
  { syllable: 'LOVE', minLen: 4, words: ['love', 'lovely', 'lovable', 'beloved', 'lovesick', 'loving', 'loves', 'lovebird'] },
  { syllable: 'LY', minLen: 5, words: ['happily', 'gently', 'softly', 'truly', 'lovingly', 'lightly', 'quickly', 'slowly', 'playfully', 'sweetly'] },
  { syllable: 'CO', minLen: 4, words: ['coffee', 'cocoa', 'cozy', 'couple', 'cookie', 'comfort', 'cocoon', 'coyote'] },
  { syllable: 'AR', minLen: 3, words: ['heart', 'star', 'warm', 'share', 'art', 'darling', 'partner', 'caramel', 'charmer'] },
  { syllable: 'TE', minLen: 4, words: ['sweet', 'sweetie', 'meet', 'date', 'together', 'sweetheart', 'kettle', 'cute', 'petal'] },
  { syllable: 'SS', minLen: 4, words: ['kiss', 'kissed', 'miss', 'misses', 'bliss', 'class', 'dress', 'sassy'] },
  { syllable: 'EN', minLen: 3, words: ['when', 'then', 'even', 'seven', 'heaven', 'ten', 'fence', 'friendship'] },
  { syllable: 'OW', minLen: 4, words: ['slow', 'glow', 'show', 'know', 'below', 'mellow', 'flow', 'snow', 'hollow'] },
  { syllable: 'UM', minLen: 4, words: ['human', 'summer', 'autumn', 'museum', 'humor', 'humble', 'yummy'] },
  { syllable: 'AI', minLen: 4, words: ['rainbow', 'pair', 'fair', 'wait', 'hair', 'said', 'fairy', 'pairs'] },
  { syllable: 'OU', minLen: 4, words: ['soul', 'couple', 'shower', 'house', 'around', 'mouth', 'your', 'sour'] },
  { syllable: 'ME', minLen: 4, words: ['sweet', 'meet', 'dream', 'time', 'theme', 'remember', 'between', 'sweetie'] },
  { syllable: 'ID', minLen: 4, words: ['bride', 'glide', 'slide', 'aside', 'beside', 'divide', 'video', 'bridge', 'kidnap'] },
  { syllable: 'OR', minLen: 4, words: ['adored', 'adore', 'orbit', 'more', 'forever', 'core', 'explore', 'floor'] },
  { syllable: 'AN', minLen: 4, words: ['candy', 'banana', 'plan', 'grand', 'romance', 'handsome', 'annual', 'dance', 'fanfare'] },
  { syllable: 'IN', minLen: 4, words: ['spin', 'mint', 'begin', 'twin', 'shine', 'thin', 'ring', 'window', 'winner'] },
  { syllable: 'ER', minLen: 4, words: ['over', 'never', 'partner', 'flower', 'sweater', 'forever', 'better', 'cheer'] },
  { syllable: 'AL', minLen: 4, words: ['fall', 'small', 'tall', 'call', 'mall', 'walk', 'trial', 'equal', 'special', 'valentine'] },
  { syllable: 'SO', minLen: 3, words: ['song', 'some', 'soul', 'sorry', 'soft', 'soda', 'son', 'sofa'] },
  { syllable: 'HE', minLen: 4, words: ['three', 'cheese', 'please', 'these', 'where', 'here', 'there', 'other', 'theme'] },
  { syllable: 'AP', minLen: 4, words: ['happy', 'cupcake', 'trapped', 'snapped', 'capable', 'caper', 'capybara'] },
  { syllable: 'EL', minLen: 4, words: ['feel', 'angel', 'hello', 'bell', 'yellow', 'gentle', 'tell', 'swell', 'pencil', 'model'] },
  { syllable: 'UN', minLen: 3, words: ['fun', 'run', 'sun', 'bun', 'funny', 'sunny', 'bunny', 'bundt', 'tunnel'] },
  { syllable: 'IC', minLen: 4, words: ['magic', 'quick', 'ticket', 'music', 'iconic', 'picnic', 'trick'] },
  { syllable: 'RE', minLen: 4, words: ['where', 'before', 'share', 'here', 'there', 'desire', 'dare', 'care', 'fire', 'tire'] },
  { syllable: 'LE', minLen: 4, words: ['smile', 'little', 'simple', 'table', 'apple', 'bubble', 'cuddle', 'gentle', 'style', 'bundle', 'jingle'] },
  { syllable: 'OY', minLen: 3, words: ['boy', 'toy', 'joy', 'enjoy', 'coy', 'joyful'] },
  { syllable: 'UR', minLen: 4, words: ['your', 'pour', 'sure', 'pure', 'cure', 'secure', 'tour', 'rumor', 'curvy'] },
  { syllable: 'AS', minLen: 4, words: ['pass', 'glass', 'class', 'alas', 'base', 'grass', 'crash', 'flash'] },
  { syllable: 'EE', minLen: 4, words: ['sweet', 'tree', 'three', 'breeze', 'coffee', 'agree', 'free'] },
];

const SETS: Set<string>[] = ROUNDS.map((r) => new Set(r.words));

/** Shuffle the pool and take `count` rounds for one match. */
export function pickRounds(count: number): SpillRound[] {
  const idx = ROUNDS.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx.slice(0, count).map((i) => ROUNDS[i]);
}

export function isValidGuess(round: SpillRound, raw: string): boolean {
  const g = raw.trim().toLowerCase();
  if (g.length < round.minLen) return false;
  if (!g.includes(round.syllable.toLowerCase())) return false;
  return SETS[ROUNDS.indexOf(round)].has(g);
}
