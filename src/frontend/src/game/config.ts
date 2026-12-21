/**
 * All gameplay tuning lives here. Every value below drives real behavior:
 * change it and the game plays differently.
 *
 * The world is a FIXED logical 1000 x 500 space that is scaled to fit any
 * screen (see useGameLoop's ctx.setTransform seam). The same constants are
 * mirrored by the backend's deterministic simulation, so an online throw
 * replays identically on every device.
 */

/** Fixed logical world size; the stage scales to fit its container. */
export const STAGE_WIDTH = 1000;
export const STAGE_HEIGHT = 500;

/** Ground line (y) in logical space. */
export const GROUND_Y = 500;

/** Player anchor points (feet on the ground line), near the world edges. */
export const PLAYER_ANCHORS = {
  p1: { x: 96, y: GROUND_Y },
  p2: { x: 904, y: GROUND_Y },
} as const;

/** Horizontal distance between the two players, in logical px. */
const PLAYER_DISTANCE = Math.abs(PLAYER_ANCHORS.p2.x - PLAYER_ANCHORS.p1.x);

const GRAVITY = 900;

/**
 * Calibration factors for the throw speed model. maxThrowSpeed is derived from
 * the real player distance and gravity so a mid-power 45° throw lands on the
 * opponent; minThrowSpeed is a fraction of that max.
 */
const MAX_SPEED_FACTOR = 1.45;
const MIN_SPEED_RATIO = 0.35;
/**
 * Power→speed curve exponent. The raw linear range overshoots at mid power, so
 * the power percentage is mapped through power^k: endpoints stay exactly
 * minThrowSpeed (0%) and maxThrowSpeed (100%), while ~65%–70% lands on the
 * opponent and 100% overshoots.
 */
const POWER_CURVE_EXPONENT = 1.65;

const MAX_THROW_SPEED = MAX_SPEED_FACTOR * Math.sqrt(PLAYER_DISTANCE * GRAVITY);
const MIN_THROW_SPEED = MIN_SPEED_RATIO * MAX_THROW_SPEED;

export const GAME_CONFIG = {
  /** Downward acceleration in logical px / s². */
  gravity: GRAVITY,
  /** How strongly the current wind (in -5..+5 units) pushes a projectile. */
  windForceMultiplier: 26,
  /** Multiplier on sqrt(distance * gravity) that sets the 100% power speed. */
  maxSpeedFactor: MAX_SPEED_FACTOR,
  /** minThrowSpeed as a fraction of maxThrowSpeed. */
  minSpeedRatio: MIN_SPEED_RATIO,
  /** Exponent of the power→speed curve (endpoints fixed at min/max speed). */
  powerCurveExponent: POWER_CURVE_EXPONENT,
  /** Launch speed (px/s) at 0% power, derived from the player distance. */
  minThrowSpeed: MIN_THROW_SPEED,
  /** Launch speed (px/s) at 100% power, derived from the player distance. */
  maxThrowSpeed: MAX_THROW_SPEED,
  /** Default launch angle above horizontal, in degrees. */
  launchAngle: 45,
  /** Aim slider bounds, in degrees. */
  minAimAngle: 20,
  maxAimAngle: 80,
  /** Power-bar sweep speed in percent per second (0→100→0). */
  powerBarSpeed: 95,
  /** Fence height as a fraction of the stage height (kept under ~30%). */
  fenceHeightRatio: 0.24,
  /** Fence height in logical px, measured up from the ground line. */
  fenceHeight: Math.round(STAGE_HEIGHT * 0.24),
  /** Starting HP for both players. */
  maxHp: 100,
  /** Damage dealt by a direct hit. */
  baseDamage: 25,
  /** Character draw + hitbox scale (1 = original size). */
  characterScale: 0.55,

  /** Giant skill: projectile visual + collision radius multiplier. */
  giantScale: 2,
  /** Giant skill: damage multiplier applied to baseDamage. */
  giantDamageMultiplier: 1.5,
  /** Triple Spread skill: damage multiplier applied to baseDamage per shot. */
  tripleDamageMultiplier: 0.6,
  /** Triple Spread skill: how the three shots fan out around the exact aim. */
  tripleSpreadOffset: {
    /** Fraction of power added/subtracted for the far/short shots. */
    powerRatio: 0.1,
    /** Degrees added/subtracted for the far/short shots. */
    angleDeg: 4,
  },
} as const;

export type GameConfig = typeof GAME_CONFIG;

/** Fence geometry in logical space. */
export const FENCE = {
  centerX: STAGE_WIDTH / 2,
  width: 72,
  postWidth: 20,
} as const;

/**
 * Hitbox half-extents around each player's body center, already scaled by
 * GAME_CONFIG.characterScale so hit detection matches the smaller art.
 */
export const PLAYER_HITBOX = {
  halfWidth: 46 * GAME_CONFIG.characterScale,
  halfHeight: 62 * GAME_CONFIG.characterScale,
} as const;

/** Projectile radius in logical px. */
export const PROJECTILE_RADIUS = 13;

/** Wind range, inclusive. */
export const WIND_MIN = -5;
export const WIND_MAX = 5;

/**
 * Deterministic wind roll in -5..5 derived from the match id and sequence
 * number. Mirrors the backend's `rollWind` exactly so a replayed match shows
 * the same wind the server rolled.
 */
export function rollWindFor(matchId: number, seq: number): number {
  const mixed = (matchId * 1103515245 + seq * 12345 + 7919) % 11;
  return mixed - 5;
}

/* ------------------------------------------------------------------------- */
/* Turn / animation timing (shared by the local loop and the online stage).   */
/* ------------------------------------------------------------------------- */

/** Pause after the last shot resolves before the turn hands over. */
export const TURN_END_DELAY = 900;
/** Seconds the release swing takes before easing back to idle. */
export const THROW_POSE_DURATION = 0.28;
/** Seconds a hit recoil (squash + dizzy stars) lasts. */
export const HIT_REACTION_LIFE = 0.8;
/** Milliseconds the online stage spends animating a replayed shot's flight. */
export const FLIGHT_MS = 620;

/* ------------------------------------------------------------------------- */
/* Canvas palette. Literal colors for the procedural cartoon art.             */
/* ------------------------------------------------------------------------- */

export const COLORS = {
  outline: "#5a3a22",
  skyTop: "#8fd3f4",
  skyBottom: "#cdeefb",
  hillFar: "#a8d98a",
  hillNear: "#7cc45a",
  grass: "#5fae43",
  grassDark: "#4a9134",
  wood: "#d99a4e",
  woodDark: "#b97a34",
  woodLight: "#eab877",
  cat: "#f0a04b",
  catDark: "#d9822b",
  catLight: "#fbe3c4",
  dog: "#f3e6d0",
  dogPatch: "#c98a52",
  dogEar: "#a86a3a",
} as const;
