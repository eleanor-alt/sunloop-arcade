// The screenshot scenes behind ?shot=start|play|pulse|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chase the nearest spark, keep clear of
// rocks, fire the pulse when one closes in), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
// The end scene's pilot does nothing at all, so gravity wins, as it would
// for a player who never touches the controls.

import { CENTER, STEP } from './config.js';
import { EVENT_OVER, EVENT_PULSE, EVENT_SHATTER, orbitHoldInput, polarToXY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './config.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 600;
const SAMPLE_STEPS = Math.round(PLAY_SECONDS / STEP);

function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Steer toward the nearest spark; dodge the nearest rock; pulse if it is close. */
function autopilot(state) {
  const ship = state.ship;
  const shipXY = polarToXY(ship.radius, ship.angle);
  let radial = 0;
  let tangential = 0;

  let spark = null;
  let sparkDistance = Infinity;
  for (const item of state.sparks) {
    const at = polarToXY(item.radius, item.angle);
    const d = Math.hypot(at.x - shipXY.x, at.y - shipXY.y);
    if (d < sparkDistance) {
      sparkDistance = d;
      spark = item;
    }
  }
  if (spark !== null) {
    radial = ship.radius > spark.radius + 8 ? -1 : ship.radius < spark.radius - 8 ? 1 : 0;
    const diff = wrapAngle(spark.angle - ship.angle);
    tangential = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  } else {
    const hold = orbitHoldInput(ship);
    radial = hold.radial;
    tangential = hold.tangential;
  }

  let threat = null;
  let threatDistance = Infinity;
  for (const rock of state.rocks) {
    const d = Math.hypot(rock.x - shipXY.x, rock.y - shipXY.y);
    if (d < threatDistance) {
      threatDistance = d;
      threat = rock;
    }
  }
  let pulse = false;
  if (threat !== null && threatDistance < 220) {
    // Only a rock actually flying at the ship is a threat; the rest can pass.
    const closing = threat.vx * (shipXY.x - threat.x) + threat.vy * (shipXY.y - threat.y);
    if (closing > 0) {
      // Flee straight away from the rock, split across the two thrust axes.
      const awayX = (shipXY.x - threat.x) / threatDistance;
      const awayY = (shipXY.y - threat.y) / threatDistance;
      const radialX = Math.cos(ship.angle);
      const radialY = Math.sin(ship.angle);
      const tangentX = -Math.sin(ship.angle);
      const tangentY = Math.cos(ship.angle);
      const radialDot = awayX * radialX + awayY * radialY;
      const tangentDot = awayX * tangentX + awayY * tangentY;
      radial = radialDot > 0.15 ? 1 : radialDot < -0.15 ? -1 : 0;
      tangential = tangentDot > 0.15 ? 1 : tangentDot < -0.15 ? -1 : 0;
      if (threatDistance < 110 && state.pulseCharges > 0 && state.pulseCooldown <= 0) pulse = true;
    }
  }
  return { radial, tangential, pulse };
}

/**
 * Set `world` to the named scene (start, play, pulse or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'pulse' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, orbitHoldInput(world.state.ship));
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, { radial: 0, tangential: 0, pulse: false }) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'pulse') {
    for (let i = 0; i < SAMPLE_STEPS * 2; i += 1) {
      const events = world.step(STEP, autopilot(world.state));
      if (events & EVENT_PULSE && events & EVENT_SHATTER) {
        // Let the shockwave ring grow for a fifth of a second, then freeze.
        for (let j = 0; j < 12; j += 1) world.step(STEP, autopilot(world.state));
        return { screen: SCREEN_PLAY, best: world.state.score };
      }
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < SAMPLE_STEPS; i += 1) {
    if (world.step(STEP, autopilot(world.state)) & EVENT_OVER) break;
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
