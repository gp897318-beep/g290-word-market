// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the price walk and the news. ?shot=start|play|play2|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, RUNS_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './state.js';
import {
  ACTION_BACKSPACE, ACTION_CLEAR, ACTION_CONFIRM, ACTION_PAUSE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readNumber(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveNumber(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game = {
    state: scene.screen,
    get score() { return world.state.run ? world.netWorth() : 0; },
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, readNumber(RUNS_KEY));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readNumber(BEST_KEY);
  let runs = readNumber(RUNS_KEY);
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startRun() {
    world.startRun();
    screen = SCREEN_PLAY;
    announce('The market is open. Buy low, spell a listed word, sell high.');
  }

  function endRun() {
    screen = SCREEN_OVER;
    runs += 1;
    saveNumber(RUNS_KEY, runs);
    const worth = world.netWorth();
    if (worth > best) {
      best = worth;
      saveNumber(BEST_KEY, best);
    }
    announce(`Market closed. Net worth $${worth.toFixed(2)}. Best $${best.toFixed(2)}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      const point = renderer.toLogical(click.x, click.y);
      const action = renderer.locateAction(world.state, screen, point.x, point.y);
      if (!action) continue;
      if (action.kind === 'start' && screen === SCREEN_TITLE) startRun();
      else if (action.kind === 'perk' && screen === SCREEN_OVER) world.choosePerk(action.index);
      else if (screen === SCREEN_PLAY) {
        if (action.kind === 'buy') world.buyLetter(action.letter);
        else if (action.kind === 'tray') world.trayLetter(action.letter);
        else if (action.kind === 'untray') world.untrayLetter();
        else if (action.kind === 'sell') world.sellWord();
        else if (action.kind === 'clear') world.clearTray();
      }
    }
  }

  function handleKeys() {
    const actions = input.takeActions();
    const letters = input.takeLetters();
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) startRun();
    else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startRun();
      else if (letters === '1' || letters === '2' || letters === '3') world.choosePerk(Number(letters) - 1);
    } else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        for (const ch of letters) world.trayLetter(ch);
        if (actions & ACTION_CONFIRM) world.sellWord();
        if (actions & ACTION_BACKSPACE) world.untrayLetter();
        if (actions & ACTION_CLEAR) world.clearTray();
      }
    } else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    world.step(STEP, false);
    if (world.state.screen === 'over') endRun();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClicks();
    handleKeys();
    while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      step();
      accumulator -= STEP;
    }
    if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(world.state, screen, best, runs);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for the screenshot tool's playtest: the screen name, the net worth, and a way
  // to jump to the end screen so the final ledger is exercised too.
  window.__game = {
    get state() { return screen; },
    get score() { return world.state.run ? world.netWorth() : 0; },
    debugEnd() {
      if (world.state.run && screen === SCREEN_PLAY) {
        world.state.run.dayTimeLeft = 0;
        world.state.screen = 'over';
        endRun();
      }
    },
  };

  announce('Word Market. Press Space or click to open the market.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
