// Boot and the one loop: fixed 1/60 steps, scene then UI each frame, world events
// turned into synthesized sound, buttons and keys routed back into the world.
// ?seed=N fixes the bay. ?shot=cover|waiting|catch|shop stages a screenshot scene.
// ?selftest=1 runs the headless logic check and prints it into the status line.
import { BAITS, BEST_KEY, DAY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawScene } from './render-scene.js';
import { drawUI } from './render-ui.js';
import { stageShot } from './shots.js';
import { runSelfTest } from './selftest.js';

const SCALE = 1.5; // internal pixels per logical pixel, for crisp lines on big screens
const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = FIELD.width * SCALE;
canvas.height = FIELD.height * SCALE;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const world = createWorld(createRandom(seed));
const audio = createAudio();
const ui = { screen: 'title', best: 0, muted: false };
let buttons = [];

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window */ }
}
ui.best = readBest();

function paint() {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  drawScene(ctx, world.state);
  buttons = drawUI(ctx, world.state, ui);
}

function drainEvents() {
  for (const event of world.state.events) {
    if (event.name === 'dayEnd') {
      const earned = world.state.daySummary?.earned ?? 0;
      if (earned > ui.best) { ui.best = earned; saveBest(earned); }
    }
    const fn = audio[event.name];
    if (typeof fn === 'function') fn(event.arg);
  }
  world.state.events.length = 0;
}

function startGame() {
  const s = world.state;
  s.clockMinute = DAY.startMinute;
  s.frozenClock = false;
  s.phase = 'idle';
  ui.screen = 'play';
  s.message = { text: `Day 1 at Lantern Pier. Earn ${DAY.goalCoins} coins before 21:00!`, t: 4 };
  status.textContent = 'Fishing. Hold Space to charge a cast.';
}

function handleAction(action) {
  const s = world.state;
  audio.unlock();
  if (action === 'start') { startGame(); return; }
  if (action === 'shop') { s.shopOpen ? world.closeShop() : world.openShop('log'); return; }
  if (action === 'closeShop') { world.closeShop(); return; }
  if (action.startsWith('tab:')) { s.shopTab = action.slice(4); audio.ui(); return; }
  if (action === 'sell') { world.shopSell(); return; }
  if (action.startsWith('buyBait:')) { world.shopBuyBait(action.slice(8)); return; }
  if (action === 'buyRod') { world.shopBuyRod(); return; }
  if (action.startsWith('spot:')) { world.setSpot(Number(action.slice(5))); return; }
  if (action.startsWith('bait:')) { world.setBait(Number(action.slice(5))); return; }
  if (action === 'dismissCatch' || action === 'nextDay') { world.press(); return; }
}

function handleKey(action) {
  const s = world.state;
  audio.unlock();
  if (ui.screen === 'title') return;
  if (action === 'depthUp') world.adjustDepth(-14);
  else if (action === 'depthDown') world.adjustDepth(14);
  else if (action === 'aimUp') world.setAim(s.aimAngle + 2);
  else if (action === 'aimDown') world.setAim(s.aimAngle - 2);
  else if (action.startsWith('spot')) world.setSpot(Number(action.slice(4)));
  else if (action === 'baitCycle') world.setBait((s.baitIndex + 1) % BAITS.length);
  else if (action === 'shop') s.shopOpen ? world.closeShop() : world.openShop('log');
  else if (action === 'pause') { s.paused = !s.paused; audio.ui(); }
  else if (action === 'mute') ui.muted = audio.toggleMute();
  else if (action === 'escape') {
    if (s.shopOpen) world.closeShop();
    else s.paused = !s.paused;
  }
}

function runShot(name) {
  ui.screen = 'play';
  stageShot(name, world, seed);
  let painted = 0;
  function frame() {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

function runGame() {
  // Title backdrop: the pier at dusk, clock held until the player starts.
  world.state.clockMinute = 1096;
  world.state.frozenClock = true;
  createInput(canvas, {
    aim: (angle) => { if (ui.screen === 'play') world.setAim(angle); },
    click: (x, y) => {
      for (let i = buttons.length - 1; i >= 0; i -= 1) {
        const b = buttons[i];
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          handleAction(b.action);
          drainEvents();
          return true;
        }
      }
      return false;
    },
    press: () => {
      audio.unlock();
      if (ui.screen === 'title') { startGame(); return; }
      world.press();
      drainEvents();
    },
    release: () => { world.release(); drainEvents(); },
    key: (action) => { handleKey(action); drainEvents(); },
  });

  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    while (accumulator >= STEP) {
      world.update(STEP);
      accumulator -= STEP;
    }
    drainEvents();
    paint();
  }
  status.textContent = 'Lantern Tide. Press Space or click Start fishing.';
  requestAnimationFrame(frame);
}

if (params.has('selftest')) {
  const lines = runSelfTest();
  status.textContent = lines.join(' | ');
  document.title = lines[lines.length - 1];
  window.__selftest = lines;
  paint();
} else if (params.get('shot')) {
  runShot(params.get('shot'));
} else {
  runGame();
}
