import {
  FENCE,
  GAME_CONFIG,
  GROUND_Y,
  PLAYER_ANCHORS,
  PLAYER_HITBOX,
  PROJECTILE_RADIUS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from "./config";
import {
  type CollisionResult,
  type PlayerId,
  type Projectile,
  SkillId,
} from "./types";

/** Launch origin: just above the thrower's head, on their side of the fence. */
export function launchOrigin(owner: PlayerId): { x: number; y: number } {
  const anchor = PLAYER_ANCHORS[owner];
  return { x: anchor.x, y: anchor.y - 96 * GAME_CONFIG.characterScale };
}

/** Convert a 0..1 power value and an aim angle into a launch velocity. */
export function launchVelocity(
  owner: PlayerId,
  power: number,
  angleDeg: number,
): { vx: number; vy: number } {
  const clamped = Math.min(1, Math.max(0, power));
  // Non-linear power curve: 0% → minThrowSpeed, 100% → maxThrowSpeed exactly.
  const curved = clamped ** GAME_CONFIG.powerCurveExponent;
  const speed =
    GAME_CONFIG.minThrowSpeed +
    (GAME_CONFIG.maxThrowSpeed - GAME_CONFIG.minThrowSpeed) * curved;
  const angle = (angleDeg * Math.PI) / 180;
  const dir = owner === "p1" ? 1 : -1;
  return {
    vx: Math.cos(angle) * speed * dir,
    vy: -Math.sin(angle) * speed,
  };
}

export function createProjectile(
  owner: PlayerId,
  power: number,
  angleDeg: number,
  skill: SkillId | null = null,
): Projectile {
  const origin = launchOrigin(owner);
  const { vx, vy } = launchVelocity(owner, power, angleDeg);
  const radius =
    skill === "giant"
      ? PROJECTILE_RADIUS * GAME_CONFIG.giantScale
      : PROJECTILE_RADIUS;
  const damage =
    skill === "giant"
      ? GAME_CONFIG.baseDamage * GAME_CONFIG.giantDamageMultiplier
      : skill === "triple"
        ? GAME_CONFIG.baseDamage * GAME_CONFIG.tripleDamageMultiplier
        : GAME_CONFIG.baseDamage;
  return {
    x: origin.x,
    y: origin.y,
    vx,
    vy,
    owner,
    trail: [{ ...origin }],
    radius,
    damage,
    skill,
    spin: 0,
  };
}

/**
 * Build the projectiles for one throw. A plain throw is a single shot; Triple
 * Spread fans three shots (short / exact / far) around the chosen aim.
 */
export function createThrow(
  owner: PlayerId,
  power: number,
  angleDeg: number,
  skill: SkillId | null,
): Projectile[] {
  if (skill !== "triple") {
    return [createProjectile(owner, power, angleDeg, skill)];
  }
  const { powerRatio, angleDeg: angleOffset } = GAME_CONFIG.tripleSpreadOffset;
  const shots: { power: number; angle: number }[] = [
    { power: power - powerRatio, angle: angleDeg - angleOffset },
    { power, angle: angleDeg },
    { power: power + powerRatio, angle: angleDeg + angleOffset },
  ];
  return shots.map((shot) =>
    createProjectile(owner, shot.power, shot.angle, SkillId.triple),
  );
}

/** Player body center used for hitbox tests. */
export function playerCenter(player: PlayerId): { x: number; y: number } {
  const anchor = PLAYER_ANCHORS[player];
  return { x: anchor.x, y: anchor.y - PLAYER_HITBOX.halfHeight };
}

function hitsPlayer(p: Projectile, player: PlayerId): boolean {
  const c = playerCenter(player);
  return (
    Math.abs(p.x - c.x) <= PLAYER_HITBOX.halfWidth + p.radius &&
    Math.abs(p.y - c.y) <= PLAYER_HITBOX.halfHeight + p.radius
  );
}

/**
 * Top of the solid wooden planks. The flag and pole drawn above this line are
 * purely decorative and never block a projectile.
 */
function fenceTop(): number {
  return GROUND_Y - GAME_CONFIG.fenceHeight;
}

function fenceLeft(): number {
  return FENCE.centerX - FENCE.width / 2;
}

function fenceRight(): number {
  return FENCE.centerX + FENCE.width / 2;
}

/**
 * Advance the projectile by `dt` seconds under gravity + wind, resolving
 * collisions. Returns the projectile (mutated copy) and any collision that
 * ended its flight.
 */
export function stepProjectile(
  p: Projectile,
  wind: number,
  dt: number,
): { projectile: Projectile; collision: CollisionResult | null } {
  const next: Projectile = { ...p, trail: p.trail };

  // Sub-step so fast projectiles cannot tunnel through the fence or a body.
  const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 6));
  const h = dt / steps;

  for (let i = 0; i < steps; i += 1) {
    next.vy += GAME_CONFIG.gravity * h;
    next.vx += wind * GAME_CONFIG.windForceMultiplier * h;
    next.x += next.vx * h;
    next.y += next.vy * h;
    // Spin proportional to travel speed so the projectile visibly tumbles.
    next.spin += (Math.hypot(next.vx, next.vy) / 60) * h;

    const target: PlayerId = next.owner === "p1" ? "p2" : "p1";
    if (hitsPlayer(next, target)) {
      return {
        projectile: next,
        collision: { kind: "hit", x: next.x, y: next.y },
      };
    }

    // Fence: a solid block from the ground up to fenceTop() (planks only —
    // the flag/pole above fenceTop() is decorative and never collides).
    const withinFenceX =
      next.x + next.radius > fenceLeft() && next.x - next.radius < fenceRight();
    if (
      withinFenceX &&
      next.y + next.radius > fenceTop() &&
      next.y < GROUND_Y
    ) {
      // Bounce off the nearest face and kill horizontal momentum.
      const fromLeft = next.x < FENCE.centerX;
      next.x = fromLeft
        ? fenceLeft() - next.radius
        : fenceRight() + next.radius;
      next.vx = -next.vx * 0.45;
      next.vy *= 0.6;
      return {
        projectile: next,
        collision: { kind: "fence", x: next.x, y: next.y },
      };
    }

    if (next.y + next.radius >= GROUND_Y) {
      next.y = GROUND_Y - next.radius;
      return {
        projectile: next,
        collision: { kind: "ground", x: next.x, y: next.y },
      };
    }

    if (
      next.x < -40 ||
      next.x > STAGE_WIDTH + 40 ||
      next.y > STAGE_HEIGHT + 40
    ) {
      return {
        projectile: next,
        collision: { kind: "out", x: next.x, y: next.y },
      };
    }
  }

  const trail = [...next.trail, { x: next.x, y: next.y }];
  next.trail = trail.length > 90 ? trail.slice(trail.length - 90) : trail;
  return { projectile: next, collision: null };
}
