import type { PlayerSkills } from "@/backend";
import { HpBar } from "@/components/HpBar";
import { shortPrincipal } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Side = "p1" | "p2";

const SIDE_META: Record<
  Side,
  { name: string; accent: string; ring: string; chip: string }
> = {
  p1: {
    name: "Cat",
    accent: "text-primary",
    ring: "ring-primary",
    chip: "bg-[oklch(var(--player-one)/0.25)]",
  },
  p2: {
    name: "Dog",
    accent: "text-[oklch(var(--player-two))]",
    ring: "ring-[oklch(var(--player-two))]",
    chip: "bg-[oklch(var(--player-two)/0.2)]",
  },
};

function SkillDots({ skills }: { skills: PlayerSkills }) {
  const items = [
    { key: "giant", label: "Giant", state: skills.giant },
    { key: "triple", label: "Triple", state: skills.triple },
  ];
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      {items.map((item) => (
        <span
          key={item.key}
          className={cn(
            "rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide",
            item.state.used
              ? "border-border bg-muted text-muted-foreground line-through opacity-60"
              : "border-primary/40 bg-primary/10 text-foreground",
          )}
        >
          {item.label}
        </span>
      ))}
    </div>
  );
}

function PlayerCard({
  side,
  principal,
  hp,
  skills,
  active,
  isYou,
}: {
  side: Side;
  principal: string;
  hp: number;
  skills: PlayerSkills;
  active: boolean;
  isYou: boolean;
}) {
  const meta = SIDE_META[side];
  return (
    <div
      data-ocid={`match.player.${side === "p1" ? "1" : "2"}`}
      className={cn(
        "flex min-w-0 flex-1 items-start gap-2 rounded-2xl border bg-card px-2.5 py-1.5 shadow-subtle transition-smooth sm:gap-3 sm:px-3",
        active
          ? cn(
              "border-transparent ring-2 ring-offset-2 ring-offset-background",
              meta.ring,
            )
          : "border-border opacity-80",
      )}
    >
      <div
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full border-2 border-foreground/20 font-display text-sm font-extrabold sm:size-9",
          meta.chip,
          meta.accent,
        )}
        aria-hidden="true"
      >
        {side === "p1" ? "C" : "D"}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-1">
          <p
            className={cn(
              "truncate font-display text-xs font-extrabold leading-tight sm:text-sm",
              meta.accent,
            )}
          >
            {meta.name}
            {isYou && (
              <span className="ml-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                You
              </span>
            )}
          </p>
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
            {shortPrincipal(principal)}
          </span>
        </div>
        <HpBar hp={hp} />
        <SkillDots skills={skills} />
      </div>
    </div>
  );
}

/** Both players' HP, identity, remaining skills and whose turn it is. */
export function OnlineHud({
  p1,
  p2,
  p1Hp,
  p2Hp,
  p1Skills,
  p2Skills,
  currentTurn,
  mySide,
  finished,
}: {
  p1: string;
  p2: string;
  p1Hp: number;
  p2Hp: number;
  p1Skills: PlayerSkills;
  p2Skills: PlayerSkills;
  currentTurn: Side;
  mySide: Side;
  finished: boolean;
}) {
  return (
    <header className="shrink-0 border-b border-border bg-card px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] shadow-subtle">
      <div className="mx-auto flex w-full max-w-3xl items-stretch gap-2 sm:gap-3">
        <PlayerCard
          side="p1"
          principal={p1}
          hp={p1Hp}
          skills={p1Skills}
          active={!finished && currentTurn === "p1"}
          isYou={mySide === "p1"}
        />
        <PlayerCard
          side="p2"
          principal={p2}
          hp={p2Hp}
          skills={p2Skills}
          active={!finished && currentTurn === "p2"}
          isYou={mySide === "p2"}
        />
      </div>
    </header>
  );
}
