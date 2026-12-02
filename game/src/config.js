// Sunloop: every number that tunes the game lives here, so the feel can be
// changed in one place. The playfield is a fixed 960 x 640 logical field,
// letterboxed onto whatever window the browser gives us.
export const FIELD = { width: 960, height: 640 };
export const CENTER = { x: 480, y: 320 };

/** The sun at the middle of the field. */
export const SUN = { radius: 46 };
/** Ship centre closer than this burns: one life, and a hard shove back out. */
export const BURN_RADIUS = SUN.radius + 16;
/** The band the ship is meant to fly in; the outer edge is a soft wall. */
export const BAND = { min: 96, max: 300 };

export const SHIP = {
  radius: 12,
  /** Radial thrust, pixels per second squared. */
  thrustRadial: 150,
  /** Tangential thrust, pixels per second squared. */
  thrustTangential: 135,
  /** How fast the ship's radial speed bleeds off on its own. */
  radialDamping: 0.55,
  /** How fast the ship's orbital speed bleeds off on its own. */
  tangentialDamping: 0.06,
};

/** Inward pull: accel = GRAVITY / r^2, so it bites hardest near the sun. */
export const GRAVITY = 1458000;
/** Circular-orbit speed at the middle of the band, where a new ship starts. */
export const ORBIT_SPEED = 92;

export const GAME = {
  startLives: 3,
  /** Seconds of blinking safety after a hit. */
  invulnerableSeconds: 2,
  /** Sparks needed to raise the wave by one. */
  sparksPerWave: 12,
  /** Points for one spark, before the multiplier. */
  sparkPoints: 10,
  /** Points for one rock blasted by a pulse. */
  pulseKillPoints: 5,
  /** Bonus on reaching a new wave, times the new wave number. */
  waveBonus: 25,
  /** Seconds a spark stays catchable before it fades. */
  sparkLifetime: 9,
  /** Seconds after a catch during which the next catch raises the combo. */
  comboWindow: 3.5,
  comboMax: 8,
  /** How many sparks the field tries to keep around at once. */
  sparkTarget: 5,
  sparkSpawnSeconds: 1.1,
  /** Pulse charges: start, most ever held, and one extra per wave. */
  pulseStart: 3,
  pulseMax: 5,
  pulseRadius: 140,
  pulseCooldown: 0.8,
  /** Radius inside which a spark counts as caught. */
  catchRadius: 28,
};

/** Asteroid tuning, scaled by wave where noted. */
export const ROCK = {
  radiusMin: 12,
  radiusMax: 26,
  /** Spawn gap in seconds at wave 1, shrinking to this floor. */
  spawnSecondsStart: 2.8,
  spawnSecondsMin: 0.7,
  spawnShrinkPerWave: 0.16,
  speedMin: 40,
  speedMax: 72,
  speedPerWave: 7,
  /** A shower (a burst from one side) starts at this wave, then every wave. */
  showerFromWave: 2,
  showerExtraPerWave: 1,
};

/** Fixed-step physics: the world advances in slices of this size. */
export const STEP = 1 / 60;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSE = 'pause';
