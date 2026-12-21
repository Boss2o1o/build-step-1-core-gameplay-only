import { GameStage } from "@/components/GameStage";
import { LocalSkillButton } from "@/components/LocalSkillButton";
import { PlayerPill } from "@/components/PlayerPill";
import { Slider } from "@/components/ui/slider";
import { GAME_CONFIG } from "@/game/config";
import { SkillId, createMatch, matchReducer } from "@/game/state";
import { useGameLoop } from "@/game/useGameLoop";
import { cn } from "@/lib/utils";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";

/**
 * The offline same-screen 2P game. This is the original hot-seat experience,
 * extracted from App so both the local screen and (later) the online screen can
 * reuse the exact same stage, HUD and controls. It makes no backend calls.
 */
export function LocalGame() {
  const [state, dispatch] = useReducer(matchReducer, undefined, () =>
    createMatch(),
  );
  const [aimAngle, setAimAngle] = useState<number>(GAME_CONFIG.launchAngle);
  const { canvasRef, power, isCharging, beginCharge, releaseCharge } =
    useGameLoop({
      state,
      dispatch,
      aimAngle,
    });

  const canThrow = state.gamePhase === "aiming";
  const powerPct = Math.round(power * 100);

  // Every turn (and every fresh match) begins from the calibrated default angle.
  const turnKey = `${state.matchId}:${state.currentTurn}`;
  const lastTurnKeyRef = useRef(turnKey);
  if (lastTurnKeyRef.current !== turnKey) {
    lastTurnKeyRef.current = turnKey;
    if (aimAngle !== GAME_CONFIG.launchAngle) {
      setAimAngle(GAME_CONFIG.launchAngle);
    }
  }

  // A release anywhere on the window throws. `releaseCharge` is idempotent and
  // guards on the loop's own charging ref, so we call it unconditionally on
  // every pointerup/pointercancel — no React-state mirror that could be stale
  // before the next render. This is the authoritative release path, so a
  // pointer released outside the button (or after a drag) still launches.
  useEffect(() => {
    const onUp = () => releaseCharge();
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [releaseCharge]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      if (!canThrow) return;
      // No pointer capture: the window-level pointerup/pointercancel handler
      // owns the release, so a drag off the button can never lose the throw.
      beginCharge();
    },
    [beginCharge, canThrow],
  );

  const playAgain = useCallback(() => {
    dispatch({ type: "startMatch" });
  }, []);

  const activeSkills = state.skills[state.currentTurn];
  const toggleSkill = useCallback((skill: SkillId) => {
    dispatch({ type: "toggleSkill", skill });
  }, []);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background no-touch-select">
      {/* Compact header: player cards only, active card highlighted */}
      <header className="shrink-0 border-b border-border bg-card px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-subtle">
        <div className="mx-auto flex w-full max-w-3xl items-stretch gap-2 sm:gap-3">
          <PlayerPill
            player="p1"
            hp={state.p1Hp}
            active={
              state.currentTurn === "p1" && state.gamePhase !== "gameover"
            }
          />
          <PlayerPill
            player="p2"
            hp={state.p2Hp}
            active={
              state.currentTurn === "p2" && state.gamePhase !== "gameover"
            }
          />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-2 overflow-hidden px-3 py-2 sm:gap-3 sm:px-4">
        {/* Stage — the fixed 1000x500 logical world, held at 2:1 */}
        <GameStage canvasRef={canvasRef} ocid="game.canvas_target" />

        {/* Controls */}
        <div className="flex shrink-0 flex-col gap-2 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:gap-3">
          {/* Skill row — active player's once-per-match skills */}
          <div
            data-ocid="game.skill_row"
            className="flex items-center gap-2"
            aria-label="Special skills for the active player"
          >
            <span className="shrink-0 font-display text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
              Skills
            </span>
            <LocalSkillButton
              skill={SkillId.giant}
              state={activeSkills.giant}
              disabled={!canThrow}
              onToggle={toggleSkill}
            />
            <LocalSkillButton
              skill={SkillId.triple}
              state={activeSkills.triple}
              disabled={!canThrow}
              onToggle={toggleSkill}
            />
          </div>

          {/* Aim slider */}
          <div className="flex items-center gap-3">
            <span className="shrink-0 font-display text-xs font-extrabold uppercase tracking-widest text-muted-foreground">
              Aim
            </span>
            <Slider
              data-ocid="game.aim_slider"
              aria-label="Aim angle in degrees"
              min={GAME_CONFIG.minAimAngle}
              max={GAME_CONFIG.maxAimAngle}
              step={1}
              value={[aimAngle]}
              onValueChange={(v) =>
                setAimAngle(v[0] ?? GAME_CONFIG.launchAngle)
              }
              disabled={!canThrow}
              className="flex-1"
            />
            <span
              data-ocid="hud.aim_value"
              className="w-12 shrink-0 text-right font-display text-sm font-extrabold text-foreground"
            >
              {aimAngle}°
            </span>
          </div>

          {/* Power bar */}
          <div className="flex flex-col gap-1">
            <div className="relative h-8 overflow-hidden rounded-full border-2 border-foreground/25 bg-muted shadow-inner">
              <div
                data-ocid="hud.power_bar"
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
            data-ocid="game.throw_button"
            disabled={!canThrow}
            onPointerDown={handlePointerDown}
            onContextMenu={(e) => e.preventDefault()}
            className={cn(
              "no-touch-select w-full select-none rounded-[1.75rem] border-2 border-primary/40 bg-gradient-to-b from-[oklch(0.72_0.19_42)] to-primary px-6 py-4 font-display text-xl font-extrabold uppercase tracking-wide text-primary-foreground transition-smooth sm:text-2xl",
              "hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
              canThrow
                ? "btn-3d active:btn-3d-pressed"
                : "cursor-not-allowed opacity-60",
              // Stay enabled while charging (a disabled button would swallow the
              // pointerup); show the held state as a pressed look instead.
              canThrow && isCharging && "btn-3d-pressed scale-[0.98]",
              canThrow && !isCharging && "animate-pulse-soft",
            )}
          >
            {isCharging ? "RELEASE!" : "HOLD TO THROW"}
          </button>
        </div>
      </main>

      {/* Winner overlay */}
      {state.gamePhase === "gameover" && state.winner && (
        <dialog
          open
          data-ocid="winner.modal"
          aria-labelledby="winner-title"
          className="fixed inset-0 z-50 m-0 grid h-full max-h-none w-full max-w-none place-items-center border-0 bg-foreground/60 p-6 backdrop-blur-sm"
        >
          <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center shadow-elevated">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-muted-foreground">
              Match Over
            </p>
            <h2
              id="winner-title"
              className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground"
            >
              {state.winner === "p1" ? "Player 1 Wins!" : "Player 2 Wins!"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {state.winner === "p1"
                ? "The Cat cleared the fence."
                : "The Dog cleared the fence."}
            </p>
            <button
              type="button"
              data-ocid="winner.play_again_button"
              onClick={playAgain}
              className="no-touch-select mt-5 w-full rounded-[1.75rem] border-2 border-primary/40 bg-gradient-to-b from-[oklch(0.72_0.19_42)] to-primary px-6 py-3 font-display text-lg font-extrabold uppercase tracking-wide text-primary-foreground transition-smooth btn-3d hover:-translate-y-0.5 active:btn-3d-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50"
            >
              Play Again
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
