// Sunloop's simulation: one ship in orbit around a sun, the gravity that
// pulls it in, the sparks it catches, the rocks it dodges and the waves that
// keep raising the stakes. Pure logic, no drawing and no sound: step() takes
// an input ({radial, tangential, pulse}) and returns a bitmask of events, so
// the caller can play sounds and the screenshot stager can drive it blind.

import { BAND, BURN_RADIUS, CENTER, FIELD, GAME, GRAVITY, ORBIT_SPEED, ROCK, SHIP, STEP } from './config.js';
import { makeRandom, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_COLLECT = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_PULSE = 16;
export const EVENT_SHATTER = 32;
export const EVENT_SHOWER = 64;

export const DEATH_ROCK = 'rock';
export const DEATH_SUN = 'sun';

const TAU = Math.PI * 2;

function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

/** Polar (r, angle) to field coordinates. */
export function polarToXY(radius, angle) {
  return { x: CENTER.x + radius * Math.cos(angle), y: CENTER.y + radius * Math.sin(angle) };
}

function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function createWorld(seed) {
  let random = makeRandom(seed);
  const initialState = () => ({
    seed,
    time: 0,
    score: 0,
    best: 0,
    lives: GAME.startLives,
    wave: 1,
    sparksCollected: 0,
    combo: 0,
    comboTimer: 0,
    pulseCharges: GAME.pulseStart,
    pulseCooldown: 0,
    invulnerable: 0,
    shake: 0,
    over: false,
    deathReason: null,
    ship: { radius: 200, angle: -Math.PI / 2, vr: 0, vt: ORBIT_SPEED },
    sparks: [],
    rocks: [],
    particles: [],
    texts: [],
    /** Recent ship positions, for the comet trail the renderer draws. */
    trail: [],
    trailTick: 0,
    sparkTimer: 0.4,
    rockTimer: 1.6,
    showerTimer: -1,
    showerAngle: 0,
    banner: null,
    bannerTimer: 0,
  });
  const state = initialState();

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * TAU;
      const power = range(random, speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        age: 0, life: range(random, 0.35, 0.8),
        color, size: range(random, 2, 4.5),
      });
    }
  }

  function floatText(x, y, text, color, size = 18) {
    state.texts.push({ x, y, text, color, size, age: 0, life: 1.1 });
  }

  function spawnSpark() {
    const angle = random() * TAU;
    const radius = range(random, BAND.min + 14, BAND.max - 16);
    state.sparks.push({ angle, radius, age: 0, drift: range(random, -8, 8), phase: random() * TAU });
  }

  function spawnRock(fromAngle = null, speedBoost = 0) {
    const angle = fromAngle === null ? random() * TAU : fromAngle + range(random, -0.35, 0.35);
    const start = polarToXY(range(random, 330, 390), angle);
    const target = polarToXY(range(random, BAND.min, BAND.max - 20), angle + Math.PI + range(random, -0.5, 0.5));
    const speed = range(random, ROCK.speedMin, ROCK.speedMax) + ROCK.speedPerWave * (state.wave - 1) + speedBoost;
    const dx = target.x - start.x;
    const dy = target.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    state.rocks.push({
      x: start.x, y: start.y,
      vx: (dx / length) * speed,
      vy: (dy / length) * speed,
      radius: range(random, ROCK.radiusMin, ROCK.radiusMax),
      spin: range(random, -1.6, 1.6),
      rotation: random() * TAU,
      age: 0,
      // A fixed jagged outline, rolled once at spawn so the rock keeps its shape.
      shape: Array.from({ length: 8 }, () => range(random, 0.72, 1.18)),
    });
  }

  function loseLife(reason, x, y) {
    state.lives -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.invulnerable = GAME.invulnerableSeconds;
    state.shake = 1;
    state.deathReason = reason;
    burst(x, y, reason === DEATH_SUN ? '#ff9a3c' : '#ff5d5d', 26, 190);
    if (state.lives <= 0) {
      // No floating text on the fatal hit: the game-over panel names the
      // reason, and the text would sit underneath it.
      state.over = true;
      state.best = Math.max(state.best, state.score);
      return EVENT_HIT | EVENT_OVER;
    }
    floatText(x, y - 24, reason === DEATH_SUN ? 'TOO CLOSE TO THE SUN!' : 'ROCK HIT!', '#ff6b6b', 20);
    return EVENT_HIT;
  }

  function collectSpark(spark, index) {
    state.sparks.splice(index, 1);
    state.sparksCollected += 1;
    state.combo = state.comboTimer > 0 ? Math.min(GAME.comboMax, state.combo + 1) : 1;
    state.comboTimer = GAME.comboWindow;
    const points = GAME.sparkPoints * state.combo;
    state.score += points;
    const at = polarToXY(spark.radius, spark.angle);
    burst(at.x, at.y, '#ffd94a', 14, 120);
    floatText(at.x, at.y - 14, `+${points}`, '#ffe98a', state.combo >= 4 ? 22 : 17);
    const wave = 1 + Math.floor(state.sparksCollected / GAME.sparksPerWave);
    if (wave !== state.wave) {
      state.wave = wave;
      const bonus = GAME.waveBonus * wave;
      state.score += bonus;
      state.pulseCharges = Math.min(GAME.pulseMax, state.pulseCharges + 1);
      state.banner = `WAVE ${wave}  +${bonus}`;
      state.bannerTimer = 2.2;
      if (wave >= ROCK.showerFromWave) {
        state.showerTimer = 1.6;
        state.showerAngle = random() * TAU;
      }
      return EVENT_COLLECT | EVENT_WAVE;
    }
    return EVENT_COLLECT;
  }

  function firePulse() {
    if (state.pulseCharges <= 0 || state.pulseCooldown > 0) return EVENT_NONE;
    state.pulseCharges -= 1;
    state.pulseCooldown = GAME.pulseCooldown;
    const ship = polarToXY(state.ship.radius, state.ship.angle);
    state.particles.push({
      x: ship.x, y: ship.y, vx: 0, vy: 0, age: 0, life: 0.45,
      color: '#7fe7ff', size: 0, ring: true, ringRadius: GAME.pulseRadius,
    });
    let shattered = 0;
    for (let i = state.rocks.length - 1; i >= 0; i -= 1) {
      const rock = state.rocks[i];
      if (distance(ship.x, ship.y, rock.x, rock.y) <= GAME.pulseRadius + rock.radius) {
        burst(rock.x, rock.y, '#b8c4d4', 12, 150);
        state.score += GAME.pulseKillPoints;
        shattered += 1;
        state.rocks.splice(i, 1);
      }
    }
    if (shattered > 0) {
      floatText(ship.x, ship.y - 34, `+${GAME.pulseKillPoints * shattered}`, '#7fe7ff', 18);
      return EVENT_PULSE | EVENT_SHATTER;
    }
    return EVENT_PULSE;
  }

  function step(dt, input) {
    if (state.over) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;
    const ship = state.ship;

    // --- physics: gravity in, centrifugal force out, thrust where told ---
    const gravity = GRAVITY / (ship.radius * ship.radius);
    const centrifugal = (ship.vt * ship.vt) / ship.radius;
    const radialAccel = -gravity + centrifugal + SHIP.thrustRadial * input.radial;
    ship.vr += radialAccel * dt;
    ship.vr *= Math.exp(-SHIP.radialDamping * dt);
    ship.vt += SHIP.thrustTangential * input.tangential * dt;
    ship.vt *= Math.exp(-SHIP.tangentialDamping * dt);
    ship.radius += ship.vr * dt;
    ship.angle += (ship.vt / ship.radius) * dt;
    state.trailTick += 1;
    if (state.trailTick % 2 === 0) {
      const at = polarToXY(ship.radius, ship.angle);
      state.trail.push({ x: at.x, y: at.y });
      if (state.trail.length > 26) state.trail.shift();
    }

    // The dark beyond the band is a soft wall, not a death.
    if (ship.radius > BAND.max + 8) {
      ship.radius = BAND.max + 8;
      ship.vr = -Math.abs(ship.vr) * 0.4;
    }
    // The sun is not.
    if (ship.radius < BURN_RADIUS) {
      ship.radius = BURN_RADIUS + 4;
      ship.vr = 280;
      ship.vt *= 0.7;
      const at = polarToXY(ship.radius, ship.angle);
      if (state.invulnerable <= 0) events |= loseLife(DEATH_SUN, at.x, at.y);
    }

    if (input.pulse) events |= firePulse();

    // --- timers ---
    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.pulseCooldown > 0) state.pulseCooldown -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    // --- sparks: spawn, drift, fade, catch ---
    state.sparkTimer -= dt;
    if (state.sparkTimer <= 0 && state.sparks.length < 7) {
      spawnSpark();
      state.sparkTimer = GAME.sparkSpawnSeconds * range(random, 0.7, 1.3);
    }
    const shipXY = polarToXY(ship.radius, ship.angle);
    for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
      const spark = state.sparks[i];
      spark.age += dt;
      spark.angle += (spark.drift / spark.radius) * dt;
      if (spark.age > GAME.sparkLifetime) {
        state.sparks.splice(i, 1);
        continue;
      }
      const at = polarToXY(spark.radius, spark.angle);
      if (distance(shipXY.x, shipXY.y, at.x, at.y) < GAME.catchRadius) {
        events |= collectSpark(spark, i);
      }
    }

    // --- rocks: spawn, fly, collide ---
    state.rockTimer -= dt;
    if (state.rockTimer <= 0) {
      spawnRock();
      const gap = Math.max(
        ROCK.spawnSecondsMin,
        ROCK.spawnSecondsStart - ROCK.spawnShrinkPerWave * (state.wave - 1),
      );
      state.rockTimer = gap * range(random, 0.75, 1.25);
    }
    if (state.showerTimer > 0) {
      state.showerTimer -= dt;
      if (state.showerTimer <= 0) {
        const count = 5 + ROCK.showerExtraPerWave * state.wave;
        for (let i = 0; i < count; i += 1) spawnRock(state.showerAngle, 26);
        state.banner = 'COMET SHOWER!';
        state.bannerTimer = 1.8;
        events |= EVENT_SHOWER;
      }
    }
    for (let i = state.rocks.length - 1; i >= 0; i -= 1) {
      const rock = state.rocks[i];
      rock.age += dt;
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      const fromCentre = distance(CENTER.x, CENTER.y, rock.x, rock.y);
      if (fromCentre > 440 || rock.age > 30) {
        state.rocks.splice(i, 1);
        continue;
      }
      if (state.invulnerable <= 0 && distance(shipXY.x, shipXY.y, rock.x, rock.y) < rock.radius + SHIP.radius) {
        events |= loseLife(DEATH_ROCK, shipXY.x, shipXY.y);
        state.rocks.splice(i, 1);
      }
    }

    // --- cosmetic particles and floating text ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-2 * dt);
      p.vy *= Math.exp(-2 * dt);
      if (p.age >= p.life) state.particles.splice(i, 1);
    }
    for (let i = state.texts.length - 1; i >= 0; i -= 1) {
      const t = state.texts[i];
      t.age += dt;
      t.y -= 26 * dt;
      if (t.age >= t.life) state.texts.splice(i, 1);
    }

    return events;
  }

  function reset(nextSeed) {
    const keepBest = state.best;
    const useSeed = nextSeed === undefined ? state.seed : nextSeed;
    random = makeRandom(useSeed);
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, initialState());
    state.seed = useSeed;
    state.best = keepBest;
  }

  return {
    state,
    step,
    reset,
    /** The fixed physics slice the loop advances the world by. */
    stepSize: STEP,
  };
}

/**
 * The input that holds a steady orbit at `targetRadius` with `targetSpeed`:
 * the title screen's demo flight and the screenshot stager's starting point.
 */
export function orbitHoldInput(ship, targetRadius = 205, targetSpeed = ORBIT_SPEED) {
  const radial = ship.radius > targetRadius + 6 ? -1 : ship.radius < targetRadius - 6 ? 1 : 0;
  const tangential = ship.vt > targetSpeed + 8 ? -1 : ship.vt < targetSpeed - 8 ? 1 : 0;
  return { radial, tangential, pulse: false };
}

/** The field's corners, for clamping anything drawn in field coordinates. */
export function fieldBounds() {
  return { left: 0, top: 0, right: FIELD.width, bottom: FIELD.height };
}
