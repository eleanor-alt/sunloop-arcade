// Sunloop's entry point: the canvas, the fixed-step loop, the screens
// (title, play, pause, game over) and the screenshot mode behind
// ?shot=start|play|pulse|end. The game itself lives in world.js (rules) and
// render.js (drawing); this file only wires them to the browser.

import { FIELD, SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE, STEP } from './config.js';
import { createWorld, EVENT_COLLECT, EVENT_HIT, EVENT_OVER, EVENT_PULSE, EVENT_SHATTER, EVENT_WAVE, orbitHoldInput } from './world.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { drawGameOver, drawPause, drawPlay, drawTitle } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'sunloop-best';
const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isSafeInteger(seedParam) ? seedParam >>> 0 : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;

const audio = makeAudio();
const input = makeInput(canvas);
const world = createWorld(seed);

let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch {
  best = 0;
}

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    /* private mode or no storage: the best score just lives for this visit */
  }
}

function announce(text) {
  statusLine.textContent = text;
}

/** Fit the fixed 960 x 640 field into the window, letterboxed. */
function fitCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const scale = Math.min(width / FIELD.width, height / FIELD.height) * ratio;
  const offsetX = (canvas.width - FIELD.width * scale) / 2;
  const offsetY = (canvas.height - FIELD.height * scale) / 2;
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

window.addEventListener('keydown', () => audio.unlock(), { once: false });
canvas.addEventListener('mousedown', () => audio.unlock());

function playEvents(events) {
  if (events & EVENT_COLLECT) audio.collect(world.state.score === 0 ? 1 : world.state.combo);
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_WAVE) audio.waveUp(world.state.wave);
  if (events & EVENT_PULSE) audio.pulse();
  if (events & EVENT_SHATTER) audio.shatter();
}

function startRun() {
  world.reset((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  input.clearPressed();
  audio.launch();
  audio.startPad();
  announce(`Wave 1. Score 0. ${world.state.lives} lives.`);
  return SCREEN_PLAY;
}

function endRun() {
  audio.stopPad();
  audio.gameOver();
  if (world.state.score > best) {
    best = world.state.score;
    saveBest();
  }
  announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
}

let screen = SCREEN_TITLE;

// A handle for automated play-testing only (?debug=1): the world and the
// current screen, so a test can read the score and lives without guessing
// from pixels. Never used by the game itself.
if (params.has('debug')) {
  window.__sunloop = { world, getScreen: () => screen };
}

// ---- screenshot mode: stage one frozen scene and paint it, nothing moves ----
if (shotName !== null) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = Math.max(best, staged.best);
  world.state.best = best;
  const displayTime = world.state.time;
  const paint = () => {
    if (screen === SCREEN_TITLE) drawTitle(ctx, world.state, best, displayTime);
    else if (screen === SCREEN_OVER) {
      drawPlay(ctx, world.state, best, displayTime);
      drawGameOver(ctx, world.state, best);
    } else drawPlay(ctx, world.state, best, displayTime);
  };
  paint();
  window.requestAnimationFrame(paint);
} else {
  // ---- live game ----
  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    window.requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;

    if (input.consume('m')) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE) {
      world.step(STEP, orbitHoldInput(world.state.ship));
      if (input.consume('Enter') || input.pulseFired()) {
        screen = startRun();
      }
      drawTitle(ctx, world.state, best, world.state.time);
      return;
    }

    if (screen === SCREEN_PAUSE) {
      if (input.consume('p', 'Enter')) {
        screen = SCREEN_PLAY;
        input.clearPressed();
      }
      drawPlay(ctx, world.state, best, world.state.time);
      drawPause(ctx);
      return;
    }

    if (screen === SCREEN_OVER) {
      if (input.consume('r', 'Enter') || input.pulseFired()) {
        screen = startRun();
      }
      drawPlay(ctx, world.state, best, world.state.time);
      drawGameOver(ctx, world.state, best);
      return;
    }

    // SCREEN_PLAY: advance the world in fixed slices, then draw.
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      const events = world.step(STEP, {
        radial: input.radial(),
        tangential: input.tangential(),
        pulse: input.pulseFired(),
      });
      playEvents(events);
      accumulator -= STEP;
      steps += 1;
      if (events & EVENT_OVER) {
        endRun();
        screen = SCREEN_OVER;
        break;
      }
    }
    if (input.consume('p')) {
      screen = SCREEN_PAUSE;
      input.clearPressed();
    }
    drawPlay(ctx, world.state, best, world.state.time);
  }
  window.requestAnimationFrame(frame);
}
