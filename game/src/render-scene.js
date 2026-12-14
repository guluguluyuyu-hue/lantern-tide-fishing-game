// The bay itself, painted fresh each frame: sky by the harbour clock, sun and moon,
// mountains, lighthouse, water with a visible underwater world, the lantern pier,
// the fisher, rod, line, bobber and bait. No image files — all canvas paths.
import { BAITS, FIELD, SPOTS } from './config.js';
import { createRandom } from './random.js';
import { CAST_GRAVITY, ROD_HAND, launchVelocity, rodTip } from './world.js';
import { drawFish, drawJunk } from './render-fish.js';

const { width: W, height: H, waterY } = FIELD;

// Fixed decoration layout, so the bay looks the same bay on every visit.
const decor = createRandom(20261214);
const STARS = Array.from({ length: 110 }, () => ({ x: decor.range(0, W), y: decor.range(0, 330), r: decor.range(0.7, 1.9), tw: decor.range(0, 6) }));
const CLOUDS = Array.from({ length: 7 }, (_, i) => ({ x: decor.range(-100, W), y: 46 + i * 34 + decor.range(-12, 12), s: decor.range(0.7, 1.5), v: decor.range(2.5, 6) }));
const SPARKLES = Array.from({ length: 90 }, () => ({ x: decor.range(360, W - 8), y: decor.range(waterY + 6, H - 30), tw: decor.range(0, 6) }));
const WEEDS = Array.from({ length: 26 }, () => ({ x: decor.range(380, W - 16), h: decor.range(36, 104), sway: decor.range(0, 6) }));
const ROCKS = Array.from({ length: 12 }, () => ({ x: decor.range(380, W - 30), w: decor.range(26, 74), h: decor.range(12, 30) }));
const BUBBLES = Array.from({ length: 22 }, () => ({ x: decor.range(390, W - 20), off: decor.range(0, 260), r: decor.range(1.4, 3.4), v: decor.range(9, 20) }));

// Sky keyframes across the day: [minute, top, middle, horizon, darkness 0..1]
const SKY = [
  [360, '#3a4a7d', '#c96f5a', '#f6b26b', 0.42],
  [500, '#5d8fc4', '#a8c8dd', '#f2ddae', 0.12],
  [780, '#4a90c9', '#9fd0e8', '#e8f3e2', 0.0],
  [990, '#4f83b8', '#b5c9cf', '#f0d9a0', 0.08],
  [1105, '#46356e', '#b85c63', '#f49a52', 0.4],
  [1180, '#1d2347', '#4a3a63', '#c96f5a', 0.78],
  [1260, '#10162e', '#26304f', '#3d4a63', 1.0],
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}
function skyAt(minute) {
  let i = 0;
  while (i < SKY.length - 2 && minute > SKY[i + 1][0]) i += 1;
  const [m0, t0, mid0, bot0, d0] = SKY[i];
  const [m1, t1, mid1, bot1, d1] = SKY[i + 1];
  const t = Math.max(0, Math.min(1, (minute - m0) / (m1 - m0)));
  return { top: mix(t0, t1, t), mid: mix(mid0, mid1, t), bot: mix(bot0, bot1, t), dark: d0 + (d1 - d0) * t };
}

