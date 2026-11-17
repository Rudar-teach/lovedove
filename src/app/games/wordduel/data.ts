/**
 * Word Duel data — the secret-word pool and comic-burst lines.
 *
 * Everything data-driven lives in this sibling file so the game page stays
 * fully self-contained (no external word lists or APIs). All words are
 * 5 letters and couples-friendly; original kawaii flavor, no borrowed names.
 */

export const WORDS: string[] = [
  'HEART', 'SWEET', 'BLISS', 'DREAM', 'HONEY',
  'SUGAR', 'CUPID', 'ROSES', 'TULIP', 'DAISY',
  'SPARK', 'GLAZE', 'FLAME', 'CLOUD', 'SUNNY',
  'HAPPY', 'CHARM', 'MAGIC', 'LUCKY', 'SMILE',
  'DANCE', 'SONGS', 'WALTZ', 'COCOA', 'LATTE',
  'MOCHA', 'BERRY', 'TASTY', 'FROST', 'CREAM',
  'TOAST', 'CAKES', 'ICING', 'SYRUP', 'SNACK',
  'JELLY', 'GUMMY', 'CANDY', 'FUDGE', 'YUMMY',
  'PANDA', 'BUNNY', 'DUCKS', 'BEARS', 'KAWAI',
];

/** Fired when a guess lands 3+ greens but not the word. */
export const BURSTS_HOT: string[] = ['SO CLOSE!', 'GETTING WARM!', 'ALMOST MINE!'];

/** Fired when a guess lands zero greens. */
export const BURSTS_COOLD: string[] = ['WILD ONE!', 'OUCH.', 'NOT TODAY.'];

/** Fired the moment someone cracks the word. */
export const BURSTS_SOLVE: string[] = ['YEET!', 'NAILED IT!', 'WORD GOD!'];
