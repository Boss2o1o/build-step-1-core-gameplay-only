import { useCallback, useEffect, useRef, useState } from "react";
import {
  GAME_CONFIG,
  HIT_REACTION_LIFE,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  THROW_POSE_DURATION,
  TURN_END_DELAY,
} from "./config";
import { createThrow, stepProjectile } from "./physics";
import { renderStage } from "./renderer";
import { armedSkillOf } from "./state";
import type {
  CharacterPose,
  DamageNumber,
  HitReaction,
  MatchAction,
  MatchState,
  PlayerId,
  Projectile,
} from "./types";

interface UseGameLoopArgs {
  state: MatchState;
  dispatch: (action: MatchAction) => void;
  /** Chosen launch angle in degrees (20..80). */
  aimAngle: number;
}

export interface GameLoopApi {
  /** Callback ref: attach to the <canvas>. Re-runs the rAF effect on mount. */
  canvasRef: (node: HTMLCanvasElement | null) => void;
  /** 0..1 power currently shown on the bar. */
  power: number;
  isCharging: boolean;
  beginCharge: () => void;
  releaseCharge: () => void;
}

/**
 * The fixed logical world is 1000 x 500 (aspect 2:1). The canvas backing store
 * is sized to the element's CSS box at device pixel ratio, and every frame is
 * drawn through a single `setTransform` seam that maps logical units onto that
 * backing store. Because the stage frame keeps the 2:1 aspect, the scale is
 * uniform on every device, so a throw follows the identical path on mobile and
 * desktop.
 */