function drawSky(ctx, state, t) {
  const sky = skyAt(state.clockMinute);
  const grad = ctx.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.58, sky.mid);
  grad.addColorStop(1, sky.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, waterY + 2);

  if (sky.dark > 0.25) {
    for (const s of STARS) {
      ctx.globalAlpha = (sky.dark - 0.25) * (0.55 + Math.sin(t * 1.7 + s.tw) * 0.45);
      ctx.fillStyle = '#fff6dd';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun arcs 06:00-19:00; the moon takes the last shift.
  const dayT = (state.clockMinute - 360) / (1140 - 360);
  if (dayT >= 0 && dayT <= 1.04) {
    const sx = 130 + dayT * 1020;
    const sy = waterY - 26 - Math.sin(Math.min(1, dayT) * Math.PI) * 300;
    const glow = ctx.createRadialGradient(sx, sy, 6, sx, sy, 130);
    glow.addColorStop(0, 'rgba(255,214,130,0.85)');
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, 130, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dayT > 0.86 || dayT < 0.08 ? '#ffab5e' : '#fff3c4';
    ctx.beginPath(); ctx.arc(sx, sy, 27, 0, Math.PI * 2); ctx.fill();
  }
  if (state.clockMinute > 1130) {
    const mt = (state.clockMinute - 1130) / 130;
    const mx = 300 + mt * 680;
    const my = 320 - Math.sin(Math.min(1, mt) * Math.PI) * 200;
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 76);
    halo.addColorStop(0, 'rgba(244,236,216,0.5)');
    halo.addColorStop(1, 'rgba(244,236,216,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(mx, my, 76, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath(); ctx.arc(mx, my, 21, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,180,150,0.65)';
    for (const [cx, cy, cr] of [[-7, -4, 4.4], [6, 6, 3.4], [8, -9, 2.6]]) {
      ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.fillStyle = sky.dark > 0.5 ? 'rgba(38,44,74,0.75)' : 'rgba(255,250,240,0.82)';
  for (const c of CLOUDS) {
    const cx = ((c.x + t * c.v) % (W + 260)) - 130;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 62 * c.s, 17 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 38 * c.s, c.y + 5 * c.s, 44 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 42 * c.s, c.y + 6 * c.s, 40 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two mountain ridges and the lighthouse headland.
  ctx.fillStyle = mix('#5d7396', '#1c2440', sky.dark);
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  for (const [x, y] of [[0, 356], [150, 292], [300, 348], [470, 272], [640, 340], [810, 300], [980, 352], [1140, 306], [1280, 350]]) ctx.lineTo(x, y);
  ctx.lineTo(W, waterY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mix('#3e5a63', '#141c30', sky.dark);
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  for (const [x, y] of [[0, 398], [210, 344], [430, 396], [660, 352], [880, 400], [1090, 360], [1280, 398]]) ctx.lineTo(x, y);
  ctx.lineTo(W, waterY);
  ctx.closePath(); ctx.fill();

  // Lighthouse on the right rocks, lit as darkness falls.
  const lx = 1206;
  ctx.fillStyle = mix('#31434e', '#101828', sky.dark);
  ctx.beginPath();
  ctx.moveTo(lx - 52, waterY + 4);
  ctx.lineTo(lx - 18, waterY - 26);
  ctx.lineTo(lx + 44, waterY - 18);
  ctx.lineTo(lx + 70, waterY + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e0cc';
  ctx.fillRect(lx - 11, waterY - 108, 22, 86);
  ctx.fillStyle = '#c4503c';
  ctx.fillRect(lx - 11, waterY - 92, 22, 15);
  ctx.fillRect(lx - 11, waterY - 58, 22, 15);
  ctx.fillStyle = '#2c3542';
  ctx.fillRect(lx - 14, waterY - 122, 28, 14);
  ctx.beginPath();
  ctx.moveTo(lx - 16, waterY - 122); ctx.lineTo(lx, waterY - 140); ctx.lineTo(lx + 16, waterY - 122);
  ctx.closePath(); ctx.fill();
  if (sky.dark > 0.3) {
    const beam = ctx.createRadialGradient(lx, waterY - 115, 2, lx, waterY - 115, 90);
    beam.addColorStop(0, `rgba(255,224,150,${0.75 * sky.dark})`);
    beam.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.arc(lx, waterY - 115, 90, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(lx - 6, waterY - 119, 12, 9);
  return sky;
}

function drawWater(ctx, state, t, sky) {
  const spot = SPOTS[state.spotIndex];
  const grad = ctx.createLinearGradient(0, waterY, 0, H);
  grad.addColorStop(0, mix(spot.waterTint, '#0a1a30', sky.dark * 0.55));
  grad.addColorStop(1, mix(spot.deepTint, '#040d1c', sky.dark * 0.6));
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterY, W, H - waterY);

  // Sun/moon glitter path and surface wavelets.
  ctx.strokeStyle = `rgba(255,240,200,${0.34 - sky.dark * 0.14})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i += 1) {
    const y = waterY + 8 + i * 10.5;
    const spread = 26 + i * 7;
    const cx = 640 + Math.sin(i * 2.7 + t * 0.7) * 30;
    const wob = Math.sin(t * 1.6 + i * 1.9) * 9;
    ctx.globalAlpha = 0.5 - i * 0.016;
    ctx.beginPath();
    ctx.moveTo(cx - spread + wob, y);
    ctx.lineTo(cx + spread * 0.6 + wob, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Light rays by day, plankton sparks by night.
  if (sky.dark < 0.55) {
    ctx.fillStyle = `rgba(210,240,235,${0.1 * (1 - sky.dark)})`;
    for (let i = 0; i < 5; i += 1) {
      const x = 470 + i * 170 + Math.sin(t * 0.24 + i * 2) * 22;
      ctx.beginPath();
      ctx.moveTo(x, waterY);
      ctx.lineTo(x + 52, waterY);
      ctx.lineTo(x + 130, H);
      ctx.lineTo(x + 40, H);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const s of SPARKLES) {
    const a = sky.dark > 0.45
      ? (sky.dark - 0.4) * (0.4 + Math.sin(t * 2.2 + s.tw) * 0.6)
      : 0.12 + Math.sin(t * 1.8 + s.tw) * 0.1;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = sky.dark > 0.45 ? '#a8e8d8' : '#dff4f2';
    ctx.beginPath(); ctx.arc(s.x, s.y, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Seabed, rocks, seaweed, bubbles.
  ctx.fillStyle = mix('#8a7a54', '#1a2436', sky.dark * 0.7);
  ctx.beginPath();
  ctx.moveTo(340, H);
  ctx.quadraticCurveTo(700, H - 34, W, H - 16);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mix('#5d6a68', '#141e2c', sky.dark * 0.7);
  for (const r of ROCKS) {
    ctx.beginPath();
    ctx.ellipse(r.x, H - 12, r.w / 2, r.h / 2, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.strokeStyle = mix('#2e7d5b', '#123528', sky.dark * 0.6);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const wd of WEEDS) {
    const sway = Math.sin(t * 1.1 + wd.sway) * 9;
    ctx.beginPath();
    ctx.moveTo(wd.x, H - 8);
    ctx.quadraticCurveTo(wd.x + sway, H - wd.h * 0.6, wd.x + sway * 1.7, H - wd.h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,245,250,0.55)';
  ctx.lineWidth = 1.2;
  for (const b of BUBBLES) {
    const y = H - 24 - ((b.off + t * b.v) % 250);
    ctx.beginPath(); ctx.arc(b.x + Math.sin(t + b.off) * 4, y, b.r, 0, Math.PI * 2); ctx.stroke();
  }

  // Spot dressing: marsh reeds on the right, a channel buoy bobbing far out.
  if (state.spotIndex === 1) {
    ctx.strokeStyle = mix('#3d7a4a', '#16301f', sky.dark * 0.6);
    ctx.lineWidth = 5;
    for (let i = 0; i < 16; i += 1) {
      const x = 1130 + i * 9.5;
      const hgt = 120 + Math.sin(i * 2.3) * 34;
      const sway = Math.sin(t * 0.9 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(x, waterY + 26);
      ctx.quadraticCurveTo(x + sway, waterY - hgt * 0.6, x + sway * 1.8, waterY - hgt);
      ctx.stroke();
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.ellipse(x + sway * 1.8, waterY - hgt - 8, 4.5, 13, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.spotIndex === 2) {
    const bx = 1006;
    const by = waterY + Math.sin(t * 1.3) * 4;
    ctx.fillStyle = '#c4503c';
    ctx.beginPath();
    ctx.moveTo(bx - 17, by + 8); ctx.lineTo(bx + 17, by + 8); ctx.lineTo(bx + 9, by - 16); ctx.lineTo(bx - 9, by - 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    ctx.fillRect(bx - 13, by - 4, 26, 6);
    ctx.fillStyle = sky.dark > 0.3 && Math.sin(t * 2.6) > 0 ? '#ffd94e' : '#8c6a2f';
    ctx.beginPath(); ctx.arc(bx, by - 24, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(230,245,248,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(bx, by + 12, 30 + Math.sin(t * 1.3) * 5, 6, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // Surface line with a travelling wave.
  ctx.strokeStyle = 'rgba(235,250,250,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 344; x <= W; x += 16) {
    const y = waterY + Math.sin(x * 0.045 + t * 2.1) * 2.2;
    if (x === 344) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function lanternGlow(ctx, x, y, dark, t, r = 54) {
  const flicker = 0.9 + Math.sin(t * 7 + x) * 0.1;
  const g = ctx.createRadialGradient(x, y, 2, x, y, r * flicker);
  g.addColorStop(0, `rgba(255,205,110,${0.55 * dark + 0.12})`);
  g.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * flicker, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2f28';
  ctx.fillRect(x - 7, y - 10, 14, 4);
  ctx.fillRect(x - 7, y + 8, 14, 4);
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.ellipse(x, y, 6, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(x, y, 2.8, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPier(ctx, state, t, sky) {
  const deckY = FIELD.deckY;
  // Posts going down into the water.
  ctx.fillStyle = mix('#5d4630', '#241a12', sky.dark * 0.6);
  for (const x of [26, 130, 234, 332]) ctx.fillRect(x, deckY, 17, 190);
  ctx.fillStyle = 'rgba(20,40,50,0.35)';
  for (const x of [26, 130, 234, 332]) ctx.fillRect(x, waterY, 17, 178);
  // Deck planks.
  for (let x = 0; x < FIELD.pierEdgeX; x += 44) {
    ctx.fillStyle = mix(x % 88 === 0 ? '#8a6742' : '#7c5a38', '#33241a', sky.dark * 0.55);
    ctx.fillRect(x, deckY, 42, 15);
  }
  ctx.fillStyle = mix('#6b4a2f', '#2a1d14', sky.dark * 0.55);
  ctx.fillRect(0, deckY + 15, FIELD.pierEdgeX, 7);
  // Edge shadow on the water.
  ctx.fillStyle = 'rgba(8,24,36,0.4)';
  ctx.fillRect(0, waterY + 2, FIELD.pierEdgeX - 6, 130);

  // Crates, a bucket, coiled rope.
  ctx.fillStyle = mix('#9a7448', '#3d2c1c', sky.dark * 0.5);
  ctx.fillRect(38, deckY - 44, 46, 44);
  ctx.fillRect(52, deckY - 80, 38, 36);
  ctx.strokeStyle = 'rgba(40,26,14,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, deckY - 44, 46, 44);
  ctx.strokeRect(52, deckY - 80, 38, 36);
  ctx.beginPath(); ctx.moveTo(38, deckY - 44); ctx.lineTo(84, deckY); ctx.stroke();
  ctx.fillStyle = '#7d8a8f';
  ctx.beginPath();
  ctx.moveTo(238, deckY - 30); ctx.lineTo(272, deckY - 30); ctx.lineTo(267, deckY); ctx.lineTo(243, deckY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d6a6e';
  ctx.beginPath(); ctx.arc(255, deckY - 30, 16, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(168, deckY - 4, 24, 7, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(168, deckY - 8, 17, 5.4, 0, 0, Math.PI * 2); ctx.stroke();

  // Lantern posts and a string of harbour bulbs between them.
  const posts = [96, 206, 338];
  ctx.fillStyle = mix('#4c3826', '#20160e', sky.dark * 0.6);
  for (const x of posts) ctx.fillRect(x - 4, deckY - 148, 8, 148);
  ctx.strokeStyle = 'rgba(30,24,20,0.8)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < posts.length - 1; i += 1) {
    const x0 = posts[i];
    const x1 = posts[i + 1];
    const y0 = deckY - 144;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 34, x1, y0);
    ctx.stroke();
    for (let j = 1; j < 6; j += 1) {
      const u = j / 6;
      const bx = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * ((x0 + x1) / 2) + u * u * x1;
      const by = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * (y0 + 34) + u * u * y0;
      lanternGlow(ctx, bx, by + 9, sky.dark, t + j, 30);
    }
  }
  for (const x of posts) lanternGlow(ctx, x, deckY - 156, sky.dark, t, 62);
}

function rodAngleFor(state) {
  if (state.phase === 'waiting' || state.phase === 'flying') return 50;
  if (state.phase === 'fighting') return 56 - state.fight.tension * 10;
  if (state.phase === 'caught') return 62;
  return state.aimAngle;
}

function drawFisherAndRod(ctx, state, t, sky) {
  const deckY = FIELD.deckY;
  const lean = state.phase === 'fighting' ? -state.fight.tension * 7 : state.phase === 'charging' ? -state.charge * 5 : 0;
  const hipX = 292 + lean;
  const shoulderX = 300 + lean * 1.6;
  const shoulderY = deckY - 86;

  // Legs and boots.
  ctx.strokeStyle = mix('#3d4a5c', '#1a2230', sky.dark * 0.5);
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX, deckY - 48); ctx.lineTo(284, deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX + 4, deckY - 48); ctx.lineTo(308, deckY - 4); ctx.stroke();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(272, deckY - 8, 24, 8);
  ctx.fillRect(300, deckY - 8, 24, 8);
  // Coat.
  ctx.fillStyle = mix('#2e7d74', '#173f3a', sky.dark * 0.45);
  ctx.beginPath();
  ctx.moveTo(shoulderX - 17, shoulderY);
  ctx.quadraticCurveTo(shoulderX + 16, shoulderY - 6, shoulderX + 15, shoulderY + 26);
  ctx.lineTo(hipX + 16, deckY - 40);
  ctx.lineTo(hipX - 18, deckY - 40);
  ctx.quadraticCurveTo(shoulderX - 20, shoulderY + 30, shoulderX - 17, shoulderY);
  ctx.fill();
  ctx.fillStyle = mix('#e2703a', '#8a3d1e', sky.dark * 0.4);
  ctx.fillRect(shoulderX - 13, shoulderY - 4, 27, 9); // scarf
  // Head and hat.
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(shoulderX + 3, shoulderY - 22, 14.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4630';
  ctx.beginPath(); ctx.arc(shoulderX + 3, shoulderY - 27, 15, Math.PI, 0); ctx.fill();
  ctx.fillRect(shoulderX - 19, shoulderY - 29, 44, 5.5);
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(shoulderX + 11, shoulderY - 21, 2, 0, Math.PI * 2); ctx.fill();
  // Arms to the rod hand.
  ctx.strokeStyle = mix('#2e7d74', '#173f3a', sky.dark * 0.45);
  ctx.lineWidth = 10.5;
  ctx.beginPath(); ctx.moveTo(shoulderX + 8, shoulderY + 12); ctx.lineTo(ROD_HAND.x, ROD_HAND.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulderX + 2, shoulderY + 18); ctx.lineTo(ROD_HAND.x - 16, ROD_HAND.y + 13); ctx.stroke();
  ctx.fillStyle = '#eec39a';
  ctx.beginPath(); ctx.arc(ROD_HAND.x, ROD_HAND.y, 6, 0, Math.PI * 2); ctx.fill();

  // The rod, bending under charge or tension.
  const angle = rodAngleFor(state);
  const tip = rodTip(angle);
  const bend = state.phase === 'fighting' ? state.fight.tension * 46
    : state.phase === 'charging' ? state.charge * 30 : 6;
  const midX = (ROD_HAND.x + tip.x) / 2 + bend * 0.4;
  const midY = (ROD_HAND.y + tip.y) / 2 + bend;
  ctx.strokeStyle = ['#8a6742', '#a87c4f', '#c9a86a'][state.rodTier];
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(ROD_HAND.x - 22, ROD_HAND.y + 16);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y + bend * 0.55);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#39424e';
  ctx.beginPath(); ctx.arc(ROD_HAND.x + 4, ROD_HAND.y + 13, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9d6e4';
  ctx.lineWidth = 2;
  const spin = state.reeling ? t * 14 : 0.7;
  ctx.beginPath();
  ctx.moveTo(ROD_HAND.x + 4, ROD_HAND.y + 13);
  ctx.lineTo(ROD_HAND.x + 4 + Math.cos(spin) * 11, ROD_HAND.y + 13 + Math.sin(spin) * 11);
  ctx.stroke();
  return { x: tip.x, y: tip.y + bend * 0.55 };
}

function drawLineAndBobber(ctx, state, t, tip) {
  const b = state.bobber;
  if (!b) return;
  const dipY = state.phase === 'waiting' ? b.dip * 13 : 0;
  const bobY = state.phase === 'flying' ? b.y : waterY + Math.sin(t * 2.3 + b.x * 0.02) * 2.4 + dipY;

  if (state.phase === 'fighting') {
    const f = state.fight;
    const fx = FIELD.pierEdgeX + 26 + f.distance * (f.startX - FIELD.pierEdgeX - 26);
    const leap = f.leapT > 0 ? Math.sin((1 - f.leapT / 0.62) * Math.PI) : 0;
    const fy = f.fishY - leap * 150;
    ctx.strokeStyle = f.tension > 0.82 ? 'rgba(255,120,90,0.95)' : 'rgba(240,248,250,0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    const sag = (1 - f.tension) * 46;
    ctx.quadraticCurveTo((tip.x + fx) / 2, Math.min(tip.y, fy) + sag + 30, fx, fy);
    ctx.stroke();
    return;
  }

  ctx.strokeStyle = 'rgba(240,248,250,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, bobY) + 54, b.x, bobY);
  ctx.stroke();

  if (state.phase === 'waiting') {
    // Leader down to the bait at the chosen depth.
    const baitY = waterY + state.depth;
    ctx.strokeStyle = 'rgba(230,244,248,0.55)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(b.x, bobY + 4); ctx.lineTo(b.x, baitY); ctx.stroke();
    ctx.setLineDash([]);
    const baitId = BAITS[state.baitIndex].id;
    if (baitId === 'glow') {
      const g = ctx.createRadialGradient(b.x, baitY, 1, b.x, baitY, 30);
      g.addColorStop(0, 'rgba(168,255,214,0.85)');
      g.addColorStop(1, 'rgba(168,255,214,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, baitY, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8ffe2';
      ctx.beginPath(); ctx.arc(b.x, baitY, 4.4, 0, Math.PI * 2); ctx.fill();
    } else if (baitId === 'worm') {
      ctx.strokeStyle = '#e88ca0';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      for (let i = 0; i <= 8; i += 1) {
        const px = b.x + Math.sin(i * 1.5 + t * 3) * 4;
        const py = baitY - 6 + i * 2.1;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = '#e3c188';
      ctx.beginPath(); ctx.arc(b.x, baitY, 5.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath(); ctx.arc(b.x - 1.6, baitY - 1.6, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // The bobber itself: red over white, tilting with the dip.
  ctx.save();
  ctx.translate(b.x, bobY);
  ctx.rotate(state.phase === 'waiting' ? b.dip * 0.5 : Math.sin(t * 3) * 0.14);
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d94f3c';
  ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.fill();
  ctx.fillRect(-1.6, -17, 3.2, 10);
  ctx.fillStyle = '#ffd94e';
  ctx.beginPath(); ctx.arc(0, -18, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawTrajectory(ctx, state) {
  if (state.phase !== 'charging' && state.phase !== 'idle') return;
  const charge = state.phase === 'charging' ? state.charge : 0.55;
  const tip = rodTip(state.aimAngle);
  const v = launchVelocity(charge, state.aimAngle, state.rodTier);
  ctx.fillStyle = state.phase === 'charging' ? 'rgba(255,233,168,0.9)' : 'rgba(255,233,168,0.35)';
  let x = tip.x;
  let y = tip.y;
  let vy = v.vy;
  const dt = 0.055;
  for (let i = 0; i < 44; i += 1) {
    vy += CAST_GRAVITY * dt;
    x += v.vx * dt;
    y += vy * dt;
    if (y >= waterY) {
      ctx.strokeStyle = 'rgba(255,233,168,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(Math.min(1244, x), waterY + 3, 17, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFishLayer(ctx, state, t) {
  for (const f of state.ambientFish) {
    if (state.phase === 'fighting' && f.interested) continue;
    const alpha = f.interested ? 0.96 : 0.62;
    drawFish(ctx, f.species, f.x, f.y, f.size, f.dir, f.phase, alpha);
  }
  if (state.phase === 'fighting') {
    const f = state.fight;
    const fx = FIELD.pierEdgeX + 26 + f.distance * (f.startX - FIELD.pierEdgeX - 26);
    const leap = f.leapT > 0 ? Math.sin((1 - f.leapT / 0.62) * Math.PI) : 0;
    const fy = f.fishY - leap * 150;
    const shake = f.surgeStage === 'warn' ? Math.sin(t * 46) * 3.2 : 0;
    const caught = f.catch;
    const size = 0.72 + Math.cbrt(caught.kg) * 0.62;
    ctx.save();
    ctx.translate(fx + shake, fy);
    ctx.rotate(leap > 0 ? -leap * 0.5 : Math.sin(f.wobble) * 0.09);
    ctx.translate(-fx - shake, -fy);
    if (caught.pattern === 'junk') drawJunk(ctx, caught.speciesId, fx + shake, fy, size, t);
    else drawFish(ctx, { pattern: caught.pattern, ...caught.colors }, fx + shake, fy, size, -1, f.wobble * 1.6);
    ctx.restore();
    if (f.surgeStage !== 'calm') {
      ctx.fillStyle = f.surgeStage === 'surge' ? '#ff7a5c' : '#ffd94e';
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', fx, Math.max(90, fy - 52));
    }
  }
}

function drawEffects(ctx, state) {
  for (const r of state.ripples) {
    const u = r.t / r.life;
    ctx.strokeStyle = `rgba(232,248,250,${0.65 * (1 - u)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, waterY + 3, 8 + r.max * u, 2.6 + r.max * 0.16 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(r.x, waterY + 3, 4 + r.max * 0.55 * u, 1.8 + r.max * 0.09 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = 1 - f.t / f.life;
    ctx.fillStyle = f.color;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(16,32,44,0.75)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

/** Paint the whole bay for this frame. UI panels are drawn separately, on top. */
export function drawScene(ctx, state) {
  const t = state.elapsed;
  const sky = drawSky(ctx, state, t);
  drawWater(ctx, state, t, sky);
  drawFishLayer(ctx, state, t);
  drawPier(ctx, state, t, sky);
  drawTrajectory(ctx, state);
  const tip = drawFisherAndRod(ctx, state, t, sky);
  drawLineAndBobber(ctx, state, t, tip);
  drawEffects(ctx, state);
}
