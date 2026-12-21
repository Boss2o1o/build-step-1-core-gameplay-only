import type { SkillId } from "@/backend";
import { cn } from "@/lib/utils";

const SKILL_META: Record<SkillId, { label: string; hint: string }> = {
  giant: { label: "GIANT", hint: "2x size, 1.5x damage" },
  triple: { label: "TRIPLE", hint: "3 shots, 0.6x each" },
};

/**
 * One of the two once-per-match skills. Availability comes from the backend's
 * per-player skill state; the local player can arm a skill only on their turn.
 */
export function SkillButton({
  skill,
  used,
  armed,
  disabled,
  onToggle,
}: {
  skill: SkillId;
  used: boolean;
  armed: boolean;
  disabled: boolean;
  onToggle: (skill: SkillId) => void;
}) {
  const meta = SKILL_META[skill];
  const isArmed = armed && !used;
  const isDisabled = disabled || used;
  return (
    <button
      type="button"
      data-ocid={`match.skill.${skill}`}
      aria-pressed={isArmed}
      aria-label={`${meta.label} skill — ${meta.hint}${used ? " (used)" : isArmed ? " (armed)" : ""}`}
      disabled={isDisabled}
      onClick={() => onToggle(skill)}
      onContextMenu={(e) => e.preventDefault()}
      className={cn(
        "no-touch-select flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        used &&
          "cursor-not-allowed border-border bg-muted text-muted-foreground opacity-50 line-through",
        !used &&
          isArmed &&
          "border-primary bg-primary text-primary-foreground shadow-[0_0_0_3px_oklch(var(--primary)/0.35)] scale-[1.02]",
        !used &&
          !isArmed &&
          "border-foreground/25 bg-card text-foreground hover:border-primary/60 hover:bg-accent/40 active:scale-95",
        !used && disabled && "cursor-not-allowed opacity-60",
      )}
    >
      <span className="truncate">{meta.label}</span>
      {used && (
        <span className="shrink-0 text-[9px] font-bold tracking-normal">
          USED
        </span>
      )}
    </button>
  );
}
