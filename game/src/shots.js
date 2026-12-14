// Screenshot scenes (?shot=cover|waiting|catch|shop&seed=N). Each one puts the real
// state machine into a genuine mid-game moment — real catches in the creel, a real
// fight on the line, the real stall panel — then lets it settle for a few steps.
import { FIELD, SPECIES } from './config.js';
import { makeCatch } from './fish.js';
import { createRandom } from './random.js';

const DT = 1 / 60;

function settle(world, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    world.update(DT);
    world.state.events.length = 0;
  }
}

function catchOf(random, speciesId, clockMinute, kg, value) {
  const species = SPECIES.find((s) => s.id === speciesId);
  const caught = makeCatch(random, species, {
    spotIndex: 0, bucket: 'dusk', baitId: 'glow', depth: 120, distance: 0.6, clockMinute,
  });
  if (kg) caught.kg = kg;
  if (value) caught.value = value;
  caught.lengthCm = Math.round(14 + Math.cbrt(caught.kg) * 26);
  return caught;
}

function fillCreel(state, random, entries) {
  state.creel = entries.map(([id, minute, kg, value]) => catchOf(random, id, minute, kg, value));
  state.stats.caught = state.creel.length;
  state.dayStats.caught = state.creel.length;
  state.bestCatch = [...state.creel].sort((a, b) => b.value - a.value)[0];
  state.dayStats.best = state.bestCatch;
}

/** Stage the named scene on a fresh world; returns nothing, paints via the renderer. */
export function stageShot(name, world, seed) {
  const s = world.state;
  const random = createRandom(seed * 31 + 7);
  s.frozenClock = true;

  if (name === 'waiting') {
    // Dawn at the pier: bobber out, a glasswing perch nosing the worm, first nibble.
    s.clockMinute = 438;
    s.coins = 64;
    s.earnedToday = 38;
    s.baitIndex = 1;
    s.depth = 112;
    fillCreel(s, random, [['dace', 402, 0.62, 22], ['sprat', 421, 0.31, 9]]);
    settle(world, 2.2);
    const perch = catchOf(random, 'perch', 438, 1.15, 64);
    world.stageWaitingCast(828, perch);
    const visitor = s.ambientFish[0];
    visitor.x = 742;
    visitor.y = FIELD.waterY + s.depth + 16;
    settle(world, 0.45);
    s.wait.stage = 'nibble';
    s.wait.t = 5;
    s.bobber.dip = 0.6;
    s.message = { text: 'Nibbles… wait for the big dip and the !', t: 99 };
    return;
  }

  if (name === 'catch') {
    // Late afternoon: a glasswing perch just landed and counted in the creel.
    s.clockMinute = 1005;
    s.coins = 132;
    s.earnedToday = 168;
    s.baitIndex = 1;
    s.depth = 120;
    fillCreel(s, random, [['dace', 640, 0.71, 25], ['whisker', 855, 1.9, 88]]);
    settle(world, 1.6);
    const perch = catchOf(random, 'perch', 1005, 1.42, 79);
    s.creel.push(perch);
    s.lastCatch = perch;
    s.lastCatchCount = s.creel.length;
    s.phase = 'caught';
    return;
  }

  if (name === 'shop') {
    // Lantern night at the stall: the creel log shows what the day was worth.
    s.clockMinute = 1148;
    s.coins = 243;
    s.earnedToday = 286;
    s.baitIndex = 2;
    s.rodTier = 1;
    fillCreel(s, random, [
      ['dace', 612, 0.58, 20], ['perch', 745, 1.05, 57], ['koi', 968, 2.1, 214],
      ['sprat', 1012, 0.27, 8], ['eel', 1096, 1.3, 121], ['whisker', 1122, 2.4, 109],
    ]);
    settle(world, 1.8);
    world.openShop('log');
    s.events.length = 0;
    return;
  }

  // Cover: dusk, glow lure out, an ember koi on the line and about to surge.
  s.clockMinute = 1108;
  s.coins = 186;
  s.earnedToday = 214;
  s.baitIndex = 2;
  s.depth = 132;
  fillCreel(s, random, [
    ['dace', 655, 0.66, 23], ['perch', 820, 1.2, 66], ['sprat', 905, 0.3, 8],
    ['eel', 1044, 1.05, 97], ['whisker', 1071, 2.2, 101],
  ]);
  settle(world, 2.4);
  const koi = catchOf(random, 'koi', 1108, 2.65, 268);
  world.stageFight(koi, 0.38, 0.58, 985);
  s.reeling = true;
  const fishX = world.fightFishX();
  world.splash(fishX, true);
  s.ripples.push({ x: fishX, t: 0.5, life: 1.5, max: 64 });
  settle(world, 0.22);
  s.fight.tension = 0.58;
  s.fight.surgeStage = 'warn';
  s.message = { text: 'Ember Koi on the line — hold to reel, let go when it surges!', t: 99 };
  s.events.length = 0;
}
