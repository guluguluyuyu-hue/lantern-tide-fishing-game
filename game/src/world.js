// The whole fishing day as a state machine: aim, charge, cast, wait, nibble, bite,
// hook, fight the tension, land the catch, sell it at the stall. Rendering and sound
// only read this state and drain its event queue; the self-test drives it headlessly.
import { BAITS, CREEL_CAPACITY, DAY, FIELD, RODS, SPOTS, START_COINS } from './config.js';
import { rollCatch, spawnAmbientFish, timeBucket, updateAmbientFish } from './fish.js';
import { baitAvailable, buyBait, buyRod, consumeBait, creelFull, recordCatch, sellCreel } from './economy.js';

export const CAST_GRAVITY = 920;
export const ROD_HAND = { x: 318, y: 348 };
export const ROD_LENGTH = 158;

/** Where the rod tip sits for a given aim — the cast launches from here. */
export function rodTip(angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: ROD_HAND.x + Math.cos(a) * ROD_LENGTH, y: ROD_HAND.y - Math.sin(a) * ROD_LENGTH };
}

/** Launch velocity for a charge/angle/rod, shared by the cast and its trajectory preview. */
export function launchVelocity(charge, angleDeg, rodTier) {
  const sweet = charge >= 0.74 && charge <= 0.94;
  const power = Math.min(charge, 1) * (sweet ? 1.07 : charge > 1 ? 0.92 : 1);
  const speed = (330 + power * 640) * RODS[rodTier].castPower;
  const a = (angleDeg * Math.PI) / 180;
  return { vx: Math.cos(a) * speed, vy: -Math.sin(a) * speed, sweet };
}

