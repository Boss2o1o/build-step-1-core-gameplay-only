import { GameStage } from "@/components/GameStage";
import {
  FLIGHT_MS,
  GROUND_Y,
  HIT_REACTION_LIFE,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  THROW_POSE_DURATION,
} from "@/game/config";
import { renderStage } from "@/game/renderer";
import { SkillId } from "@/game/state";
import type {
  CharacterPose,
  DamageNumber,
  HitReaction,
  PlayerId,
  Projectile,
} from "@/game/types";
import { useEffect, useRef } from "react";

export interface ReplayShot {
  /** Monotonic key so a repeated seq never re-triggers the animation. */
  key: string;
  path: { x: number; y: number }[];
  impactX: number;
  impactY: number;
  hit: boolean;
  shooter: PlayerId;
  damage: number;
  giant: boolean;
}

interface OnlineStageProps {
  wind: number;
  activePlayer: PlayerId | null;
  aimAngle: number;
  pose: CharacterPose;
  charge: number;
  winner: PlayerId | null;
  finished: boolean;
  /** The most recent backend shot to animate, or null when idle. */
  replay: ReplayShot | null;
  onReplayDone: () => void;
}

/**
 * Renders the shared v4 stage in the fixed 1000x500 logical world, scaled to
 * the 2:1 stage frame. It never simulates a throw itself: it animates the path
 * the backend already resolved (via replayShot) so both clients see the exact
 * same trajectory, then reports completion so the page can settle the turn.
 */
export function OnlineStage({
  wind,
  activePlayer,
  aimAngle,
  pose,
  charge,
  winner,
  finished,
  replay,
  onReplayDone,
}: OnlineStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live render inputs read by the rAF loop without re-subscribing.
  const windRef = useRef(wind);
  windRef.current = wind;
  const activeRef = useRef(activePlayer);
  activeRef.current = activePlayer;
  const aimRef = useRef(aimAngle);
  aimRef.current = aimAngle;
  const poseRef = useRef(pose);
  poseRef.current = pose;
  const chargeRef = useRef(charge);
  chargeRef.current = charge;
  const winnerRef = useRef(winner);
  winnerRef.current = winner;
  const finishedRef = useRef(finished);
  finishedRef.current = finished;

  const replayRef = useRef<ReplayShot | null>(null);
  const replayStartRef = useRef<number | null>(null);
  const doneRef = useRef(onReplayDone);
  doneRef.current = onReplayDone;

  // A new replay request starts the flight animation from the top.
  useEffect(() => {
    if (!replay) return;
    replayRef.current = replay;
    replayStartRef.current = performance.now();
  }, [replay]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const frame = (now: number) => {
      const projectiles: Projectile[] = [];
      let lastTrail: { x: number; y: number }[] = [];
      const damageNumbers: DamageNumber[] = [];
      let hitReaction: HitReaction | null = null;
      let throwProgress = 1;
      let poseNow = poseRef.current;

      const shot = replayRef.current;
      if (shot && replayStartRef.current !== null) {
        const elapsed = now - replayStartRef.current;
        const t = Math.min(1, elapsed / FLIGHT_MS);
        const idx = Math.min(
          shot.path.length - 1,
          Math.floor(t * (shot.path.length - 1)),
        );
        const point = shot.path[idx];
        const landed = t >= 1;

        if (!landed) {
          // The projectile in flight, with a short trailing arc.
          const trail = shot.path.slice(Math.max(0, idx - 24), idx + 1);
          projectiles.push({
            x: point.x,
            y: point.y,
            vx: 0,
            vy: 0,
            owner: shot.shooter,
            trail,
            radius: shot.giant ? 26 : 13,
            damage: shot.damage,
            skill: shot.giant ? SkillId.giant : null,
            spin: elapsed / 90,
          });
          poseNow = "throw";
          throwProgress = Math.min(1, elapsed / 1000 / THROW_POSE_DURATION);
        } else {
          // Impact: keep the full arc as the persistent trail, then settle.
          lastTrail = shot.path;
          if (shot.hit) {
            const target: PlayerId = shot.shooter === "p1" ? "p2" : "p1";
            damageNumbers.push({
              x: shot.impactX,
              y: shot.impactY,
              value: shot.damage,
              age: 0,
              life: 1.1,
            });
            hitReaction = {
              player: target,
              age: 0,
              life: HIT_REACTION_LIFE,
              x: shot.impactX,
              y: shot.impactY,
              magnitude: shot.giant ? 14 : 6,
              kind: shot.giant ? "giant" : "normal",
            };
          }
          if (elapsed >= FLIGHT_MS + 520) {
            replayRef.current = null;
            replayStartRef.current = null;
            doneRef.current();
          }
        }
      }

      const scaleX = canvas.width / STAGE_WIDTH;
      const scaleY = canvas.height / STAGE_HEIGHT;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      renderStage(ctx, {
        projectiles,
        lastTrail,
        damageNumbers,
        hitReaction,
        wind: windRef.current,
        activePlayer: activeRef.current,
        aimAngle: aimRef.current,
        pose: poseNow,
        charge: chargeRef.current,
        throwProgress,
        gamePhase: finishedRef.current ? "gameover" : "aiming",
        winner: winnerRef.current,
        time: now,
      });

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return <GameStage canvasRef={canvasRef} ocid="match.canvas_target" />;
}

/** Exposed for callers that need the ground line for layout math. */
export const STAGE_GROUND_Y = GROUND_Y;
