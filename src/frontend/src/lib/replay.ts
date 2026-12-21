import type { ShotRecord } from "@/backend";
import { GROUND_Y, PLAYER_ANCHORS, STAGE_WIDTH } from "@/game/config";
import { SkillId } from "@/game/state";
import type { PlayerId } from "@/game/types";

/**
 * Deterministic client-side replay of a backend throw.
 *
 * The backend simulates in the fixed logical world 1000 x 500 with integer
 * fixed-point math (scale 1000, gravity 1 per step², step = 1). This module
 * reproduces that exact path from a stored ShotRecord so both clients animate
 * the identical trajectory the server resolved.
 */

const SCALE = 1000;
const GRAVITY = 1;
const MIN_SPEED = 9;
const MAX_SPEED = 26;
const MAX_STEPS = 4000;

const PLAYER_HALF_W = 24;
const PLAYER_TOP = 380;
const FENCE_HALF_W = 6;
const FENCE_TOP = 300;
const FENCE_X = STAGE_WIDTH / 2;

/** Integer cosine lookup (scale 1000) for whole degrees 0..90. */
const COS_TABLE = [
  1000, 999, 998, 995, 990, 983, 974, 962, 946, 927, 921, 891, 866, 839, 809,
  777, 743, 707, 669, 629, 588, 545, 500, 454, 407, 358, 309, 259, 208, 156,
  105, 52, 0,
];

function cosDeg(deg: number): number {
  return COS_TABLE[Math.min(90, Math.max(0, deg))];
}

function sinDeg(deg: number): number {
  return cosDeg(90 - Math.min(90, Math.max(0, deg)));
}

export interface ReplayPoint {
  x: number;
  y: number;
}

export interface ReplayResult {
  /** Sampled path from launch to impact (logical world coordinates). */
  path: ReplayPoint[];
  impactX: number;
  impactY: number;
  /** True when the shot struck the opponent's body box. */
  hit: boolean;
}

/** Which side of the fixed world the shooter occupies. */
export function shooterSide(
  shooter: PlayerId | { toText(): string },
  p1: PlayerId | { toText(): string },
): "p1" | "p2" {
  const shooterText = typeof shooter === "string" ? shooter : shooter.toText();
  const p1Text = typeof p1 === "string" ? p1 : p1.toText();
  return shooterText === p1Text ? "p1" : "p2";
}

/**
 * Replay one shot. `p1` is the match's player-one principal so the shooter's
 * side (and therefore launch direction) is resolved exactly as the backend did.
 */
export function replayShot(
  shot: ShotRecord,
  p1: PlayerId | { toText(): string },
): ReplayResult {
  const isP1 = shooterSide(shot.shooter, p1) === "p1";
  const startX: number = isP1 ? PLAYER_ANCHORS.p1.x : PLAYER_ANCHORS.p2.x;
  const targetX: number = isP1 ? PLAYER_ANCHORS.p2.x : PLAYER_ANCHORS.p1.x;
  const dir = isP1 ? 1 : -1;

  const angle = Math.min(80, Math.max(20, Number(shot.angle)));
  const power = Math.min(100, Math.max(0, Number(shot.power)));
  const wind = Number(shot.wind);

  const speed = MIN_SPEED + Math.floor(((MAX_SPEED - MIN_SPEED) * power) / 100);
  const vx0 = Math.floor((speed * cosDeg(angle)) / SCALE);
  const vy0 = Math.floor((speed * sinDeg(angle)) / SCALE);

  const path: ReplayPoint[] = [];
  let impactX = startX;
  let impactY = GROUND_Y;
  let hit = false;

  for (let i = 0; i <= MAX_STEPS; i += 1) {
    const xOff = Math.floor((vx0 * i + Math.floor((wind * i * i) / 2)) / SCALE);
    const x = startX + dir * xOff;
    const yOff = Math.floor(
      (vy0 * i - Math.floor((GRAVITY * i * i) / 2)) / SCALE,
    );
    const y = GROUND_Y - yOff;

    path.push({ x, y });
    impactX = x;
    impactY = y;

    if (y >= GROUND_Y) {
      impactY = GROUND_Y;
      break;
    }
    if (
      x >= FENCE_X - FENCE_HALF_W &&
      x <= FENCE_X + FENCE_HALF_W &&
      y >= FENCE_TOP
    ) {
      impactX = FENCE_X;
      break;
    }
    if (
      x >= targetX - PLAYER_HALF_W &&
      x <= targetX + PLAYER_HALF_W &&
      y >= PLAYER_TOP
    ) {
      hit = true;
      break;
    }
  }

  return { path, impactX, impactY, hit };
}

/** The skill carried by a shot, in the game's local skill vocabulary. */
export function shotSkill(shot: ShotRecord): SkillId | null {
  if (!shot.skill) return null;
  return shot.skill === SkillId.giant ? SkillId.giant : SkillId.triple;
}