export function useGameLoop({
  state,
  dispatch,
  aimAngle,
}: UseGameLoopArgs): GameLoopApi {
  // The canvas element is held in state (not a plain ref) so the rAF effect
  // below re-runs the moment the element actually mounts. A one-shot `[]`
  // effect bailed on the first passive pass when the canvas was still absent,
  // leaving the loop dead: the charge UI toggled but power never oscillated and
  // release threw nothing.
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const canvasRef = useCallback((node: HTMLCanvasElement | null) => {
    setCanvasEl(node);
  }, []);
  const [power, setPower] = useState(0);
  const [isCharging, setIsCharging] = useState(false);

  // Mutable refs so the rAF loop reads fresh values without re-subscribing.
  const stateRef = useRef(state);
  stateRef.current = state;
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;
  const aimRef = useRef(aimAngle);
  aimRef.current = aimAngle;

  const powerRef = useRef(0);
  const chargingRef = useRef(false);
  const powerDirRef = useRef(1);

  const projectilesRef = useRef<Projectile[]>([]);
  const lastTrailRef = useRef<{ x: number; y: number }[]>([]);
  const damageRef = useRef<DamageNumber[]>([]);
  const hitRef = useRef<HitReaction | null>(null);
  const turnEndAtRef = useRef<number | null>(null);
  const lastMatchIdRef = useRef(state.matchId);

  // Pose state for the active thrower.
  const poseRef = useRef<CharacterPose>("idle");
  const throwStartRef = useRef<number | null>(null);

  const beginCharge = useCallback(() => {
    const s = stateRef.current;
    if (s.gamePhase !== "aiming" || chargingRef.current) return;
    chargingRef.current = true;
    powerRef.current = 0;
    powerDirRef.current = 1;
    poseRef.current = "windup";
    setPower(0);
    setIsCharging(true);
  }, []);

  const releaseCharge = useCallback(() => {
    if (!chargingRef.current) return;
    chargingRef.current = false;
    setIsCharging(false);
    const s = stateRef.current;
    if (s.gamePhase !== "aiming") {
      poseRef.current = "idle";
      return;
    }
    const owner: PlayerId = s.currentTurn;
    const skill = armedSkillOf(s, owner);
    // A new throw replaces the previous throw's persistent trail.
    lastTrailRef.current = [];
    projectilesRef.current = createThrow(
      owner,
      powerRef.current,
      aimRef.current,
      skill,
    );
    // The throw is spent: drop the charge so the next turn starts from 0%.
    powerRef.current = 0;
    powerDirRef.current = 1;
    setPower(0);
    poseRef.current = "throw";
    throwStartRef.current = performance.now();
    dispatchRef.current({ type: "beginThrow" });
    if (skill) dispatchRef.current({ type: "consumeSkill" });
  }, []);

  // Reset transient visuals whenever a fresh match starts.
  useEffect(() => {
    if (state.matchId !== lastMatchIdRef.current) {
      lastMatchIdRef.current = state.matchId;
      projectilesRef.current = [];
      lastTrailRef.current = [];
      damageRef.current = [];
      hitRef.current = null;
      turnEndAtRef.current = null;
      chargingRef.current = false;
      powerRef.current = 0;
      poseRef.current = "idle";
      throwStartRef.current = null;
      setPower(0);
      setIsCharging(false);
    }
  }, [state.matchId]);

  // A new turn always begins with an empty power bar.
  const turnKey = `${state.matchId}:${state.currentTurn}`;
  const lastTurnKeyRef = useRef(turnKey);
  useEffect(() => {
    if (lastTurnKeyRef.current === turnKey) return;
    lastTurnKeyRef.current = turnKey;
    chargingRef.current = false;
    powerRef.current = 0;
    powerDirRef.current = 1;
    poseRef.current = "idle";
    throwStartRef.current = null;
    setPower(0);
    setIsCharging(false);
  }, [turnKey]);

  // The loop (re)attaches whenever the canvas element mounts. `canvasEl` is set
  // by the callback ref, so this effect runs once the element exists and tears
  // down cleanly when it unmounts.
  useEffect(() => {
    const canvas = canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();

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
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      // Power oscillation while charging.
      if (chargingRef.current) {
        let next =
          powerRef.current +
          powerDirRef.current * (GAME_CONFIG.powerBarSpeed / 100) * dt;
        if (next >= 1) {
          next = 1;
          powerDirRef.current = -1;
        } else if (next <= 0) {
          next = 0;
          powerDirRef.current = 1;
        }
        powerRef.current = next;
        setPower(next);
      }

      // Throw pose eases back to idle once the swing finishes.
      if (poseRef.current === "throw" && throwStartRef.current !== null) {
        if ((now - throwStartRef.current) / 1000 >= THROW_POSE_DURATION) {
          poseRef.current = "idle";
          throwStartRef.current = null;
        }
      }

      // Projectile integration (one or three in flight).
      if (projectilesRef.current.length > 0) {
        const survivors: Projectile[] = [];
        let anyResolved = false;
        for (const proj of projectilesRef.current) {
          const { projectile, collision } = stepProjectile(proj, s.wind, dt);
          if (!collision) {
            survivors.push(projectile);
            continue;
          }
          anyResolved = true;
          // Keep the most recent finished flight as the persistent trail.
          lastTrailRef.current = projectile.trail;
          if (collision.kind === "hit") {
            const target: PlayerId = proj.owner === "p1" ? "p2" : "p1";
            const isGiant = proj.skill === "giant";
            damageRef.current = [
              ...damageRef.current,
              {
                x: collision.x,
                y: collision.y,
                value: Math.round(proj.damage),
                age: 0,
                life: 1.1,
              },
            ];
            hitRef.current = {
              player: target,
              age: 0,
              life: HIT_REACTION_LIFE,
              x: collision.x,
              y: collision.y,
              magnitude: isGiant ? 14 : 6,
              kind: isGiant ? "giant" : "normal",
            };
            dispatchRef.current({
              type: "resolveThrow",
              damage: proj.damage,
            });
          }
        }
        projectilesRef.current = survivors;
        // Only start the turn-end countdown once every shot has resolved.
        if (anyResolved && survivors.length === 0) {
          turnEndAtRef.current = now + TURN_END_DELAY;
        }
      }

      // Advance transient visuals.
      if (damageRef.current.length > 0) {
        damageRef.current = damageRef.current
          .map((d) => ({ ...d, age: d.age + dt }))
          .filter((d) => d.age < d.life);
      }
      if (hitRef.current) {
        const age = hitRef.current.age + dt;
        hitRef.current =
          age < hitRef.current.life ? { ...hitRef.current, age } : null;
      }

      // End the turn after the impact settles.
      if (turnEndAtRef.current !== null && now >= turnEndAtRef.current) {
        turnEndAtRef.current = null;
        if (stateRef.current.gamePhase === "flying") {
          dispatchRef.current({ type: "endTurn" });
        }
      }

      // Draw in logical space, scaled to the backing store. The stage frame
      // holds the 2:1 aspect, so this scale is uniform (no distortion).
      const scaleX = canvas.width / STAGE_WIDTH;
      const scaleY = canvas.height / STAGE_HEIGHT;
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      const throwProgress =
        poseRef.current === "throw" && throwStartRef.current !== null
          ? Math.min(
              1,
              (now - throwStartRef.current) / 1000 / THROW_POSE_DURATION,
            )
          : 1;
      renderStage(ctx, {
        projectiles: projectilesRef.current,
        lastTrail: lastTrailRef.current,
        damageNumbers: damageRef.current,
        hitReaction: hitRef.current,
        wind: s.wind,
        activePlayer: s.gamePhase === "aiming" ? s.currentTurn : null,
        aimAngle: aimRef.current,
        pose: poseRef.current,
        charge: powerRef.current,
        throwProgress,
        gamePhase: s.gamePhase,
        winner: s.winner,
        time: now,
      });

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [canvasEl]);

  return {
    canvasRef,
    power,
    isCharging,
    beginCharge,
    releaseCharge,
  };
}
