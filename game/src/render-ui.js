// Everything the player reads and clicks: HUD, spot/bait/depth controls, charge and
// tension meters, the catch card, the creel log and harbour shop, title and day-end.
// Each frame returns the clickable buttons it drew, topmost last.
import { BAITS, CREEL_CAPACITY, DAY, FIELD, RARITY_NAMES, RODS, SPOTS } from './config.js';
import { formatClock, timeBucket } from './fish.js';
import { creelWorth } from './economy.js';
import { drawFish, drawJunk } from './render-fish.js';

const INK = '#f6efdd';
const DIM = 'rgba(246,239,221,0.72)';
const AMBER = '#ffd97a';
const PANEL = 'rgba(13,28,40,0.88)';
const PANEL_EDGE = 'rgba(255,217,122,0.35)';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, r = 16) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
function text(ctx, str, x, y, size = 17, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function stars(rarity) {
  return '★'.repeat(rarity) + '☆'.repeat(5 - rarity);
}
function button(ctx, buttons, x, y, w, h, label, action, opts = {}) {
  const enabled = opts.enabled !== false;
  roundRect(ctx, x, y, w, h, 11);
  ctx.fillStyle = opts.primary ? (enabled ? '#e2703a' : 'rgba(120,90,70,0.6)')
    : opts.active ? 'rgba(255,217,122,0.92)'
      : enabled ? 'rgba(246,239,221,0.14)' : 'rgba(246,239,221,0.05)';
  ctx.fill();
  ctx.strokeStyle = opts.active ? AMBER : 'rgba(246,239,221,0.3)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size ?? 16,
    opts.active ? '#24313d' : enabled ? INK : 'rgba(246,239,221,0.4)', 'center', 700);
  if (enabled) buttons.push({ x, y, w, h, action });
}