export function createWorld(random) {
  const state = {
    phase: 'idle', // idle | charging | flying | waiting | fighting | caught | dayend
    clockMinute: DAY.startMinute, day: 1, elapsed: 0,
    coins: START_COINS, earnedToday: 0, earnedAllTime: 0,
    spotIndex: 0, baitIndex: 0, rodTier: 0,
    baitStock: { worm: 6, glow: 1 },
    creel: [], bestCatch: null, lastCatch: null, lastCatchCount: 0,
    aimAngle: 42, depth: 90, charge: 0, reeling: false,
    bobber: null, wait: null, fight: null, pendingCatch: null,
    ambientFish: [], particles: [], ripples: [], floaters: [],
    message: null, events: [],
    shopOpen: false, shopTab: 'log', paused: false, frozenClock: false,
    pendingDayEnd: false, daySummary: null,
    stats: { casts: 0, hooked: 0, caught: 0, escaped: 0, snapped: 0 },
    dayStats: { caught: 0, best: null },
  };

  function emit(name, arg) { state.events.push({ name, arg }); }
  function say(text, seconds = 2.6) { state.message = { text, t: seconds }; }
  function floater(x, y, text, color = '#ffe9a8') {
    state.floaters.push({ x, y, text, color, t: 0, life: 1.6 });
  }
  function splash(x, big = false) {
    const n = big ? 34 : 16;
    for (let i = 0; i < n; i += 1) {
      state.particles.push({
        x: x + random.range(-6, 6), y: FIELD.waterY - 2,
        vx: random.range(-70, 70), vy: random.range(-190, -60) * (big ? 1.35 : 1),
        t: 0, life: random.range(0.35, 0.8), size: random.range(1.6, 3.6),
        color: 'rgba(220,242,250,0.9)', gravity: 620,
      });
    }
    state.ripples.push({ x, t: 0, life: 1.5, max: big ? 74 : 46 });
    emit('splash', big);
  }
  function context(distance = 0.5) {
    return {
      spotIndex: state.spotIndex, bucket: timeBucket(state.clockMinute),
      baitId: BAITS[state.baitIndex].id, depth: state.depth,
      distance, clockMinute: state.clockMinute,
    };
  }
  function baitPoint() {
    if (!state.bobber || state.phase !== 'waiting') return null;
    return { x: state.bobber.x, y: FIELD.waterY + state.depth };
  }
  function clearInterested() {
    for (const f of state.ambientFish) f.interested = false;
  }

  function refillAmbient() {
    while (state.ambientFish.length < 5) {
      state.ambientFish.push(spawnAmbientFish(random, state.spotIndex, timeBucket(state.clockMinute)));
    }
  }
  refillAmbient();

  // ---- choices the player makes between casts -------------------------------------------
  function setSpot(index) {
    if (state.phase !== 'idle' || index === state.spotIndex) return;
    state.spotIndex = index;
    const [lo, hi] = SPOTS[index].depthRange;
    state.depth = Math.max(lo, Math.min(hi, state.depth));
    state.ambientFish = [];
    refillAmbient();
    say(`${SPOTS[index].name} — ${SPOTS[index].blurb}`, 3.4);
    emit('ui');
  }
  function setBait(index) {
    if (state.phase !== 'idle') return;
    const bait = BAITS[index];
    if (!baitAvailable(state, bait.id)) {
      say(`No ${bait.name} left — buy more at the stall (Tab).`);
      emit('denied');
      return;
    }
    state.baitIndex = index;
    say(`${bait.name}: ${bait.blurb}`, 2.8);
    emit('ui');
  }
  function adjustDepth(delta) {
    if (state.phase !== 'idle') return;
    const [lo, hi] = SPOTS[state.spotIndex].depthRange;
    state.depth = Math.max(lo, Math.min(hi, state.depth + delta));
  }
  function setAim(angleDeg) {
    if (state.phase === 'idle' || state.phase === 'charging') {
      state.aimAngle = Math.max(16, Math.min(64, angleDeg));
    }
  }

  // ---- cast, wait, bite ------------------------------------------------------------------
  function startCharge() {
    if (creelFull(state)) {
      say(`Creel full (${CREEL_CAPACITY}) — sell at the stall first (Tab).`);
      emit('denied');
      return;
    }
    if (!baitAvailable(state, BAITS[state.baitIndex].id)) { setBait(0); }
    state.phase = 'charging';
    state.charge = 0;
  }
  function releaseCast() {
    const jitter = state.charge > 1 ? random.range(-4.5, 4.5) : 0;
    const tip = rodTip(state.aimAngle);
    const v = launchVelocity(state.charge, state.aimAngle + jitter, state.rodTier);
    state.bobber = { x: tip.x, y: tip.y, vx: v.vx, vy: v.vy, dip: 0, settle: 0 };
    state.phase = 'flying';
    state.stats.casts += 1;
    if (v.sweet) floater(tip.x + 30, tip.y - 26, 'Sweet cast!', '#ffd97a');
    emit('cast');
  }
  function landBobber() {
    const b = state.bobber;
    b.x = Math.max(402, Math.min(1244, b.x));
    b.y = FIELD.waterY;
    b.vx = 0; b.vy = 0;
    splash(b.x, false);
    const distance = (b.x - 402) / (1244 - 402);
    state.pendingCatch = rollCatch(random, context(distance));
    const bait = BAITS[state.baitIndex];
    const waitSeconds = random.range(3.2, 8.2) * bait.biteSpeed;
    state.wait = {
      stage: 'waiting', t: waitSeconds, nibblesLeft: random.int(1, 3),
      biteWindow: Math.max(0.55, 1.0 - state.pendingCatch.rarity * 0.075),
      distance,
    };
    state.phase = 'waiting';
    // The fish that will bite swims in to inspect the bait.
    clearInterested();
    const visitor = state.ambientFish[0];
    const species = state.pendingCatch;
    visitor.species = {
      ...visitor.species, id: species.speciesId, name: species.name, pattern: species.pattern,
      body: species.colors.body, belly: species.colors.belly, fin: species.colors.fin,
      accent: species.colors.accent, rarity: species.rarity,
    };
    visitor.size = 0.6 + Math.cbrt(species.kg) * 0.55;
    visitor.interested = true;
  }
  function endWait(message, outcome) {
    clearInterested();
    if (outcome) consumeBait(state, BAITS[state.baitIndex].id, outcome);
    state.phase = 'idle';
    state.bobber = null;
    state.wait = null;
    state.pendingCatch = null;
    if (message) say(message);
    maybeDayEnd();
  }
  function pressWhileWaiting() {
    const w = state.wait;
    if (w.stage === 'bite') { hookFish(); return; }
    if (w.stage === 'nibble') {
      emit('escape');
      endWait('Too soon — you snatched it away and scared it off.', 'stolen');
      return;
    }
    endWait('Reeled in. The bay keeps its secrets a little longer.', null);
    emit('ui');
  }
  function updateWait(dt) {
    const w = state.wait;
    const b = state.bobber;
    b.settle += dt;
    b.dip = Math.max(0, b.dip - dt * 3.2);
    w.t -= dt;
    if (w.stage === 'waiting' && w.t <= 0) {
      w.stage = 'nibble';
      w.t = 0.3;
      b.dip = 0.55;
      splash(b.x, false);
      emit('nibble');
    } else if (w.stage === 'nibble' && w.t <= 0) {
      w.nibblesLeft -= 1;
      if (w.nibblesLeft > 0) {
        w.stage = 'waiting';
        w.t = random.range(0.55, 1.25);
      } else {
        w.stage = 'bite';
        w.t = w.biteWindow;
        b.dip = 1;
        splash(b.x, true);
        floater(b.x, FIELD.waterY - 64, '!', '#ffd94e');
        emit('bite');
      }
    } else if (w.stage === 'bite' && w.t <= 0) {
      emit('escape');
      endWait('It took the bait and left. Watch for the big dip!', 'stolen');
    }
  }

  // ---- the fight: hold to reel, release through the surge --------------------------------
  function hookFish() {
    const caught = state.pendingCatch;
    consumeBait(state, BAITS[state.baitIndex].id, 'hooked');
    clearInterested();
    state.stats.hooked += 1;
    state.fight = {
      catch: caught,
      distance: 0.34 + state.wait.distance * 0.6,
      startX: state.bobber.x,
      tension: 0.3, stamina: 0.55 + caught.fight * 0.5,
      surgeStage: 'calm', surgeT: random.range(1.2, 2.4),
      snapT: 0, leapT: 0, nextLeap: random.range(1.6, 3.2), creakT: 0,
      fishY: FIELD.waterY + state.depth, wobble: random.range(0, 6),
    };
    state.phase = 'fighting';
    state.wait = null;
    splash(state.bobber.x, true);
    say(`Hooked! Hold to reel — let go when it surges.`, 2.4);
    emit('hook');
  }
  function fightFishX() {
    const f = state.fight;
    return FIELD.pierEdgeX + 26 + f.distance * (f.startX - FIELD.pierEdgeX - 26);
  }
  function updateFight(dt) {
    const f = state.fight;
    const rod = RODS[state.rodTier];
    const strength = f.catch.fight * (0.55 + f.stamina * 0.45);
    f.wobble += dt * 6;

    // Surge cycle: calm, a visible warning shake, then the pull.
    f.surgeT -= dt;
    if (f.surgeT <= 0) {
      if (f.surgeStage === 'calm') { f.surgeStage = 'warn'; f.surgeT = 0.55; }
      else if (f.surgeStage === 'warn') { f.surgeStage = 'surge'; f.surgeT = random.range(0.85, 1.45); }
      else { f.surgeStage = 'calm'; f.surgeT = random.range(1.5, 3.1) / (0.7 + strength * 0.3); }
    }
    const surging = f.surgeStage === 'surge';

    if (state.reeling) {
      const reel = rod.reelRate * (surging ? 0.22 : 1) * (1.18 - strength * 0.16);
      f.distance -= reel * dt;
      const strain = (surging ? 1.55 : 0.42) * (0.55 + strength * 0.5) / rod.tensionCap;
      f.tension += strain * dt;
      if (f.tension > 0.22 && f.tension < 0.85) f.stamina = Math.max(0, f.stamina - dt * 0.055);
      emit('reel', f.tension);
    } else {
      f.tension -= 0.62 * dt;
      f.distance += (surging ? 0.085 * strength : 0.011) * dt;
      f.stamina = Math.min(1.4, f.stamina + dt * 0.012);
    }
    if (surging && !state.reeling) f.tension += 0.1 * dt;
    f.tension = Math.max(0, Math.min(1.12, f.tension));

    if (f.tension >= 1) {
      f.snapT += dt;
      f.creakT -= dt;
      if (f.creakT <= 0) { emit('creak'); f.creakT = 0.16; }
      if (f.snapT > 0.32) { snapLine(); return; }
    } else {
      f.snapT = Math.max(0, f.snapT - dt * 2);
    }

    // Fish depth: deep when far, rising and leaping as it nears the pier.
    const targetY = FIELD.waterY + 26 + f.distance * (state.depth + 40);
    f.fishY += (targetY - f.fishY) * Math.min(1, dt * 2.2);
    f.nextLeap -= dt;
    if (f.leapT > 0) f.leapT -= dt;
    else if (f.distance < 0.42 && f.nextLeap <= 0) {
      f.leapT = 0.62;
      f.nextLeap = random.range(1.8, 3.6);
      splash(fightFishX(), true);
    }

    if (f.distance <= 0.035) landCatch();
    else if (f.distance >= 1.04) {
      state.stats.escaped += 1;
      emit('escape');
      endFight(`The ${f.catch.name} tore free at the last moment.`);
    }
  }
  function endFight(message) {
    state.phase = 'idle';
    state.fight = null;
    state.bobber = null;
    state.pendingCatch = null;
    state.reeling = false;
    if (message) say(message, 3.2);
    maybeDayEnd();
  }
  function snapLine() {
    state.stats.snapped += 1;
    consumeBait(state, BAITS[state.baitIndex].id, 'snapped');
    emit('snap');
    splash(fightFishX(), true);
    endFight('The line snapped! Ease off before the tension maxes out.');
  }
  function landCatch() {
    const caught = state.fight.catch;
    state.lastCatch = caught;
    state.lastCatchCount = recordCatch(state, caught);
    state.dayStats.caught += 1;
    if (!state.dayStats.best || caught.value > state.dayStats.best.value) state.dayStats.best = caught;
    state.phase = 'caught';
    state.fight = null;
    state.bobber = null;
    state.pendingCatch = null;
    state.reeling = false;
    splash(FIELD.pierEdgeX + 18, true);
    emit('caught', caught.rarity);
  }

  // ---- day clock --------------------------------------------------------------------------
  function maybeDayEnd() {
    if (state.pendingDayEnd && (state.phase === 'idle')) endDay();
  }
  function endDay() {
    const stallPaid = sellCreel(state); // the stall buys whatever is left at close
    state.daySummary = {
      day: state.day, earned: state.earnedToday, stallPaid,
      caught: state.dayStats.caught, best: state.dayStats.best,
      goalMet: state.earnedToday >= DAY.goalCoins, coins: state.coins,
    };
    state.phase = 'dayend';
    state.pendingDayEnd = false;
    emit('dayEnd');
  }
  function nextDay() {
    state.day += 1;
    state.clockMinute = DAY.startMinute;
    state.earnedToday = 0;
    state.dayStats = { caught: 0, best: null };
    state.daySummary = null;
    state.phase = 'idle';
    state.ambientFish = [];
    refillAmbient();
    say(`Day ${state.day}. The lanterns are lit again by dusk — earn ${DAY.goalCoins} coins today.`, 3.6);
  }
  function updateClock(dt) {
    if (state.frozenClock || state.shopOpen || state.paused || state.phase === 'dayend') return;
    state.clockMinute += dt * ((DAY.endMinute - DAY.startMinute) / DAY.realSeconds);
    if (state.clockMinute >= DAY.endMinute) {
      state.clockMinute = DAY.endMinute;
      if (state.phase === 'idle') endDay();
      else state.pendingDayEnd = true;
    }
  }

  // ---- shop --------------------------------------------------------------------------------
  function openShop(tab = 'log') {
    if (state.phase === 'fighting' || state.phase === 'charging') return;
    state.shopOpen = true;
    state.shopTab = tab;
    emit('ui');
  }
  function closeShop() { state.shopOpen = false; emit('ui'); }
  function shopSell() {
    const earned = sellCreel(state);
    if (earned > 0) { say(`Sold the creel for ${earned} coins.`); emit('coin'); }
    else { say('The creel is empty — the stall shrugs.'); emit('denied'); }
    return earned;
  }
  function shopBuyBait(baitId) {
    if (buyBait(state, baitId)) { say(`Bought ${BAITS.find((b) => b.id === baitId).name}.`); emit('buy'); return true; }
    say('Not enough coins for that.'); emit('denied'); return false;
  }
  function shopBuyRod() {
    if (buyRod(state)) { say(`${RODS[state.rodTier].name} — feel that drag.`); emit('buy'); return true; }
    say('Not enough coins for that rod yet.'); emit('denied'); return false;
  }

  // ---- the one press/release pair (Space or mouse) -----------------------------------------
  function press() {
    if (state.shopOpen || state.paused) return;
    if (state.phase === 'idle') startCharge();
    else if (state.phase === 'waiting') pressWhileWaiting();
    else if (state.phase === 'fighting') state.reeling = true;
    else if (state.phase === 'caught') { state.phase = 'idle'; maybeDayEnd(); }
    else if (state.phase === 'dayend') nextDay();
  }
  function release() {
    if (state.phase === 'charging') releaseCast();
    if (state.phase === 'fighting') state.reeling = false;
  }

  function update(dt) {
    state.elapsed += dt;
    if (state.message) {
      state.message.t -= dt;
      if (state.message.t <= 0) state.message = null;
    }
    for (const p of state.particles) {
      p.t += dt;
      p.vy += (p.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    state.particles = state.particles.filter((p) => p.t < p.life);
    for (const r of state.ripples) r.t += dt;
    state.ripples = state.ripples.filter((r) => r.t < r.life);
    for (const f of state.floaters) { f.t += dt; f.y -= 26 * dt; }
    state.floaters = state.floaters.filter((f) => f.t < f.life);

    if (!state.paused && !state.shopOpen) {
      updateClock(dt);
      updateAmbientFish(state.ambientFish, dt, baitPoint());
      if (state.phase === 'charging') state.charge = Math.min(1.15, state.charge + dt / 1.15);
      else if (state.phase === 'flying') {
        const b = state.bobber;
        b.vy += CAST_GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= FIELD.waterY && b.vy > 0) landBobber();
      } else if (state.phase === 'waiting') updateWait(dt);
      else if (state.phase === 'fighting') updateFight(dt);
    }
  }

  // Staging helpers for screenshot scenes and the self-test: they put the real state
  // machine into a real mid-game moment instead of faking a picture of one.
  function stageWaitingCast(bobberX, caught) {
    state.bobber = { x: bobberX, y: FIELD.waterY, vx: 0, vy: 0, dip: 0, settle: 2 };
    state.pendingCatch = caught;
    state.wait = { stage: 'waiting', t: 2.4, nibblesLeft: 2, biteWindow: 0.8, distance: (bobberX - 402) / 842 };
    state.phase = 'waiting';
    clearInterested();
    const visitor = state.ambientFish[0];
    visitor.species = {
      ...visitor.species, id: caught.speciesId, name: caught.name, pattern: caught.pattern,
      body: caught.colors.body, belly: caught.colors.belly, fin: caught.colors.fin,
      accent: caught.colors.accent, rarity: caught.rarity,
    };
    visitor.size = 0.6 + Math.cbrt(caught.kg) * 0.55;
    visitor.interested = true;
    state.ripples.push({ x: bobberX, t: 0.4, life: 1.5, max: 46 });
  }
  function stageFight(caught, distance, tension, startX) {
    state.fight = {
      catch: caught, distance, startX, tension,
      stamina: 0.7, surgeStage: 'warn', surgeT: 0.5, snapT: 0,
      leapT: 0, nextLeap: 2.5, creakT: 0,
      fishY: FIELD.waterY + 30 + distance * (state.depth + 40), wobble: 1.2,
    };
    state.bobber = { x: startX, y: FIELD.waterY, vx: 0, vy: 0, dip: 1, settle: 2 };
    state.phase = 'fighting';
  }

  return {
    state, update, press, release, setSpot, setBait, adjustDepth, setAim,
    openShop, closeShop, shopSell, shopBuyBait, shopBuyRod,
    fightFishX, context, stageWaitingCast, stageFight, splash,
    get creelCapacity() { return CREEL_CAPACITY; },
  };
}
