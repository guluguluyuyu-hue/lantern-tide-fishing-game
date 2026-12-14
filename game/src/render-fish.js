// Procedural fish: every species is drawn from its colours and pattern — body, wagging
// tail, fins, eye, stripes/spots/whiskers/glow — so the bay needs no image files at all.

function bodyPath(ctx, L, H) {
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.28, -H * 0.62, -L * 0.18, -H * 0.58, -L * 0.42, -H * 0.16);
  ctx.bezierCurveTo(-L * 0.5, 0, -L * 0.5, 0, -L * 0.42, H * 0.16);
  ctx.bezierCurveTo(-L * 0.18, H * 0.58, L * 0.28, H * 0.62, L * 0.5, 0);
  ctx.closePath();
}

function drawPattern(ctx, fish, L, H, phase) {
  ctx.save();
  bodyPath(ctx, L, H);
  ctx.clip();
  // Belly light from below, back shade from above.
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.22)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0)');
  grad.addColorStop(1, fish.belly);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = grad;
  ctx.fillRect(-L / 2, -H / 2, L, H);
  ctx.globalAlpha = 1;

  if (fish.pattern === 'stripes') {
    ctx.fillStyle = fish.accent;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 4; i += 1) {
      const x = L * (0.22 - i * 0.17);
      ctx.beginPath();
      ctx.moveTo(x, -H * 0.55);
      ctx.quadraticCurveTo(x - L * 0.05, 0, x, H * 0.55);
      ctx.lineTo(x - L * 0.07, H * 0.55);
      ctx.quadraticCurveTo(x - L * 0.12, 0, x - L * 0.07, -H * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (fish.pattern === 'spots') {
    ctx.fillStyle = fish.accent;
    const spots = [[0.3, -0.18, 0.16], [0.08, 0.14, 0.2], [-0.16, -0.2, 0.15], [-0.3, 0.1, 0.12], [0.18, 0.26, 0.1]];
    for (const [sx, sy, sr] of spots) {
      ctx.beginPath();
      ctx.ellipse(sx * L, sy * H, sr * H, sr * H * 0.8, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fish.pattern === 'glow' || fish.pattern === 'long') {
    // A dotted lantern-line along the flank; it pulses gently.
    const pulse = 0.65 + Math.sin(phase * 2.4) * 0.35;
    ctx.fillStyle = fish.accent;
    for (let i = 0; i < 6; i += 1) {
      const x = L * (0.34 - i * 0.14);
      ctx.globalAlpha = pulse * (1 - i * 0.1);
      ctx.beginPath();
      ctx.arc(x, H * 0.08, H * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Scale sheen.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(L * (0.16 - i * 0.18), 0, H * 0.34, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw one fish centred at (x, y), facing `dir` (1 right, -1 left).
 * `fish` carries pattern + colours; `size` 1 ≈ 64px long; `phase` wags the tail.
 */
export function drawFish(ctx, fish, x, y, size, dir, phase, alpha = 1) {
  const long = fish.pattern === 'long';
  const L = 66 * size * (long ? 1.75 : 1);
  const H = 27 * size * (long ? 0.52 : 1);
  const wag = Math.sin(phase * 3.1) * 0.32;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;

  if (fish.pattern === 'glow') {
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, L * 0.85);
    halo.addColorStop(0, 'rgba(255,214,110,0.5)');
    halo.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, L * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail, wagging around its root.
  ctx.save();
  ctx.translate(-L * 0.42, 0);
  ctx.rotate(wag);
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.3, -H * 0.62, -L * 0.34, -H * 0.7);
  ctx.quadraticCurveTo(-L * 0.22, 0, -L * 0.34, H * 0.7);
  ctx.quadraticCurveTo(-L * 0.3, H * 0.62, 0, 0);
  ctx.fill();
  ctx.restore();

  // Dorsal fin.
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.16, -H * 0.42);
  ctx.quadraticCurveTo(-L * 0.05, -H * (long ? 0.5 : 0.85), -L * 0.26, -H * 0.34);
  ctx.quadraticCurveTo(-L * 0.02, -H * 0.3, L * 0.16, -H * 0.42);
  ctx.fill();

  // Body and pattern.
  bodyPath(ctx, L, H);
  ctx.fillStyle = fish.body;
  ctx.fill();
  drawPattern(ctx, fish, L, H, phase);
  bodyPath(ctx, L, H);
  ctx.strokeStyle = 'rgba(10,30,40,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Pectoral fin, rowing.
  ctx.save();
  ctx.translate(L * 0.14, H * 0.22);
  ctx.rotate(0.5 + Math.sin(phase * 3.1 + 1) * 0.35);
  ctx.fillStyle = fish.fin;
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.ellipse(-L * 0.07, H * 0.1, L * 0.11, H * 0.16, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(10,30,40,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(L * 0.3, 0, H * 0.36, -1.15, 1.15);
  ctx.stroke();
  ctx.fillStyle = '#10222e';
  ctx.beginPath();
  ctx.arc(L * 0.37, -H * 0.14, Math.max(2, H * 0.1), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(L * 0.385, -H * 0.18, Math.max(0.8, H * 0.035), 0, Math.PI * 2);
  ctx.fill();

  if (fish.pattern === 'whiskers') {
    ctx.strokeStyle = fish.accent;
    ctx.lineWidth = 1.8;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.48, H * 0.08 * s);
      ctx.quadraticCurveTo(L * 0.66, H * 0.3 * s, L * 0.6, H * 0.62 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(L * 0.46, H * 0.16 * s);
      ctx.quadraticCurveTo(L * 0.58, H * 0.44 * s, L * 0.48, H * 0.72 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The bay's non-fish offerings, drawn just as proudly. */
export function drawJunk(ctx, id, x, y, size, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(phase * 1.4) * 0.14);
  ctx.scale(size, size);
  if (id === 'boot') {
    ctx.fillStyle = '#7a5c42';
    ctx.beginPath();
    ctx.moveTo(-12, -26);
    ctx.lineTo(4, -26);
    ctx.lineTo(4, 6);
    ctx.quadraticCurveTo(22, 10, 24, 20);
    ctx.lineTo(24, 26);
    ctx.lineTo(-12, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a3826';
    ctx.fillRect(-13, 22, 38, 6);
    ctx.fillRect(-13, -30, 18, 7);
  } else {
    // Drowned tin lantern, still faintly lit.
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    halo.addColorStop(0, 'rgba(255,217,122,0.55)');
    halo.addColorStop(1, 'rgba(255,217,122,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d6050';
    ctx.lineWidth = 3;
    ctx.strokeRect(-13, -18, 26, 36);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.ellipse(0, 2, 6, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -24, 7, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}