function drawHud(ctx, state, ui, buttons) {
  // Day and harbour clock.
  panel(ctx, 16, 14, 238, 54, 14);
  const bucket = timeBucket(state.clockMinute);
  const bucketLabel = { dawn: 'Dawn', day: 'Daytime', dusk: 'Dusk', night: 'Lantern night' }[bucket];
  text(ctx, `Day ${state.day} · ${formatClock(state.clockMinute)}`, 34, 34, 21, INK, 'left', 800);
  text(ctx, bucketLabel, 34, 56, 13.5, AMBER, 'left', 700);
  // Day progress sun-track.
  const dayU = (state.clockMinute - DAY.startMinute) / (DAY.endMinute - DAY.startMinute);
  ctx.strokeStyle = 'rgba(246,239,221,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(150, 56); ctx.lineTo(236, 56); ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(150 + dayU * 86, 56, 5, 0, Math.PI * 2); ctx.fill();

  // Festival goal.
  panel(ctx, 446, 14, 388, 54, 14);
  text(ctx, `Lantern Festival fund  ${state.earnedToday} / ${DAY.goalCoins} coins`, 640, 33, 16.5, INK, 'center', 700);
  roundRect(ctx, 476, 47, 328, 10, 5);
  ctx.fillStyle = 'rgba(246,239,221,0.18)';
  ctx.fill();
  roundRect(ctx, 476, 47, 328 * Math.min(1, state.earnedToday / DAY.goalCoins), 10, 5);
  ctx.fillStyle = state.earnedToday >= DAY.goalCoins ? '#8fe3a8' : AMBER;
  ctx.fill();

  // Coins and creel.
  panel(ctx, 876, 14, 388, 54, 14);
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(906, 41, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b9822b';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('c', 906, 42);
  text(ctx, `${state.coins}`, 926, 42, 21, INK, 'left', 800);
  text(ctx, `Creel ${state.creel.length}/${CREEL_CAPACITY} · ${creelWorth(state)}c`, 1002, 42, 16.5, DIM, 'left', 700);
  button(ctx, buttons, 1168, 22, 82, 38, 'Stall', 'shop', { size: 15 });

  if (state.message) {
    const w = Math.min(860, 44 + state.message.text.length * 8.6);
    panel(ctx, 640 - w / 2, 80, w, 40, 20);
    text(ctx, state.message.text, 640, 101, 16.5, AMBER, 'center', 700);
  }
  if (ui.muted) text(ctx, 'Muted (M)', 640, 138, 13, DIM, 'center', 600);
}

function hintFor(state) {
  if (state.shopOpen) return 'Tab / Esc closes the stall. The clock waits while you haggle.';
  switch (state.phase) {
    case 'idle': return 'Mouse aims · hold Space/click to charge, release to cast · ↑↓ bait depth · 1-3 spot · Q bait';
    case 'charging': return 'Release in the green sweet zone for a long, true cast — overcharging wobbles!';
    case 'flying': return 'Away it goes…';
    case 'waiting':
      return state.wait.stage === 'bite' ? 'NOW! Press Space / click to hook!'
        : state.wait.stage === 'nibble' ? 'Nibbles… wait for the big dip and the !'
          : 'Watch the bobber. A press now reels in early.';
    case 'fighting': return 'HOLD to reel · RELEASE through the surge · keep tension out of the red';
    case 'caught': return 'Space / click to keep fishing.';
    case 'dayend': return 'Space / click to start the next day.';
    default: return '';
  }
}

function drawControls(ctx, state, buttons) {
  const x = 852;
  const y = 548;
  panel(ctx, x, y, 412, 156, 16);
  const idle = state.phase === 'idle';
  text(ctx, 'SPOT', x + 18, y + 24, 12.5, DIM, 'left', 800);
  SPOTS.forEach((spot, i) => {
    button(ctx, buttons, x + 66 + i * 112, y + 8, 106, 32, spot.name.replace('Lantern ', '').replace('Reed ', '').replace('Deep ', ''),
      `spot:${i}`, { size: 14.5, active: state.spotIndex === i, enabled: idle });
  });
  text(ctx, 'BAIT', x + 18, y + 66, 12.5, DIM, 'left', 800);
  BAITS.forEach((bait, i) => {
    const stock = bait.id === 'crumb' ? '∞' : state.baitStock[bait.id];
    button(ctx, buttons, x + 66 + i * 112, y + 50, 106, 32, `${bait.name.split(' ')[0]} ×${stock}`,
      `bait:${i}`, { size: 14.5, active: state.baitIndex === i, enabled: idle });
  });
  // Bait depth gauge.
  const [lo, hi] = SPOTS[state.spotIndex].depthRange;
  text(ctx, 'DEPTH', x + 18, y + 108, 12.5, DIM, 'left', 800);
  roundRect(ctx, x + 84, y + 101, 220, 12, 6);
  ctx.fillStyle = 'rgba(90,170,200,0.35)';
  ctx.fill();
  const du = (state.depth - lo) / (hi - lo);
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(x + 84 + du * 220, y + 107, 8, 0, Math.PI * 2); ctx.fill();
  text(ctx, `${Math.round(state.depth / 26 * 10) / 10} m`, x + 316, y + 108, 15, INK, 'left', 700);
  text(ctx, `${RODS[state.rodTier].name} · ${SPOTS[state.spotIndex].name}`, x + 18, y + 136, 14.5, DIM, 'left', 600);

  panel(ctx, 16, 656, 820, 48, 14);
  text(ctx, hintFor(state), 34, 681, 16, INK, 'left', 600);
}

function drawCharge(ctx, state) {
  if (state.phase !== 'charging') return;
  const x = 392;
  const y = 596;
  const w = 420;
  panel(ctx, x - 16, y - 34, w + 32, 66, 14);
  text(ctx, 'CAST POWER', x, y - 16, 13, DIM, 'left', 800);
  roundRect(ctx, x, y, w, 18, 9);
  ctx.fillStyle = 'rgba(246,239,221,0.16)';
  ctx.fill();
  // Sweet zone and overcharge zone.
  ctx.fillStyle = 'rgba(120,220,150,0.75)';
  ctx.fillRect(x + w * (0.74 / 1.15), y, w * (0.2 / 1.15), 18);
  ctx.fillStyle = 'rgba(230,90,70,0.8)';
  ctx.fillRect(x + w * (1 / 1.15), y, w * (0.15 / 1.15), 18);
  roundRect(ctx, x, y, w * Math.min(1, state.charge / 1.15), 18, 9);
  ctx.fillStyle = AMBER;
  ctx.fill();
  text(ctx, `${Math.round(state.aimAngle)}°`, x + w, y - 16, 15, AMBER, 'right', 800);
}

function drawFightMeters(ctx, state) {
  if (state.phase === 'waiting' && state.wait.stage === 'bite' && state.bobber) {
    const u = Math.max(0, state.wait.t / state.wait.biteWindow);
    ctx.strokeStyle = '#ffd94e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(state.bobber.x, FIELD.waterY - 6, 26 + (1 - u) * 8, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2);
    ctx.stroke();
    text(ctx, 'HOOK!', state.bobber.x, FIELD.waterY - 58, 27, '#ffd94e', 'center', 900);
  }
  if (state.phase !== 'fighting') return;
  const f = state.fight;
  // Distance to the pier.
  panel(ctx, 430, 128, 420, 52, 14);
  text(ctx, f.surgeStage === 'surge' ? 'IT SURGES — LET GO!' : f.surgeStage === 'warn' ? 'It is about to surge…' : 'Reeling it in…',
    640, 146, 16.5, f.surgeStage === 'surge' ? '#ff9a7a' : INK, 'center', 800);
  roundRect(ctx, 456, 158, 368, 10, 5);
  ctx.fillStyle = 'rgba(246,239,221,0.18)';
  ctx.fill();
  roundRect(ctx, 456, 158, 368 * (1 - Math.min(1, f.distance)), 10, 5);
  ctx.fillStyle = '#8fd8e8';
  ctx.fill();
  // Tension, vertical on the right.
  const x = 1216;
  const y = 176;
  const h = 300;
  panel(ctx, x - 14, y - 40, 62, h + 76, 14);
  text(ctx, 'LINE', x + 17, y - 22, 12.5, DIM, 'center', 800);
  roundRect(ctx, x, y, 34, h, 9);
  ctx.fillStyle = 'rgba(246,239,221,0.14)';
  ctx.fill();
  ctx.fillStyle = 'rgba(120,220,150,0.5)';
  ctx.fillRect(x, y + h * 0.2, 34, h * 0.62);
  ctx.fillStyle = 'rgba(230,90,70,0.65)';
  ctx.fillRect(x, y, 34, h * 0.2);
  const th = Math.min(1, f.tension) * h;
  roundRect(ctx, x, y + h - th, 34, th, 9);
  ctx.fillStyle = f.tension > 0.82 ? '#ff6a4e' : f.tension > 0.6 ? '#ffb04e' : '#ffe9a8';
  ctx.fill();
  if (f.tension > 0.82) text(ctx, '!', x + 17, y + h + 22, 24, '#ff6a4e', 'center', 900);
}

function drawCatchCard(ctx, state, buttons) {
  if (state.phase !== 'caught' || !state.lastCatch) return;
  const c = state.lastCatch;
  ctx.fillStyle = 'rgba(8,18,28,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const x = 340;
  const y = 128;
  const w = 600;
  const h = 430;
  panel(ctx, x, y, w, h, 22);
  text(ctx, 'CAUGHT!', x + w / 2, y + 42, 30, AMBER, 'center', 900);
  // The fish, big and proud, over a little water disc.
  ctx.fillStyle = 'rgba(70,150,180,0.35)';
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + 150, 190, 66, 0, 0, Math.PI * 2); ctx.fill();
  if (c.pattern === 'junk') drawJunk(ctx, c.speciesId, x + w / 2, y + 150, 1.7, state.elapsed);
  else drawFish(ctx, { pattern: c.pattern, ...c.colors }, x + w / 2, y + 150, 2.5, 1, state.elapsed * 1.4);
  text(ctx, c.name, x + w / 2, y + 246, 34, INK, 'center', 900);
  text(ctx, `${stars(c.rarity)}  ${RARITY_NAMES[c.rarity]}`, x + w / 2, y + 282, 18, AMBER, 'center', 700);
  text(ctx, `${c.kg.toFixed(2)} kg · ${c.lengthCm} cm · worth ${c.value} coins`, x + w / 2, y + 314, 20, INK, 'center', 700);
  text(ctx, c.blurb, x + w / 2, y + 346, 15.5, DIM, 'center', 500);
  text(ctx, `Counted in the creel: #${state.lastCatchCount} of ${CREEL_CAPACITY} · creel worth ${creelWorth(state)} coins`,
    x + w / 2, y + 376, 15.5, '#8fe3a8', 'center', 700);
  button(ctx, buttons, x + w / 2 - 110, y + h - 38, 220, 30, 'Keep fishing', 'dismissCatch', { primary: true, size: 15 });
}

