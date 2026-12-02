// The world: one run of WORD MARKET — three trading days on the Letter Exchange. Prices
// tick by a seeded random walk, news moves them in jumps, the player buys letters cheap,
// spells listed words and sells them dear. No drawing here; the renderer reads this state.
// Every move goes through a named function so the screenshot autopilot and the keyboard/mouse
// input play by the same rules.
import { MARKET, RUN, SALE } from './config.js';
import { BASE_PRICE, LISTED_WORDS, NEWS, VOWELS } from './words.js';
import { shuffled } from './random.js';

export const EVENT_SOLD = 1;
export const EVENT_DAY_OVER = 2;
export const EVENT_RUN_OVER = 4;

const LETTERS = Object.keys(BASE_PRICE);

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

export function createWorld(random) {
  const state = {
    screen: 'title',
    run: null,
    moment: '',
    momentLeft: 0,
    message: '',
    messageLeft: 0,
    attract: 0,
    perk: null,
    best: 0,
  };

  /** One letter's market line: opening price, current price, last tick's direction, history. */
  function openLetter(ch, perkLetter) {
    const base = BASE_PRICE[ch];
    const open = perkLetter === ch ? roundMoney(base * 0.5) : base;
    return { letter: ch, base, price: open, prev: open, dir: 0, history: [open] };
  }

  function startRun() {
    const perkLetter = state.perk === 'INSIDER TIP'
      ? LETTERS[Math.floor(random() * LETTERS.length)] : null;
    const board = {};
    for (const ch of LETTERS) board[ch] = openLetter(ch, perkLetter);
    state.run = {
      day: 1,
      dayTimeLeft: RUN.daySeconds,
      capital: state.perk === 'SEED CAPITAL' ? 125 : MARKET.startCapital,
      board,
      owned: {},
      tray: [],
      score: 0,
      wordsSold: 0,
      bestTrade: null,
      trades: [],
      news: null,
      newsLog: [],
      tickIn: MARKET.tickSeconds,
      newsIn: MARKET.firstNewsSeconds,
      selected: 'E',
      daySummaries: [],
    };
    state.screen = 'play';
    state.message = perkLetter
      ? `Insider tip: ${perkLetter} opens at half price. Buy low, sell high.`
      : 'The bell rings. Buy low, spell a listed word, sell high.';
    state.messageLeft = 4;
  }

  /** Current net worth: cash in hand plus the portfolio at today's prices. */
  function netWorth() {
    const run = state.run;
    let value = run.capital;
    for (const ch of Object.keys(run.owned)) value += run.owned[ch] * run.board[ch].price;
    return roundMoney(value);
  }

  /** What the tray would sell for right now, or 0 when it cannot sell. */
  function trayValue() {
    const run = state.run;
    if (run.tray.length < SALE.minLetters) return 0;
    let sum = 0;
    for (const ch of run.tray) sum += run.board[ch].price;
    const premium = 1 + SALE.premiumPerExtraLetter * (run.tray.length - SALE.minLetters);
    const broker = state.perk === 'BROKER’S EYE' ? 1 + SALE.brokerBonus : 1;
    return roundMoney(sum * premium * broker);
  }

  /** The word the tray spells, as one string. */
  function trayWord() {
    return state.run.tray.join('');
  }

  function showMoment(text) {
    state.moment = text;
    state.momentLeft = 2.2;
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageLeft = seconds || 2;
  }

  /** Buy one share of a letter at its current price. */
  function buyLetter(ch) {
    const run = state.run;
    if (!run || state.screen !== 'play') return false;
    const line = run.board[ch];
    if (!line || run.capital < line.price) {
      showMessage(`Cannot buy ${ch} — not enough cash.`, 2);
      return false;
    }
    run.capital = roundMoney(run.capital - line.price);
    run.owned[ch] = (run.owned[ch] || 0) + 1;
    state.selected = ch;
    return true;
  }

  /** Move one owned letter into the tray. */
  function trayLetter(ch) {
    const run = state.run;
    if (!run || state.screen !== 'play') return false;
    if (!run.owned[ch]) return false;
    if (run.tray.length >= 7) {
      showMessage('The tray holds 7 letters at most.', 2);
      return false;
    }
    run.owned[ch] -= 1;
    if (run.owned[ch] === 0) delete run.owned[ch];
    run.tray.push(ch);
    state.selected = ch;
    return true;
  }

  /** Take the last tray letter back into the portfolio. */
  function untrayLetter() {
    const run = state.run;
    if (!run || state.screen !== 'play') return false;
    const ch = run.tray.pop();
    if (!ch) return false;
    run.owned[ch] = (run.owned[ch] || 0) + 1;
    return true;
  }

  /** Clear the whole tray back into the portfolio. */
  function clearTray() {
    const run = state.run;
    if (!run || state.screen !== 'play') return false;
    while (run.tray.length > 0) untrayLetter();
    return true;
  }

  /** Sell the tray's word — only if the exchange lists it. */
  function sellWord() {
    const run = state.run;
    if (!run || state.screen !== 'play') return 0;
    const word = trayWord();
    if (word.length < SALE.minLetters) {
      showMessage('A word needs at least 3 letters to sell.', 2);
      return 0;
    }
    if (!LISTED_WORDS.includes(word)) {
      showMoment(`“${word}” IS NOT LISTED — NO SALE`);
      showMessage('The exchange lists only its own words. Check the list, then spell again.', 3);
      return 0;
    }
    const value = trayValue();
    run.capital = roundMoney(run.capital + value);
    run.wordsSold += 1;
    const trade = { word, value, day: run.day };
    run.trades.push(trade);
    if (!run.bestTrade || value > run.bestTrade.value) run.bestTrade = trade;
    run.tray = [];
    showMoment(`SOLD ${word} +$${value.toFixed(2)}`);
    return EVENT_SOLD;
  }

  /** Apply one news item: move its letters' prices at once and log it. */
  function applyNews(item) {
    const run = state.run;
    for (const ch of item.letters) {
      const line = run.board[ch];
      line.prev = line.price;
      line.price = roundMoney(Math.min(BASE_PRICE[ch] * MARKET.maxMult, Math.max(BASE_PRICE[ch] * MARKET.minMult, line.price * item.mult)));
      line.dir = item.mult >= 1 ? 1 : -1;
      line.history.push(line.price);
    }
    run.news = { ...item, day: run.day };
    run.newsLog.unshift({ ...item, day: run.day });
    if (run.newsLog.length > 4) run.newsLog.length = 4;
    showMoment(item.headline);
  }

  function pickNews() {
    const item = NEWS[Math.floor(random() * NEWS.length)];
    applyNews(item);
  }

  /** One price tick: every letter wanders a little by the seeded walk. */
  function tickPrices() {
    const run = state.run;
    for (const ch of LETTERS) {
      const line = run.board[ch];
      line.prev = line.price;
      const change = 1 + (random() - 0.5) * 2 * MARKET.walk;
      line.price = roundMoney(Math.min(line.base * MARKET.maxMult, Math.max(line.base * MARKET.minMult, line.price * change)));
      line.dir = line.price > line.prev ? 1 : line.price < line.prev ? -1 : 0;
      line.history.push(line.price);
      if (line.history.length > 40) line.history.shift();
    }
  }

  function endDay() {
    const run = state.run;
    run.daySummaries.push({ day: run.day, worth: netWorth(), sold: run.wordsSold });
    run.day += 1;
    if (run.day > RUN.days) {
      state.screen = 'over';
      return EVENT_RUN_OVER;
    }
    run.dayTimeLeft = RUN.daySeconds;
    run.newsIn = MARKET.firstNewsSeconds;
    showMoment(`DAY ${run.day} — THE BELL RINGS AGAIN`);
    return EVENT_DAY_OVER;
  }

  /** Advance the world one fixed step. `attract` runs the title screen's idle drift. */
  function step(dt, attract) {
    state.attract += dt;
    if (state.momentLeft > 0) state.momentLeft -= dt;
    if (state.messageLeft > 0) state.messageLeft -= dt;
    const run = state.run;
    if (!run || state.screen !== 'play') return 0;
    run.dayTimeLeft -= dt;
    run.tickIn -= dt;
    if (run.tickIn <= 0) {
      run.tickIn += MARKET.tickSeconds;
      tickPrices();
    }
    run.newsIn -= dt;
    if (run.newsIn <= 0) {
      run.newsIn += MARKET.newsEverySeconds;
      pickNews();
    }
    if (run.dayTimeLeft <= 0) {
      run.dayTimeLeft = 0;
      return endDay();
    }
    return 0;
  }

  /** Choose one of the three perks for the next run, then start it. */
  function choosePerk(index) {
    state.perk = ['INSIDER TIP', 'SEED CAPITAL', 'BROKER’S EYE'][index] || null;
    startRun();
  }

  function reset() {
    state.run = null;
    state.screen = 'title';
    state.moment = '';
    state.message = '';
    state.perk = null;
  }

  return {
    state,
    reset,
    startRun,
    step,
    buyLetter,
    trayLetter,
    untrayLetter,
    clearTray,
    sellWord,
    applyNews,
    netWorth,
    trayValue,
    trayWord,
    choosePerk,
    VOWELS,
  };
}
