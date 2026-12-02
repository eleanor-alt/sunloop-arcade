// Everything Sunloop shows, drawn on one canvas in field coordinates
// (960 x 640): the starfield, the sun, the orbit rings, the ship and its
// trail, the sparks, the rocks, the particles, the HUD and the title, pause
// and game-over screens. Nothing here changes the world; it only reads it.

import { BAND, BURN_RADIUS, CENTER, FIELD, GAME, SUN } from './config.js';
import { polarToXY } from './world.js';
import { makeRandom } from './random.js';

const TAU = Math.PI * 2;
const FONT = '"Trebuchet MS", Verdana, sans-serif';

/** The backdrop stars, fixed at load so they never jump between frames. */
const STARS = (() => {
  const random = makeRandom(20261201);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: 0.6 + random() * 1.7,
      phase: random() * TAU,
      speed: 0.6 + random() * 1.8,
    });
  }
  return stars;
})();

/** A few soft nebula blobs, also fixed, for depth behind the playfield. */
const NEBULAE = [
  { x: 140, y: 110, radius: 190, color: 'rgba(64, 48, 140, 0.20)' },
  { x: 830, y: 520, radius: 210, color: 'rgba(16, 90, 110, 0.18)' },
  { x: 820, y: 90, radius: 150, color: 'rgba(140, 48, 96, 0.14)' },
];

function drawBackground(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, '#050914');
  sky.addColorStop(0.55, '#0a1026');
  sky.addColorStop(1, '#12081f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  for (const nebula of NEBULAE) {
    const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    glow.addColorStop(0, nebula.color);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }

  for (const star of STARS) {
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * star.speed + star.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dfe8ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, time) {
  const flicker = 1 + 0.05 * Math.sin(time * 2.3) + 0.03 * Math.sin(time * 5.1);
  const glowRadius = SUN.radius * 3.4 * flicker;
  const glow = ctx.createRadialGradient(CENTER.x, CENTER.y, SUN.radius * 0.4, CENTER.x, CENTER.y, glowRadius);
  glow.addColorStop(0, 'rgba(255, 196, 80, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 120, 40, 0.22)');
  glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(CENTER.x - glowRadius, CENTER.y - glowRadius, glowRadius * 2, glowRadius * 2);

  const body = ctx.createRadialGradient(
    CENTER.x - 10, CENTER.y - 12, 4, CENTER.x, CENTER.y, SUN.radius,
  );
  body.addColorStop(0, '#fff3b0');
  body.addColorStop(0.45, '#ffd23c');
  body.addColorStop(0.8, '#ff8c1a');
  body.addColorStop(1, '#f25c05');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, SUN.radius, 0, TAU);
  ctx.fill();

  // Slow-turning corona arcs, so the sun feels alive.
  ctx.strokeStyle = 'rgba(255, 190, 70, 0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i += 1) {
    const start = time * 0.25 + (i * TAU) / 5;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, SUN.radius + 7 + 3 * Math.sin(time + i * 2), start, start + 0.9);
    ctx.stroke();
  }
}