function drawShop(ctx, state, buttons) {
  if (!state.shopOpen) return;
  ctx.fillStyle = 'rgba(8,18,28,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const x = 190;
  const y = 74;
  const w = 900;
  const h = 572;
  panel(ctx, x, y, w, h, 22);
  text(ctx, 'Harbour Stall', x + 34, y + 42, 30, INK, 'left', 900);
  text(ctx, `${state.coins} coins in pocket`, x + w - 34, y + 42, 18, AMBER, 'right', 800);
  button(ctx, buttons, x + 34, y + 72, 190, 40, `Creel log (${state.creel.length})`, 'tab:log', { active: state.shopTab === 'log' });
  button(ctx, buttons, x + 236, y + 72, 190, 40, 'Buy bait & rods', 'tab:shop', { active: state.shopTab === 'shop' });
  button(ctx, buttons, x + w - 96, y + 72, 62, 40, '✕', 'closeShop');

  if (state.shopTab === 'log') {
    if (state.creel.length === 0) {
      text(ctx, 'The creel is empty. The stallkeeper polishes a lantern and waits.', x + w / 2, y + 240, 19, DIM, 'center', 600);
      text(ctx, 'Catch something, and it will be counted here with what the day is worth.', x + w / 2, y + 274, 16, DIM, 'center', 500);
    } else {
      const rows = [...state.creel].slice(-9);
      rows.forEach((entry, i) => {
        const ry = y + 140 + i * 40;
        if (i % 2 === 0) {
          roundRect(ctx, x + 30, ry - 18, w - 60, 37, 9);
          ctx.fillStyle = 'rgba(246,239,221,0.06)';
          ctx.fill();
        }
        if (entry.pattern === 'junk') drawJunk(ctx, entry.speciesId, x + 78, ry, 0.5, state.elapsed);
        else drawFish(ctx, { pattern: entry.pattern, ...entry.colors }, x + 78, ry, 0.72, 1, state.elapsed + i);
        text(ctx, entry.name, x + 140, ry, 17.5, INK, 'left', 700);
        text(ctx, stars(entry.rarity), x + 372, ry, 15, AMBER, 'left', 700);
        text(ctx, `${entry.kg.toFixed(2)} kg · ${entry.lengthCm} cm`, x + 500, ry, 15.5, DIM, 'left', 600);
        text(ctx, `caught ${entry.when}`, x + 668, ry, 14.5, DIM, 'left', 500);
        text(ctx, `${entry.value}c`, x + w - 44, ry, 18, AMBER, 'right', 800);
      });
      if (state.creel.length > rows.length) {
        text(ctx, `…and ${state.creel.length - rows.length} more below deck`, x + 34, y + 140 + rows.length * 40, 14.5, DIM, 'left', 500);
      }
    }
    const worth = creelWorth(state);
    text(ctx, `What the day is worth so far: ${worth} coins in the creel · ${state.earnedToday} already banked today`,
      x + 34, y + h - 86, 17.5, INK, 'left', 700);
    button(ctx, buttons, x + w - 304, y + h - 64, 270, 46, worth > 0 ? `Sell all for ${worth} coins` : 'Nothing to sell',
      'sell', { primary: true, enabled: worth > 0, size: 17 });
  } else {
    let ry = y + 148;
    for (const bait of BAITS.slice(1)) {
      panel(ctx, x + 30, ry, w - 60, 92, 14);
      text(ctx, `${bait.name}  —  you have ${state.baitStock[bait.id]}`, x + 56, ry + 28, 20, INK, 'left', 800);
      text(ctx, bait.blurb, x + 56, ry + 58, 15.5, DIM, 'left', 500);
      const label = bait.id === 'worm' ? `Buy 5 · ${bait.price}c` : `Buy 1 · ${bait.price}c`;
      button(ctx, buttons, x + w - 236, ry + 24, 180, 44, label, `buyBait:${bait.id}`,
        { primary: true, enabled: state.coins >= bait.price });
      ry += 108;
    }
    const next = RODS[state.rodTier + 1];
    panel(ctx, x + 30, ry, w - 60, 108, 14);
    if (next) {
      text(ctx, `${next.name}  (you fish the ${RODS[state.rodTier].name})`, x + 56, ry + 30, 20, INK, 'left', 800);
      text(ctx, `${next.blurb}  Faster reel, stronger line, longer casts.`, x + 56, ry + 62, 15.5, DIM, 'left', 500);
      button(ctx, buttons, x + w - 236, ry + 30, 180, 46, `Upgrade · ${next.price}c`, 'buyRod',
        { primary: true, enabled: state.coins >= next.price });
    } else {
      text(ctx, `${RODS[state.rodTier].name} — the finest rod on the pier`, x + 56, ry + 36, 20, INK, 'left', 800);
      text(ctx, 'Nothing left to upgrade. The fish should be nervous.', x + 56, ry + 68, 15.5, DIM, 'left', 500);
    }
    text(ctx, 'Crumb Ball bait is always free. Worms are eaten when a fish commits; a glow lure is lost only if the line snaps.',
      x + 34, y + h - 40, 14.5, DIM, 'left', 500);
  }
}

