// The exchange's own data: what each letter opens at, which words the exchange lists, and
// the news that moves the market. All written here, by hand, for this game alone — common
// words and market-flavoured words, nothing copied from a dictionary or a word list.

// Opening price of one share of each letter: common letters are cheap, rare ones dear.
export const BASE_PRICE = {
  A: 2, B: 5, C: 5, D: 4, E: 1, F: 6, G: 4, H: 6, I: 2, J: 10, K: 8, L: 3,
  M: 5, N: 2, O: 2, P: 5, Q: 12, R: 2, S: 3, T: 2, U: 3, V: 6, W: 6, X: 10,
  Y: 6, Z: 12,
};

export const VOWELS = ['A', 'E', 'I', 'O', 'U'];

// Words the exchange lists: a word sells only if it is on this list.
export const LISTED_WORDS = [
  'CAT', 'DOG', 'SUN', 'RUN', 'TOP', 'MAP', 'BAG', 'EGG', 'ICE', 'PIG',
  'COW', 'HEN', 'ANT', 'BEE', 'FLY', 'SKY', 'SEA', 'JAR', 'BOX', 'KEY',
  'APPLE', 'BREAD', 'WATER', 'LIGHT', 'HOUSE', 'MOUSE', 'TABLE', 'CHAIR',
  'PLANT', 'STONE', 'HEART', 'WORLD', 'MUSIC', 'PIANO', 'RIVER', 'OCEAN',
  'CLOUD', 'STORM', 'GREEN', 'HAPPY', 'BRAVE', 'QUICK', 'JUMP', 'BOOK',
  'BALL', 'STAR', 'MOON', 'FISH', 'BIRD', 'TREE', 'ROAD', 'KING', 'QUEEN',
  'GOLD', 'COIN', 'CASH', 'RICH', 'DEAL', 'BANK', 'LOAN', 'DEBT', 'GAIN',
  'LOSS', 'RISK', 'BOND', 'FUND', 'SELL', 'BUY', 'BULL', 'BEAR', 'TRADE',
  'PRICE', 'STOCK', 'MARKET', 'SHARE', 'PROFIT', 'MARGIN', 'FUTURE',
  'LETTER', 'WORD', 'SPELL', 'GUESS', 'CLEVER', 'BRIGHT', 'GARDEN',
  'BRIDGE', 'CANDLE', 'MIRROR', 'PUZZLE', 'WINTER', 'SUMMER', 'SPRING',
  'AUTUMN', 'FOREST', 'ISLAND', 'CASTLE', 'DRAGON', 'WIZARD', 'PIRATE',
  'SAILOR', 'FARMER', 'BAKER', 'CLOCK', 'LANTERN', 'LIBRARY', 'ANCHOR',
  'COMPASS', 'HARVEST', 'WHISPER', 'THUNDER', 'FIDDLE', 'SILENT', 'SILK', 'IRON',
  'GOLDEN', 'SILVER', 'COPPER', 'DIAMOND', 'EMERALD', 'CRYSTAL',
];

// News that moves prices. `apply` names the letters it hits and the multiplier it applies;
// the headline is what the news panel prints.
export const NEWS = [
  {
    headline: 'VOWELS CRASH!',
    detail: 'Too many vowels on the floor — A E I O U fall 40%.',
    letters: VOWELS,
    mult: 0.6,
  },
  {
    headline: 'CONSONANT BOOM!',
    detail: 'The floor loves hard sounds — consonants climb 30%.',
    letters: 'BCDFGHJKLMNPQRSTVWXYZ'.split(''),
    mult: 1.3,
  },
  {
    headline: 'RALLY: R · S · T!',
    detail: 'Three old favourites surge — R, S and T up 30%.',
    letters: ['R', 'S', 'T'],
    mult: 1.3,
  },
  {
    headline: 'E SLUMPS!',
    detail: 'The commonest letter is suddenly common — E down 40%.',
    letters: ['E'],
    mult: 0.6,
  },
  {
    headline: 'Q SPIKES!',
    detail: 'A rumour, a shortage — Q doubles overnight.',
    letters: ['Q'],
    mult: 2,
  },
  {
    headline: 'Z RUSH!',
    detail: 'Collectors want the last letter — Z up 50%.',
    letters: ['Z'],
    mult: 1.5,
  },
  {
    headline: 'MARKET CALM',
    detail: 'A quiet bell. No letter moves more than usual today.',
    letters: [],
    mult: 1,
  },
  {
    headline: 'RARE LETTERS RALLY!',
    detail: 'J, K, Q, X and Z all climb 25% on collector demand.',
    letters: ['J', 'K', 'Q', 'X', 'Z'],
    mult: 1.25,
  },
];
