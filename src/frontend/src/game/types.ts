/**
 * Shared frontend game types. This module is a leaf: it must never import
 * state.ts, physics.ts or renderer.ts, so every other game module can depend on
 * it without creating an import cycle.
 */
import { SkillId } from "@/backend";
import type { SkillState } from "@/backend";

/** The two sides of a duel. */
export type PlayerId = "p1" | "p2";

/** Match phase driven by the reducer. */
export type GamePhase = "aiming" | "flying" | "gameover";

/** Both skills for one player (generated backend type). */
export interface LocalPlayerSkills {
  giant: SkillState;
  triple: SkillState;
}

/**
 * Match state — the single source of truth for a duel. Rendering only reads
 * this; it never owns it. Keeping it a plain serializable object means online
 * turn syncing and items can be layered on later without touching the renderer.
 */
export interface MatchState {
  currentTurn: PlayerId;
  p1Hp: number;
  p2Hp: number;
  wind: number;
  gamePhase: GamePhase;
  /** Winner once gamePhase is "gameover". */
  winner: PlayerId | null;
  /** Increments on every fresh match so the loop can reset transient visuals. */
  matchId: number;
  /** Per-player skill availability; reset with every fresh match. */
  skills: Record<PlayerId, LocalPlayerSkills>;
}

export type MatchAction =
  | { type: "startMatch" }
  | { type: "beginThrow" }
  | { type: "resolveThrow"; damage: number }
  | { type: "endTurn" }
  | { type: "toggleSkill"; skill: SkillId }
  | { type: "consumeSkill" };

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: PlayerId;
  /** Trail of recent positions for the dotted arc. */
  trail: { x: number; y: number }[];
  /** Collision + visual radius (Giant throws a bigger one). */
  radius: number;
  /** Damage carried into resolveThrow when this shot lands. */
  damage: number;
  /** Which skill produced this shot (drives the art + shake weight). */
  skill: SkillId | null;
  /** Accumulated spin angle in radians, advanced from speed each step. */
  spin: number;
}

export type CollisionKind = "hit" | "fence" | "ground" | "out";

export interface CollisionResult {
  kind: CollisionKind;
  /** Where the projectile ended up (for damage numbers / impact puffs). */
  x: number;
  y: number;
}

export interface DamageNumber {
  x: number;
  y: number;
  value: number;
  age: number;
  life: number;
}

export interface HitReaction {
  player: PlayerId;
  age: number;
  life: number;
  /** Where the impact puff is drawn. */
  x: number;
  y: number;
  /** Screen-shake strength in logical px (Giant hits shake harder). */
  magnitude: number;
  /** "giant" produces a bigger puff + heavier shake. */
  kind: "normal" | "giant";
}

/** Character pose driven by the charge/throw state machine. */
export type CharacterPose = "idle" | "windup" | "throw";

export interface RenderInput {
  /** Live projectiles (Triple Spread flies three at once). */
  projectiles: Projectile[];
  /** Faint dotted path of the most recent completed throw. */
  lastTrail: { x: number; y: number }[];
  damageNumbers: DamageNumber[];
  hitReaction: HitReaction | null;
  /** Hidden wind value (-5..+5) driving flag + drift cues. */
  wind: number;
  /** Active thrower, or null when the match is over. */
  activePlayer: PlayerId | null;
  /** Chosen launch angle in degrees for the aim arrow. */
  aimAngle: number;
  /** Current pose of the active thrower. */
  pose: CharacterPose;
  /** 0..1 charge power (drives wind-up lean + tremble). */
  charge: number;
  /** 0..1 progress through the release swing (1 = finished). */
  throwProgress: number;
  /** Match phase, used for idle vs victory poses. */
  gamePhase: GamePhase;
  /** Winner once gamePhase is "gameover". */
  winner: PlayerId | null;
  time: number;
}

/** The two once-per-match special skills (generated backend enum). */
export { SkillId };
/** Per-skill lifecycle for one player (generated backend type). */
export type { SkillState };
