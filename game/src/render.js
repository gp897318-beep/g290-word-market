// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The same layout functions that draw the market tiles, portfolio rows and tray also
// answer hit tests, so a click lands exactly where the picture says it does.
import { FIELD, FONT, FONT_UI, GRADES, MARKET, PALETTE, PERKS, RUN, SALE } from './config.js';
import { BASE_PRICE } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TOP_BAR = 64;
const TICKER = { y: 64, h: 36 };
const LEFT = { x: 24, y: 112, w: 300, h: 520 };
const RIGHT = { x: 956, y: 112, w: 300, h: 520 };
const CENTER = { x: 348, w: 584 };
const LETTERS = Object.keys(BASE_PRICE);

function wrapText(context, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (context.measureText(next).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line !== '') lines.push(line);
  return lines;
}

function money(value) {
  return `$${value.toFixed(2)}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  /** Canvas CSS pixels into playfield coordinates. */
  function toLogical(cx, cy) {
    const ratio = window.devicePixelRatio || 1;
    return { x: (cx * ratio - view.x) / view.scale, y: (cy * ratio - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, font) {
    const key = `${size}|${font || FONT_UI}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font || FONT_UI}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, w, h, fill) {
    context.fillStyle = fill || PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  function button(x, y, w, h, label, sub, enabled, accent) {
    context.fillStyle = enabled === false ? '#3a3f4a' : accent ? PALETTE.brass : '#2f3a4d';
    context.fillRect(x, y, w, h);
    context.strokeStyle = accent ? PALETTE.brassDim : PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(label, x + w / 2, y + 24, 16, enabled === false ? PALETTE.muted : PALETTE.text, 'center');
    if (sub) text(sub, x + w / 2, y + h - 10, 12, PALETTE.muted, 'center');
  }

  function clockText(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // ---- layout: the same rectangles the drawer paints and the hit test reads ----

  function marketTiles(run) {
    const tiles = [];
    const cols = 7;
    const w = 76;
    const h = 62;
    const gap = 8;
    const total = cols * w + (cols - 1) * gap;
    const x0 = CENTER.x + (CENTER.w - total) / 2;
    LETTERS.forEach((ch, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      tiles.push({ letter: ch, line: run.board[ch], x: x0 + col * (w + gap), y: 140 + row * (h + gap), w, h });
    });
    return tiles;
  }

  function portfolioRows(run) {
    const owned = Object.keys(run.owned).sort();
    return owned.map((ch, i) => ({
      letter: ch,
      x: LEFT.x + 12,
      y: LEFT.y + 76 + i * 30,
      w: LEFT.w - 24,
      h: 26,
    }));
  }

  function traySlots(run) {
    const n = 7;
    const w = 64;
    const total = n * w + (n - 1) * 8;
    const x0 = CENTER.x + (CENTER.w - total) / 2;
    const slots = [];
    for (let i = 0; i < n; i += 1) slots.push({ x: x0 + i * (w + 8), y: 440, w, h: 64 });
    return slots;
  }

  function tradeButtons() {
    return [
      { kind: 'sell', label: 'SELL WORD', sub: 'ENTER', x: CENTER.x + 92, y: 520, w: 180, h: 48 },
      { kind: 'clear', label: 'CLEAR TRAY', sub: 'C', x: CENTER.x + 312, y: 520, w: 180, h: 48 },
    ];
  }

  function startButton() {
    return { x: 490, y: 470, w: 300, h: 64 };
  }

  function perkCards() {
    return PERKS.map((perk, i) => ({
      perk,
      index: i,
      x: 190 + i * 310,
      y: 470,
      w: 290,
      h: 130,
    }));
  }

  /** What a click at playfield coordinates means on this screen, or null. */
  function locateAction(state, screen, x, y) {
    const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    if (screen === SCREEN_TITLE) {
      if (inside(startButton())) return { kind: 'start' };
      return null;
    }
    if (screen === SCREEN_OVER) {
      for (const card of perkCards()) if (inside(card)) return { kind: 'perk', index: card.index };
      return null;
    }
    if (screen !== SCREEN_PLAY || !state.run) return null;
    for (const t of marketTiles(state.run)) if (inside(t)) return { kind: 'buy', letter: t.letter };
    for (const row of portfolioRows(state.run)) if (inside(row)) return { kind: 'tray', letter: row.letter };
    for (const slot of traySlots(state.run)) {
      const index = traySlots(state.run).indexOf(slot);
      if (inside(slot) && state.run.tray[index]) return { kind: 'untray' };
    }
    for (const b of tradeButtons()) if (inside(b)) return { kind: b.kind };
    return null;
  }

  // ---- screens ----

  function drawBackdrop(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.save();
    context.globalAlpha = 0.06;
    const letters = 'WORDMARKET';
    for (let i = 0; i < 14; i += 1) {
      const lx = ((i * 173 + state.attract * 12) % 1400) - 60;
      const ly = 120 + ((i * 97) % 560);
      text(letters[i % letters.length], lx, ly, 44, PALETTE.brass, 'left', FONT);
    }
    context.restore();
  }

  function drawTopBar(state, screen, best) {
    context.fillStyle = PALETTE.ink;
    context.fillRect(0, 0, FIELD.width, TOP_BAR);
    context.fillStyle = PALETTE.brass;
    context.fillRect(0, TOP_BAR - 3, FIELD.width, 3);
    text('WORD MARKET', 24, 40, 26, PALETTE.brass, 'left', FONT);
    text('THE LETTER EXCHANGE', 24, 56, 11, PALETTE.muted, 'left');
    const run = state.run;
    if (run && screen !== SCREEN_OVER) {
      text(`DAY ${run.day} / ${RUN.days}`, 640, 30, 18, PALETTE.text, 'center');
      text('THE BELL CLOSES THE MARKET', 640, 52, 12, PALETTE.muted, 'center');
      const low = run.dayTimeLeft <= 15;
      text(clockText(run.dayTimeLeft), 1010, 42, 30, low ? PALETTE.red : PALETTE.text, 'center', FONT);
      text('CLOSES IN', 1010, 58, 10, PALETTE.muted, 'center');
      text(`CASH ${money(run.capital)}`, 1256, 32, 18, PALETTE.brass, 'right');
      text(`NET WORTH ${money(netWorthOf(run))} · BEST ${money(Math.max(best, netWorthOf(run)))}`, 1256, 54, 12, PALETTE.muted, 'right');
    } else if (run && screen === SCREEN_OVER) {
      text('MARKET CLOSED', 640, 30, 18, PALETTE.text, 'center');
      text('THE EXCHANGE HAS THE FINAL TALLY', 640, 52, 12, PALETTE.muted, 'center');
      text(`NET WORTH ${money(netWorthOf(run))}`, 1256, 32, 18, PALETTE.brass, 'right');
      text(`BEST ${money(Math.max(best, netWorthOf(run)))}`, 1256, 54, 12, PALETTE.muted, 'right');
    } else {
      text('26 LETTERS · 3 TRADING DAYS · 120 LISTED WORDS', 640, 40, 16, PALETTE.text, 'center');
      text(`BEST ${money(best)}`, 1256, 40, 16, PALETTE.brass, 'right');
    }
  }

  function netWorthOf(run) {
    let value = run.capital;
    for (const ch of Object.keys(run.owned)) value += run.owned[ch] * run.board[ch].price;
    return Math.round(value * 100) / 100;
  }

  function drawTicker(state) {
    const run = state.run;
    context.fillStyle = '#0a140d';
    context.fillRect(0, TICKER.y, FIELD.width, TICKER.h);
    if (!run) return;
    const cell = (FIELD.width - 24) / 26;
    LETTERS.forEach((ch, i) => {
      const line = run.board[ch];
      const x = 12 + i * cell;
      const arrow = line.dir > 0 ? '▲' : line.dir < 0 ? '▼' : '·';
      const color = line.dir > 0 ? PALETTE.green : line.dir < 0 ? PALETTE.red : PALETTE.muted;
      text(ch, x + cell / 2 - 8, TICKER.y + 16, 14, PALETTE.text, 'center', FONT);
      text(money(line.price), x + cell / 2 - 8, TICKER.y + 31, 10, PALETTE.paperDim, 'center');
      text(arrow, x + cell - 6, TICKER.y + 16, 11, color, 'center');
    });
  }

  function drawPortfolio(state) {
    const run = state.run;
    panel(LEFT.x, LEFT.y, LEFT.w, LEFT.h);
    text('YOUR PORTFOLIO', LEFT.x + 16, LEFT.y + 30, 15, PALETTE.brass, 'left');
    context.fillStyle = PALETTE.brass;
    context.fillRect(LEFT.x + 16, LEFT.y + 40, LEFT.w - 32, 2);
    if (!run) return;
    const owned = Object.keys(run.owned).sort();
    if (owned.length === 0) {
      text('Empty. Buy letters on the floor', LEFT.x + 16, LEFT.y + 80, 13, PALETTE.muted, 'left');
      text('and click a holding to tray it.', LEFT.x + 16, LEFT.y + 100, 13, PALETTE.muted, 'left');
    }
    let y = LEFT.y + 76;
    for (const ch of owned.slice(0, 10)) {
      const count = run.owned[ch];
      const line = run.board[ch];
      text(`${ch} × ${count}`, LEFT.x + 16, y + 18, 15, PALETTE.text, 'left', FONT);
      text(money(line.price), LEFT.x + 120, y + 18, 13, PALETTE.paperDim, 'left');
      text(money(count * line.price), LEFT.x + LEFT.w - 16, y + 18, 13, PALETTE.text, 'right');
      y += 30;
    }
    const total = netWorthOf(run) - run.capital;
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(LEFT.x + 16, LEFT.y + 386, LEFT.w - 32, 1);
    text('HOLDINGS VALUE', LEFT.x + 16, LEFT.y + 412, 12, PALETTE.muted, 'left');
    text(money(total), LEFT.x + LEFT.w - 16, LEFT.y + 412, 16, PALETTE.text, 'right');
    text('CLICK A HOLDING TO TRAY IT', LEFT.x + 16, LEFT.y + 440, 11, PALETTE.brass, 'left');
    if (run.bestTrade) {
      text(`BEST TRADE: ${run.bestTrade.word} +${money(run.bestTrade.value)} (DAY ${run.bestTrade.day})`, LEFT.x + 16, LEFT.y + 466, 11, PALETTE.green, 'left');
    } else {
      text('BEST TRADE: — (sell your first word)', LEFT.x + 16, LEFT.y + 466, 11, PALETTE.muted, 'left');
    }
  }

  function drawNews(state) {
    const run = state.run;
    panel(RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h);
    text('MARKET NEWS', RIGHT.x + 16, RIGHT.y + 30, 15, PALETTE.brass, 'left');
    context.fillStyle = PALETTE.brass;
    context.fillRect(RIGHT.x + 16, RIGHT.y + 40, RIGHT.w - 32, 2);
    if (!run) return;
    const news = run.news;
    if (news) {
      context.fillStyle = '#3a2f14';
      context.fillRect(RIGHT.x + 12, RIGHT.y + 52, RIGHT.w - 24, 64);
      context.strokeStyle = PALETTE.brassDim;
      context.lineWidth = 2;
      context.strokeRect(RIGHT.x + 13, RIGHT.y + 53, RIGHT.w - 26, 62);
      text(news.headline, RIGHT.x + 24, RIGHT.y + 78, 17, PALETTE.brass, 'left', FONT);
      context.font = `12px ${FONT_UI}`;
      const lines = wrapText(context, news.detail, RIGHT.w - 48);
      let y = RIGHT.y + 98;
      for (const line of lines) {
        text(line, RIGHT.x + 24, y, 12, PALETTE.paperDim, 'left');
        y += 16;
      }
    } else {
      text('No news yet — the first wire', RIGHT.x + 16, RIGHT.y + 80, 13, PALETTE.muted, 'left');
      text('lands a few seconds after the bell.', RIGHT.x + 16, RIGHT.y + 100, 13, PALETTE.muted, 'left');
    }
    text('THE WIRE', RIGHT.x + 16, RIGHT.y + 148, 13, PALETTE.brass, 'left');
    let y = RIGHT.y + 172;
    for (const item of run.newsLog) {
      text(`DAY ${item.day} · ${item.headline}`, RIGHT.x + 16, y, 12, PALETTE.paperDim, 'left');
      y += 20;
    }
    // Chart of the selected letter.
    const line = run.board[run.selected];
    text(`CHART — ${run.selected}  (LAST ${line.history.length} TICKS)`, RIGHT.x + 16, RIGHT.y + 268, 12, PALETTE.brass, 'left');
    const cx = RIGHT.x + 16;
    const cy = RIGHT.y + 288;
    const cw = RIGHT.w - 32;
    const ch = 80;
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(cx, cy, cw, ch);
    const hist = line.history;
    const min = Math.min(...hist);
    const max = Math.max(...hist);
    const span = max - min || 1;
    context.strokeStyle = PALETTE.green;
    context.lineWidth = 2;
    context.beginPath();
    hist.forEach((price, i) => {
      const px = cx + (i / Math.max(1, hist.length - 1)) * cw;
      const py = cy + ch - ((price - min) / span) * (ch - 8) - 4;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.stroke();
    text(`NOW ${money(line.price)} · OPEN ${money(line.base)}`, RIGHT.x + 16, RIGHT.y + 392, 12, PALETTE.paperDim, 'left');
    text('HOW TO PLAY', RIGHT.x + 16, RIGHT.y + 420, 13, PALETTE.brass, 'left');
    const how = [
      '1 · Click a letter to buy it cheap.',
      '2 · Click a holding to tray it.',
      '3 · Sell listed words when dear.',
      'News moves prices — read the wire.',
    ];
    let hy = RIGHT.y + 442;
    for (const l of how) {
      text(l, RIGHT.x + 16, hy, 12, PALETTE.muted, 'left');
      hy += 17;
    }
  }

  function drawPlay(state) {
    const run = state.run;
    drawTicker(state);
    drawPortfolio(state);
    drawNews(state);
    if (!run) return;
    text('THE FLOOR — CLICK A LETTER TO BUY ONE SHARE', CENTER.x + CENTER.w / 2, 132, 12, PALETTE.brass, 'center');
    for (const t of marketTiles(run)) {
      const line = t.line;
      const afford = run.capital >= line.price;
      context.fillStyle = !afford ? '#241d18' : line.letter === run.selected ? '#3a4a61' : '#2f3a4d';
      context.fillRect(t.x, t.y, t.w, t.h);
      context.strokeStyle = line.dir > 0 ? PALETTE.green : line.dir < 0 ? PALETTE.red : PALETTE.panelEdge;
      context.lineWidth = 2;
      context.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
      text(t.letter, t.x + t.w / 2, t.y + 30, 26, afford ? PALETTE.text : '#5a6474', 'center', FONT);
      text(money(line.price), t.x + t.w / 2, t.y + 50, 12, line.dir > 0 ? PALETTE.green : line.dir < 0 ? PALETTE.red : PALETTE.paperDim, 'center');
    }
    // Word tray.
    text('YOUR WORD — SPELL IT, THEN SELL IT', CENTER.x + CENTER.w / 2, 432, 12, PALETTE.brass, 'center');
    traySlots(run).forEach((slot, i) => {
      const ch = run.tray[i];
      context.fillStyle = ch ? '#2f3a4d' : '#1d2733';
      context.fillRect(slot.x, slot.y, slot.w, slot.h);
      context.strokeStyle = PALETTE.brassDim;
      context.lineWidth = 2;
      context.strokeRect(slot.x + 1, slot.y + 1, slot.w - 2, slot.h - 2);
      if (ch) text(ch, slot.x + slot.w / 2, slot.y + 44, 30, PALETTE.text, 'center', FONT);
    });
    const value = state.run ? trayValueOf(state) : 0;
    const word = run.tray.join('');
    const listed = word.length >= SALE.minLetters && state.run && wordListed(word);
    text(
      word.length === 0 ? 'Tray is empty — buy letters, then tray them.' :
      word.length < SALE.minLetters ? `"${word}" — needs ${SALE.minLetters - word.length} more letter${SALE.minLetters - word.length > 1 ? 's' : ''} to sell.` :
      listed ? `"${word}" SELLS FOR ${money(value)} — ${word.length} letters, +${Math.round(SALE.premiumPerExtraLetter * (word.length - SALE.minLetters) * 100)}% length premium` :
      `"${word}" IS NOT LISTED — the exchange will not buy it.`,
      CENTER.x + CENTER.w / 2, 592, 13, listed ? PALETTE.green : PALETTE.paperDim, 'center',
    );
    for (const b of tradeButtons()) {
      const enabled = b.kind === 'sell' ? listed : run.tray.length > 0;
      button(b.x, b.y, b.w, b.h, b.label, b.sub, enabled, b.kind === 'sell');
    }
    if (state.messageLeft > 0 && state.message) {
      text(state.message, CENTER.x + CENTER.w / 2, 616, 13, PALETTE.paperDim, 'center');
    }
    // Big moment banner.
    if (state.momentLeft > 0 && state.moment) {
      context.save();
      context.globalAlpha = Math.min(1, state.momentLeft / 0.5);
      context.fillStyle = 'rgba(14,26,18,0.88)';
      context.fillRect(340, 628, 600, 36);
      context.strokeStyle = PALETTE.brass;
      context.lineWidth = 2;
      context.strokeRect(341, 629, 598, 34);
      text(state.moment, 640, 652, 18, PALETTE.brass, 'center', FONT);
      context.restore();
    }
  }

  function trayValueOf(state) {
    const run = state.run;
    if (run.tray.length < SALE.minLetters) return 0;
    let sum = 0;
    for (const ch of run.tray) sum += run.board[ch].price;
    const premium = 1 + SALE.premiumPerExtraLetter * (run.tray.length - SALE.minLetters);
    const broker = state.perk === 'BROKER’S EYE' ? 1 + SALE.brokerBonus : 1;
    return Math.round(sum * premium * broker * 100) / 100;
  }

  function wordListed(word) {
    return LISTED.has(word);
  }

  function drawTitle(state, best, runs) {
    text('WORD MARKET', 640, 150, 72, PALETTE.brass, 'center', FONT);
    text('26 LETTERS · 3 TRADING DAYS · 120 LISTED WORDS — BUY LOW, SPELL IT, SELL IT HIGH', 640, 196, 16, PALETTE.text, 'center');
    text('The Letter Exchange — every letter is a stock, every word is a sale.', 640, 222, 14, PALETTE.muted, 'center');
    panel(24, 260, 380, 190);
    text('TRADER’S RECORD', 40, 292, 15, PALETTE.brass, 'left');
    context.fillStyle = PALETTE.brass;
    context.fillRect(40, 302, 348, 2);
    text(`BEST NET WORTH  ${money(best)}`, 40, 340, 18, PALETTE.text, 'left');
    text(`RUNS  ${runs}  ·  WORDS SOLD  ${state.run ? state.run.wordsSold : 0}`, 40, 372, 14, PALETTE.paperDim, 'left');
    text(best > 0 ? 'BEST GRADE  S — MARKET TYCOON' : 'BEST GRADE  —  (no run yet)', 40, 400, 14, PALETTE.paperDim, 'left');
    text('The exchange keeps every ledger.', 40, 428, 12, PALETTE.muted, 'left');
    panel(876, 260, 380, 190);
    text('HOW TO PLAY', 892, 292, 15, PALETTE.brass, 'left');
    context.fillStyle = PALETTE.brass;
    context.fillRect(892, 302, 348, 2);
    const how = [
      '1 · Click a letter to buy one share.',
      '2 · Click a holding (or type) to tray it.',
      '3 · Sell listed words when prices',
      '     are high — longer words pay more.',
      '4 · News moves prices: vowels crash,',
      '     rare letters rally. Read the wire.',
    ];
    let y = 330;
    for (const line of how) {
      text(line, 892, y, 14, PALETTE.paperDim, 'left');
      y += 22;
    }
    const b = startButton();
    button(b.x, b.y, b.w, b.h, 'OPEN THE MARKET', 'SPACE or CLICK', true, true);
    text('A run is 3 days of 90 seconds. The bell never waits.', 640, 566, 13, PALETTE.muted, 'center');
    text('TODAY’S FLOOR OPENS AT:  E $1.00 · A $2.00 · Q $12.00 · Z $12.00 — rare letters cost more, and pay more.', 640, 620, 13, PALETTE.paperDim, 'center');
    text('120 words are listed — TRADE, PRICE, STOCK, MARKET, GOLD, PROFIT and more.', 640, 646, 13, PALETTE.muted, 'center');
  }

  function drawOver(state, best) {
    const run = state.run;
    if (!run) return;
    const worth = netWorthOf(run);
    text('MARKET CLOSED!', 640, 108, 56, PALETTE.brass, 'center', FONT);
    const grade = gradeLabel(worth);
    text(`GRADE ${grade.grade} — ${grade.label}`, 640, 146, 18, PALETTE.green, 'center');
    panel(330, 170, 620, 250);
    text('THE FINAL LEDGER', 350, 202, 15, PALETTE.brass, 'left');
    context.fillStyle = PALETTE.brass;
    context.fillRect(350, 212, 580, 2);
    const startCapital = state.perk === 'SEED CAPITAL' ? 125 : MARKET.startCapital;
    const rows = [
      ['Cash in hand', money(run.capital), `+${money(run.capital)}`, PALETTE.green],
      ['Holdings value', money(worth - run.capital), worth - run.capital > 0 ? `+${money(worth - run.capital)}` : '—', worth - run.capital > 0 ? PALETTE.green : PALETTE.muted],
      ['Words sold', `${run.wordsSold}`, '—', PALETTE.muted],
      ['Best trade', run.bestTrade ? `${run.bestTrade.word} +${money(run.bestTrade.value)}` : '—', run.bestTrade ? `+${money(run.bestTrade.value)}` : '—', run.bestTrade ? PALETTE.green : PALETTE.muted],
      ['Started with', money(startCapital), '—', PALETTE.muted],
    ];
    let y = 240;
    for (const [label, value, points, color] of rows) {
      text(label, 350, y, 16, PALETTE.text, 'left');
      text(value, 700, y, 16, PALETTE.paperDim, 'center');
      text(points, 910, y, 16, color, 'right');
      y += 30;
    }
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(350, y - 4, 580, 1);
    text('NET WORTH', 350, y + 22, 20, PALETTE.brass, 'left');
    text(money(worth), 910, y + 22, 24, PALETTE.brass, 'right', FONT);
    text(worth >= best ? 'NEW BEST!' : `BEST ${money(best)}`, 640, y + 22, 14, worth >= best ? PALETTE.green : PALETTE.muted, 'center');
    const days = run.daySummaries.map((d) => `DAY ${d.day} ${money(d.worth)}`).join('  ·  ');
    text(`DAY BY DAY:  ${days}`, 640, 446, 13, PALETTE.paperDim, 'center');
    text('CHOOSE A PERK FOR YOUR NEXT RUN', 640, 500, 15, PALETTE.brass, 'center');
    text('Click a card, or press 1 / 2 / 3 — the market opens at once.', 640, 524, 12, PALETTE.muted, 'center');
    drawPerkCards();
  }

  function drawPerkCards() {
    for (const card of perkCards()) {
      context.fillStyle = '#2f3a4d';
      context.fillRect(card.x, card.y, card.w, card.h);
      context.strokeStyle = PALETTE.brassDim;
      context.lineWidth = 2;
      context.strokeRect(card.x + 1, card.y + 1, card.w - 2, card.h - 2);
      text(card.perk.name, card.x + card.w / 2, card.y + 36, 20, PALETTE.brass, 'center', FONT);
      context.font = `13px ${FONT_UI}`;
      const lines = wrapText(context, card.perk.text, card.w - 28);
      let yy = card.y + 66;
      for (const line of lines) {
        text(line, card.x + card.w / 2, yy, 13, PALETTE.paperDim, 'center');
        yy += 18;
      }
      text(`PRESS ${card.index + 1}`, card.x + card.w / 2, card.y + card.h - 12, 11, PALETTE.muted, 'center');
    }
  }

  function drawBottomBar() {
    context.fillStyle = PALETTE.ink;
    context.fillRect(0, 664, FIELD.width, 56);
    context.fillStyle = PALETTE.brass;
    context.fillRect(0, 664, FIELD.width, 2);
    text('CLICK a letter to buy · CLICK a holding (or TYPE) to tray it · ENTER sell · BACKSPACE undo · C clear tray · P pause', 640, 700, 14, PALETTE.muted, 'center');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(14,26,18,0.78)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', 640, 340, 56, PALETTE.brass, 'center', FONT);
    text('Press P or SPACE to keep trading.', 640, 386, 16, PALETTE.text, 'center');
  }

  function draw(state, screen, best, runs) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackdrop(state);
    drawTopBar(state, screen, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best, runs);
    else if (screen === SCREEN_PLAY) drawPlay(state);
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_PAUSED) {
      drawPlay(state);
      drawPaused();
    }
    if (screen !== SCREEN_TITLE) drawBottomBar();
  }

  return { draw, toLogical, locateAction };
}

import { LISTED_WORDS } from './words.js';

/** The listed words as a set, for the sell check. */
const LISTED = new Set(LISTED_WORDS);

/** The grade a final net worth earns. */
function gradeLabel(worth) {
  for (const g of GRADES) if (worth >= g.min) return g;
  return GRADES[GRADES.length - 1];
}