function drawOrbitRings(ctx) {
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, BAND.min, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, BAND.max, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 90, 60, 0.55)';
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, BURN_RADIUS, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSpark(ctx, spark, time) {
  const at = polarToXY(spark.radius, spark.angle);
  const fade = spark.age > GAME.sparkLifetime - 2
    ? 0.35 + 0.65 * Math.abs(Math.sin(time * 9))
    : 1;
  const pulse = 1 + 0.18 * Math.sin(time * 3 + spark.phase);
  const size = 11 * pulse;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.globalAlpha = fade;
  ctx.shadowColor = '#ffd94a';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffe98a';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.quadraticCurveTo(size * 0.28, -size * 0.28, size, 0);
  ctx.quadraticCurveTo(size * 0.28, size * 0.28, 0, size);
  ctx.quadraticCurveTo(-size * 0.28, size * 0.28, -size, 0);
  ctx.quadraticCurveTo(-size * 0.28, -size * 0.28, 0, -size);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fffbe0';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.32, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rotation);
  ctx.fillStyle = '#8d7d6b';
  ctx.strokeStyle = '#5d5044';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const points = rock.shape.length;
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * TAU;
    const radius = rock.radius * rock.shape[i];
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(60, 48, 38, 0.8)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.3, -rock.radius * 0.15, rock.radius * 0.22, 0, TAU);
  ctx.arc(rock.radius * 0.35, rock.radius * 0.3, rock.radius * 0.16, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, state, time) {
  const ship = state.ship;
  const at = polarToXY(ship.radius, ship.angle);
  const heading = Math.atan2(
    Math.cos(ship.angle) * ship.vt - Math.sin(ship.angle) * ship.vr,
    Math.sin(ship.angle) * ship.vt + Math.cos(ship.angle) * ship.vr,
  );

  // The comet trail: a fading ribbon of the ship's last positions.
  const trail = state.trail;
  for (let i = 0; i < trail.length; i += 1) {
    const point = trail[i];
    const age = i / trail.length;
    ctx.globalAlpha = age * 0.5;
    ctx.fillStyle = age > 0.7 ? '#ffe98a' : '#ff9a3c';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2 + age * 4.5, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Blink while invulnerable, so a hit's safety window is visible.
  if (state.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;

  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(heading);
  ctx.shadowColor = '#7fe7ff';
  ctx.shadowBlur = 16;
  const flame = 10 + 5 * Math.sin(time * 26);
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(-12, 5);
  ctx.lineTo(-12 - flame, 0);
  ctx.lineTo(-12, -5);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe9ff';
  ctx.strokeStyle = '#2b6cb0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, 9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff5d8f';
  ctx.beginPath();
  ctx.arc(2, 0, 3.4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const left = 1 - p.age / p.life;
    if (p.ring) {
      ctx.globalAlpha = left * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4 * left + 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.ringRadius * (0.25 + 0.75 * (1 - left)), 0, TAU);
      ctx.stroke();
      continue;
    }
    ctx.globalAlpha = left;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * left + 0.5, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTexts(ctx, state) {
  for (const t of state.texts) {
    const left = 1 - t.age / t.life;
    ctx.globalAlpha = Math.min(1, left * 1.6);
    ctx.fillStyle = t.color;
    ctx.font = `bold ${t.size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state) {
  if (!state.banner || state.bannerTimer <= 0) return;
  const alpha = Math.min(1, state.bannerTimer / 0.6);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffe98a';
  ctx.font = `bold 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff8c1a';
  ctx.shadowBlur = 18;
  ctx.fillText(state.banner, CENTER.x, 108);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, best) {
  ctx.textBaseline = 'middle';

  // Score, top centre, with the combo underneath it.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('S C O R E', CENTER.x, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(String(state.score), CENTER.x, 50);
  if (state.combo >= 2) {
    ctx.fillStyle = state.combo >= 5 ? '#ff9a3c' : '#ffe98a';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(`COMBO x${state.combo}`, CENTER.x, 78);
    const left = Math.max(0, state.comboTimer / GAME.comboWindow);
    ctx.fillStyle = 'rgba(255, 233, 138, 0.35)';
    ctx.fillRect(CENTER.x - 40, 90, 80, 4);
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(CENTER.x - 40, 90, 80 * left, 4);
  }

  // Wave, top left, with progress to the next one.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`WAVE ${state.wave}`, 20, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = `bold 13px ${FONT}`;
  const intoWave = state.sparksCollected % GAME.sparksPerWave;
  ctx.fillText(`SPARKS ${intoWave}/${GAME.sparksPerWave}`, 20, 56);

  // Lives, top right, as hearts, with the best score beneath.
  ctx.textAlign = 'right';
  ctx.font = '22px sans-serif';
  let hearts = '';
  for (let i = 0; i < GAME.startLives; i += 1) hearts += i < state.lives ? '♥' : '♡';
  ctx.fillStyle = '#ff5d8f';
  ctx.fillText(hearts, FIELD.width - 20, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 20, 56);

  // Pulse charges, bottom centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('PULSE — SPACE OR CLICK', CENTER.x, FIELD.height - 34);
  for (let i = 0; i < GAME.pulseMax; i += 1) {
    const x = CENTER.x - ((GAME.pulseMax - 1) * 16) / 2 + i * 16;
    ctx.beginPath();
    ctx.arc(x, FIELD.height - 16, 5.5, 0, TAU);
    if (i < state.pulseCharges) {
      ctx.fillStyle = '#7fe7ff';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(127, 231, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Controls, bottom left, quiet so they never fight the game.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('← → orbit   ↑ ↓ radius   P pause   M mute', 20, FIELD.height - 16);
}

function dimOverlay(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 8, 18, ${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function panelText(ctx, lines, startY) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = startY;
  for (const line of lines) {
    ctx.fillStyle = line.color;
    ctx.font = line.font;
    if (line.glow) {
      ctx.shadowColor = line.glow;
      ctx.shadowBlur = 18;
    }
    ctx.fillText(line.text, CENTER.x, y);
    ctx.shadowBlur = 0;
    y += line.gap;
  }
}

export function drawTitle(ctx, state, best, time) {
  drawWorld(ctx, state, time);
  dimOverlay(ctx, 0.62);
  panelText(ctx, [
    { text: 'SUNLOOP', color: '#ffe98a', font: `bold 84px ${FONT}`, gap: 92, glow: '#ff8c1a' },
    { text: 'Orbit the sun. Catch the sparks. Dodge the rocks.', color: '#ffffff', font: `bold 21px ${FONT}`, gap: 44 },
    { text: 'Gravity pulls you in — thrust out to hold your orbit.', color: 'rgba(255,255,255,0.8)', font: `17px ${FONT}`, gap: 30 },
    { text: 'Sparks chain a combo up to x8. The pulse blasts rocks away.', color: 'rgba(255,255,255,0.8)', font: `17px ${FONT}`, gap: 30 },
    { text: '← → steer orbit      ↑ ↓ change radius      SPACE pulse', color: '#7fe7ff', font: `bold 16px ${FONT}`, gap: 56 },
    { text: 'PRESS ENTER OR CLICK TO LAUNCH', color: '#ffe98a', font: `bold 22px ${FONT}`, gap: 40 },
    { text: best > 0 ? `BEST SCORE  ${best}` : 'No flights yet — be the first.', color: 'rgba(255,255,255,0.65)', font: `bold 15px ${FONT}`, gap: 0 },
  ], 150);
}

export function drawPause(ctx) {
  dimOverlay(ctx, 0.55);
  panelText(ctx, [
    { text: 'PAUSED', color: '#ffffff', font: `bold 56px ${FONT}`, gap: 64 },
    { text: 'P to resume   ·   M to mute', color: 'rgba(255,255,255,0.8)', font: `18px ${FONT}`, gap: 0 },
  ], 280);
}

export function drawGameOver(ctx, state, best) {
  dimOverlay(ctx, 0.68);
  const reason = state.deathReason === 'sun'
    ? 'The sun claimed your ship.'
    : 'Shattered by a rock.';
  panelText(ctx, [
    { text: 'GAME OVER', color: '#ff6b6b', font: `bold 64px ${FONT}`, gap: 72, glow: '#ff2d55' },
    { text: reason, color: '#ffffff', font: `bold 20px ${FONT}`, gap: 52 },
    { text: `FINAL SCORE   ${state.score}`, color: '#ffe98a', font: `bold 30px ${FONT}`, gap: 44 },
    { text: `WAVE REACHED   ${state.wave}    ·    SPARKS   ${state.sparksCollected}`, color: 'rgba(255,255,255,0.85)', font: `18px ${FONT}`, gap: 44 },
    { text: state.score >= best && state.score > 0 ? '★ NEW BEST SCORE ★' : `BEST SCORE   ${best}`, color: '#7fe7ff', font: `bold 18px ${FONT}`, gap: 58 },
    { text: 'PRESS R OR ENTER TO FLY AGAIN', color: '#ffffff', font: `bold 21px ${FONT}`, gap: 0 },
  ], 170);
}

/** The playfield itself: background, sun, rings, sparks, rocks, ship, effects. */
export function drawWorld(ctx, state, time) {
  ctx.save();
  if (state.shake > 0) {
    const strength = state.shake * 9;
    ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  }
  drawBackground(ctx, time);
  drawOrbitRings(ctx);
  drawSun(ctx, time);
  for (const spark of state.sparks) drawSpark(ctx, spark, time);
  for (const rock of state.rocks) drawRock(ctx, rock);
  drawShip(ctx, state, time);
  drawParticles(ctx, state);
  drawTexts(ctx, state);
  ctx.restore();

  if (state.shake > 0.55) {
    ctx.fillStyle = `rgba(255, 40, 40, ${0.1 * state.shake})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
  drawBanner(ctx, state);
}

/** One frame of active play: the world plus the HUD. */
export function drawPlay(ctx, state, best, time) {
  drawWorld(ctx, state, time);
  drawHud(ctx, state, best);
}