function drawTitle(ctx, state, ui, buttons) {
  ctx.fillStyle = 'rgba(10,20,34,0.42)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'LANTERN TIDE', 640, 128, 84, '#fff3d6', 'center', 900);
  text(ctx, 'One pier, three spots, and a festival fund to fill before the lanterns go out.', 640, 182, 20, AMBER, 'center', 600);
  const cards = [
    ['CAST', 'Aim with the mouse. Hold to\ncharge, release in the green.'],
    ['WAIT', 'Watch the bobber nibble.\nHook on the big dip and the !'],
    ['FIGHT', 'Hold to reel, release through\nthe surge. Mind the tension.'],
    ['SELL', 'Fill the creel, sell at the stall,\nbuy bait and a better rod.'],
  ];
  cards.forEach(([title, body], i) => {
    const x = 128 + i * 262;
    panel(ctx, x, 232, 244, 128, 16);
    text(ctx, title, x + 122, 262, 19, AMBER, 'center', 900);
    body.split('\n').forEach((line, j) => text(ctx, line, x + 122, 298 + j * 26, 15.5, INK, 'center', 500));
  });
  text(ctx, 'Dawn, dusk and lantern-night each bring different fish. Depth, distance, spot and bait all matter.',
    640, 402, 17, INK, 'center', 600);
  button(ctx, buttons, 500, 436, 280, 58, 'Start fishing', 'start', { primary: true, size: 22 });
  text(ctx, `Goal: earn ${DAY.goalCoins} coins in a day  ·  Keys: Space cast/hook/reel · ↑↓ depth · 1-3 spot · Q bait · Tab stall · P pause · M mute`,
    640, 536, 15, DIM, 'center', 600);
  if (ui.best > 0) text(ctx, `Best day so far: ${ui.best} coins`, 640, 568, 16, AMBER, 'center', 700);
}

