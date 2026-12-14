// Headless logic check (?selftest=1): plays the real state machine with a simple
// autopilot — charge, cast, wait for the bite, hook, fight the tension, land, sell,
// buy, change spot, end the day — and reports PASS/FAIL lines. No rendering involved.
import { SPECIES } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { rollCatch } from './fish.js';
import { creelWorth } from './economy.js';

const DT = 1 / 60;

function step(world, seconds, eachStep) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    if (eachStep) eachStep(world.state);
    world.update(DT);
    world.state.events.length = 0;
  }
}

export function runSelfTest() {
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  const world = createWorld(createRandom(7));
  const s = world.state;

  // Cast: hold to charge into the sweet zone, release, bobber lands and waits.
  world.press();
  step(world, 0.95);
  check('charging builds power', s.phase === 'charging' && s.charge > 0.7);
  world.release();
  step(world, 3);
  check('cast lands and waits for a bite', s.phase === 'waiting' && s.bobber.x > 500);

  // Wait for the bite, then hook inside the window.
  let guard = 0;
  while (s.phase === 'waiting' && !(s.wait && s.wait.stage === 'bite') && guard < 60 * 30) {
    world.update(DT);
    guard += 1;
  }
  check('a bite eventually comes', s.phase === 'waiting' && s.wait.stage === 'bite');
  world.press();
  check('hooking starts the fight', s.phase === 'fighting');

  // Fight: reel when tension is safe, release through surges.
  guard = 0;
  while (s.phase === 'fighting' && guard < 60 * 90) {
    s.reeling = s.fight.tension < 0.6 && s.fight.surgeStage !== 'surge';
    world.update(DT);
    guard += 1;
  }
  check('autopilot lands the fish', s.phase === 'caught' && s.creel.length === 1);
  check('catch is counted with a value', s.lastCatchCount === 1 && s.lastCatch.value > 0);
  world.press();
  check('dismissing the card returns to idle', s.phase === 'idle');

  // Economy: sell the creel, buy worms, change spot and depth.
  const coinsBefore = s.coins;
  const worth = creelWorth(s);
  world.openShop('log');
  const earned = world.shopSell();
  check('selling pays the creel worth', earned === worth && s.coins === coinsBefore + worth && s.creel.length === 0);
  const wormsBefore = s.baitStock.worm;
  check('buying worms works', world.shopBuyBait('worm') && s.baitStock.worm === wormsBefore + 5);
  world.closeShop();
  world.setSpot(2);
  check('spot change clamps depth', s.spotIndex === 2 && s.depth >= 110);
  world.adjustDepth(40);
  check('depth adjusts within the spot', s.depth === 150);

  // Species rolls respect context: glow lure at night should find shining fish.
  const rng = createRandom(99);
  let shining = 0;
  for (let i = 0; i < 600; i += 1) {
    const c = rollCatch(rng, { spotIndex: 0, bucket: 'night', baitId: 'glow', depth: 130, distance: 0.65, clockMinute: 1200 });
    if (c.speciesId === 'golden' || c.speciesId === 'eel') shining += 1;
  }
  check('night + glow lure attracts shining species', shining > 60);
  check('catalogue has 9 species', SPECIES.length === 9);

  // Day end: clock runs out while idle, summary appears, next day starts fresh.
  s.clockMinute = 1259.9;
  step(world, 1);
  check('day ends with a summary', s.phase === 'dayend' && s.daySummary !== null);
  world.press();
  check('next day resets the clock', s.phase === 'idle' && s.day === 2 && s.clockMinute === 360);

  const failed = lines.filter((l) => l.startsWith('FAIL')).length;
  lines.push(failed === 0 ? 'SELFTEST OK' : `SELFTEST ${failed} FAILURES`);
  return lines;
}
