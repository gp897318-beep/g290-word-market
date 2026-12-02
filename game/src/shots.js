// The screenshot scenes behind ?shot=start|play|play2|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a scripted trader
// (buy the letters of a listed word, tray them, sell when dear), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { NEWS } from './words.js';
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;

/** Buy one share of each letter of `word`, then tray them in order. */
function buyAndTray(world, word) {
  for (const ch of word) {
    world.buyLetter(ch);
    world.trayLetter(ch);
  }
}

/** Step the world forward for `seconds` of game time. */
function stepFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, false);
}

/** Sell the tray's word, then let the market tick a little. */
function sellAndSettle(world) {
  world.sellWord();
  stepFor(world, 0.4);
}

/**
 * Set `world` to the named scene (start, play, play2 or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'play2' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.startRun();
  if (name === 'play') {
    // Day 1 mid-morning: TRADE bought and trayed at a live sale value, vowels crashing
    // on the wire, prices ticking.
    stepFor(world, 9);
    buyAndTray(world, 'TRADE');
    stepFor(world, 0.4);
    return { screen: SCREEN_PLAY, best: world.state.run.capital };
  }
  if (name === 'play2') {
    // Day 2 under pressure: TRADE sold for a profit, PRICE bought and half trayed, a
    // rally on the wire, the closing bell 18 seconds away.
    stepFor(world, 9);
    buyAndTray(world, 'TRADE');
    sellAndSettle(world);
    stepFor(world, 5);
    world.state.run.dayTimeLeft = 88;
    world.state.run.day = 2;
    const rally = NEWS.find((n) => n.headline === 'RALLY: R · S · T!');
    world.applyNews(rally);
    buyAndTray(world, 'PRICE');
    world.untrayLetter();
    world.state.run.dayTimeLeft = 18;
    stepFor(world, 0.3);
    return { screen: SCREEN_PLAY, best: world.state.run.capital };
  }
  // end: trade through all three days — three words a day, sold dear — to the final ledger.
  const plan = ['TRADE', 'PRICE', 'GOLD', 'STOCK'];
  for (let day = 0; day < 3; day += 1) {
    if (world.state.screen !== 'play') break;
    stepFor(world, 9);
    for (const word of plan) {
      buyAndTray(world, word);
      sellAndSettle(world);
    }
    // Run the day clock out so the bell rings and the next day opens.
    world.state.run.dayTimeLeft = 0.05;
    stepFor(world, 0.2);
  }
  for (let i = 0; i < 3 / STEP && world.state.screen === 'play'; i += 1) world.step(STEP, false);
  const worth = world.state.run ? world.netWorth() : 0;
  return { screen: world.state.screen === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: worth };
}