function drawDayEnd(ctx, state, buttons) {
  if (state.phase !== 'dayend' || !state.daySummary) return;
  const s = state.daySummary;
  ctx.fillStyle = 'rgba(8,16,28,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const x = 340;
  const y = 118;
  const w = 600;
  const h = 440;
  panel(ctx, x, y, w, h, 22);
  text(ctx, `Day ${s.day} — lanterns out`, x + w / 2, y + 52, 34, AMBER, 'center', 900);
  text(ctx, s.goalMet ? 'The festival fund is full. The harbour glows a little brighter.'
    : 'The fund is not full yet — tomorrow the tide brings another chance.',
  x + w / 2, y + 96, 16.5, INK, 'center', 600);
  const lines = [
    ['Coins earned today', `${s.earned} / ${DAY.goalCoins}`],
    ['Fish counted in the creel', `${s.caught}`],
    ['Stall paid for the last creel', `${s.stallPaid} coins`],
    ['Best catch', s.best ? `${s.best.name} · ${s.best.kg.toFixed(2)} kg · ${s.best.value}c` : '—'],
    ['Coins in pocket', `${s.coins}`],
  ];
  lines.forEach(([label, value], i) => {
    const ly = y + 150 + i * 44;
    text(ctx, label, x + 56, ly, 17.5, DIM, 'left', 600);
    text(ctx, value, x + w - 56, ly, 18.5, INK, 'right', 800);
  });
  button(ctx, buttons, x + w / 2 - 140, y + h - 76, 280, 52, `Start day ${s.day + 1}`, 'nextDay', { primary: true, size: 19 });
}

/** Draw all UI for the frame; returns clickable buttons (later = on top). */
export function drawUI(ctx, state, ui) {
  const buttons = [];
  if (ui.screen === 'title') {
    drawTitle(ctx, state, ui, buttons);
    return buttons;
  }
  drawHud(ctx, state, ui, buttons);
  drawControls(ctx, state, buttons);
  drawCharge(ctx, state);
  drawFightMeters(ctx, state);
  drawCatchCard(ctx, state, buttons);
  drawShop(ctx, state, buttons);
  drawDayEnd(ctx, state, buttons);
  if (state.paused) {
    ctx.fillStyle = 'rgba(8,16,28,0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'Paused', 640, 330, 46, INK, 'center', 900);
    text(ctx, 'P or Esc to keep fishing', 640, 382, 18, DIM, 'center', 600);
  }
  return buttons;
}
