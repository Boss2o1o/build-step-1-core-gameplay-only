import type { SkillId } from "@/backend";
import { SkillButton } from "@/components/online/SkillButton";
import { Slider } from "@/components/ui/slider";
import { GAME_CONFIG } from "@/game/config";
import { SkillId as Skill } from "@/game/state";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useRef, useState } from "react";

interface ThrowControlsProps {
  canThrow: boolean;
  aimAngle: number;
  onAimChange: (angle: number) => void;
  armedSkill: SkillId | null;
  giantUsed: boolean;
  tripleUsed: boolean;
  onToggleSkill: (skill: SkillId) => void;
  /** Called on release with the exact power (0..1) and chosen angle. */
  onThrow: (power: number, angle: number) => void;
  submitting: boolean;
}

/**
 * The local player's throw controls: aim slider, oscillating power bar and the
 * HOLD TO THROW button. Releasing submits the throw to the backend — nothing is
 * simulated locally as authoritative.
 */
export function ThrowControls({
  canThrow,
  aimAngle,
  onAimChange,
  armedSkill,
  giantUsed,
  tripleUsed,
  onToggleSkill,
  onThrow,
  submitting,
}: ThrowControlsProps) {
  const [power, setPower] = useState(0);
  const [isCharging, setIsCharging] = useState(false);

  const powerRef = useRef(0);
  const dirRef = useRef(1);
  const chargingRef = useRef(false);
  const aimRef = useRef(aimAngle);
  aimRef.current = aimAngle;
  const canThrowRef = useRef(canThrow);
  canThrowRef.current = canThrow;
  const onThrowRef = useRef(onThrow);
  onThrowRef.current = onThrow;

  const beginCharge = useCallback(() => {
    if (!canThrowRef.current || chargingRef.current) return;
    chargingRef.current = true;
    powerRef.current = 0;
    dirRef.current = 1;
    setPower(0);
    setIsCharging(true);
  }, []);

  const releaseCharge = useCallback(() => {
    if (!chargingRef.current) return;
    chargingRef.current = false;
    setIsCharging(false);
    const released = powerRef.current;
    powerRef.current = 0;
    dirRef.current = 1;
    setPower(0);
    if (!canThrowRef.current) return;
    onThrowRef.current(released, aimRef.current);
  }, []);

  // The power bar oscillates 0→100→0 while charging.
  useEffect(() => {
    if (!isCharging) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let next =
        powerRef.current +
        dirRef.current * (GAME_CONFIG.powerBarSpeed / 100) * dt;
      if (next >= 1) {
        next = 1;
        dirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        dirRef.current = 1;
      }
      powerRef.current = next;
      setPower(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isCharging]);

  // A release anywhere on the window throws; the button stays enabled while
  // charging so a drag-off still launches (a disabled button swallows pointerup).
  useEffect(() => {
    const onUp = () => releaseCharge();
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [releaseCharge]);

  // A new turn always begins from a clean bar.
  useEffect(() => {
    if (canThrow) return;
    chargingRef.current = false;
    powerRef.current = 0;
    dirRef.current = 1;
    setPower(0);
    setIsCharging(false);
  }, [canThrow]);

  const powerPct = Math.round(power * 100);
  const throwDisabled = !canThrow || submitting;

  return (
    <div className="flex shrink-0 flex-col gap-2 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:gap-3">
      <div
        data-ocid="match.skill_row"
        className="flex items-center gap-2"
        aria-label="Special skills for the active player"
      >
        <span className="shrink-0 font-display text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
          Skills
        </span>
        <SkillButton
          skill={Skill.giant}
          used={giantUsed}
          armed={armedSkill === Skill.giant}
          disabled={!canThrow}
          onToggle={onToggleSkill}
        />
        <SkillButton
          skill={Skill.triple}
          used={tripleUsed}
          armed={armedSkill === Skill.triple}
          disabled={!canThrow}
          onToggle={onToggleSkill}
        />
      </div>

      <div className="flex items-center gap-3">
        <span className="shrink-0 font-display text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
          Aim
        </span>
        <Slider
          data-ocid="match.aim_slider"
          aria-label="Aim angle in degrees"
          min={GAME_CONFIG.minAimAngle}
          max={GAME_CONFIG.maxAimAngle}
          step={1}
          value={[aimAngle]}
          onValueChange={(v) => onAimChange(v[0] ?? GAME_CONFIG.launchAngle)}
          disabled={!canThrow}
          className="flex-1"
        />
        <span
          data-ocid="match.aim_value"
          className="w-12 shrink-0 text-right font-display text-sm font-extrabold text-foreground"
        >
          {aimAngle}°
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <div className="relative h-8 overflow-hidden rounded-full border-2 border-foreground/25 bg-muted shadow-inner">
          <div
            data-ocid="match.power_bar"
            className="h-full rounded-full bg-gradient-to-r from-primary via-accent to-warning transition-[width] duration-75 ease-linear"
            style={{ width: `${powerPct}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-extrabold text-foreground drop-shadow-sm">
            {powerPct}%
          </span>
        </div>
        <span className="text-center text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
          Power
        </span>
      </div>

      <button
        type="button"
        data-ocid="match.throw_button"
        disabled={throwDisabled}
        onPointerDown={(e) => {
          e.preventDefault();
          beginCharge();
        }}
        onContextMenu={(e) => e.preventDefault()}
        className={cn(
          "no-touch-select w-full select-none rounded-[1.75rem] border-2 border-primary/40 bg-gradient-to-b from-[oklch(0.72_0.19_42)] to-primary px-6 py-4 font-display text-xl font-extrabold uppercase tracking-wide text-primary-foreground transition-smooth sm:text-2xl",
          "hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
          canThrow
            ? "btn-3d active:btn-3d-pressed"
            : "cursor-not-allowed opacity-60",
          canThrow && isCharging && "btn-3d-pressed scale-[0.98]",
          canThrow && !isCharging && !submitting && "animate-pulse-soft",
        )}
      >
        {submitting ? "THROWING…" : isCharging ? "RELEASE!" : "HOLD TO THROW"}
      </button>
    </div>
  );
}
