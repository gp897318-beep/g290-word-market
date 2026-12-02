// Every tuning number and colour for WORD MARKET in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size. Trading-floor palette: deep green ink, amber brass, paper cream, red/green ticks.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A run is three trading days; each day the market stays open this long. */
export const RUN = { days: 3, daySeconds: 90 };

/** Money: what a run starts with, and how often prices tick. */
export const MARKET = {
  startCapital: 100,
  tickSeconds: 0.5,
  walk: 0.06,
  minMult: 0.4,
  maxMult: 3,
  newsEverySeconds: 20,
  firstNewsSeconds: 8,
};

/** Selling a word: base value is the letters' current prices; longer words pay a premium. */
export const SALE = {
  minLetters: 3,
  premiumPerExtraLetter: 0.25,
  brokerBonus: 0.1,
};

/** Grades by final net worth (capital + portfolio value), best first. */
export const GRADES = [
  { min: 300, grade: 'S', label: 'MARKET TYCOON' },
  { min: 220, grade: 'A', label: 'SHARP TRADER' },
  { min: 160, grade: 'B', label: 'STEADY BROKER' },
  { min: 120, grade: 'C', label: 'SMALL-TIME DEALER' },
  { min: 0, grade: 'D', label: 'BEAR MARKET VICTIM' },
];

/** The three perks offered at the end of a run, for the next run. */
export const PERKS = [
  { name: 'INSIDER TIP', text: 'One letter opens at half price.' },
  { name: 'SEED CAPITAL', text: 'Start the next run with $125, not $100.' },
  { name: 'BROKER’S EYE', text: 'Every sale pays +10% from now on.' },
];

export const PALETTE = {
  backdrop: '#0e1a12',
  ink: '#12291a',
  panel: '#1b3325',
  panelEdge: '#33503f',
  paper: '#f2ead8',
  paperDim: '#cfc4a8',
  brass: '#d9a441',
  brassDim: '#a87c2e',
  red: '#e06a5a',
  green: '#7fce8a',
  text: '#f2ead8',
  muted: '#8fa596',
  dark: '#0e1a12',
};

export const FONT = 'Georgia, "Times New Roman", serif';
export const FONT_UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best net worth is kept between visits (this browser only). */
export const BEST_KEY = 'word-market.best';
export const RUNS_KEY = 'word-market.runs';
