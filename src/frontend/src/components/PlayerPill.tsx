import { HpBar } from "@/components/HpBar";
import type { PlayerId } from "@/game/types";
import { cn } from "@/lib/utils";

const PLAYER_META: Record<
  PlayerId,
  { name: string; accent: string; ring: string }
> = {
  p1: { name: "Player 1", accent: "text-primary", ring: "ring-primary" },
  p2: {
    name: "Player 2",
    accent: "text-[oklch(var(--player-two))]",
    ring: "ring-[oklch(var(--player-two))]",
  },
};

/** Local hot-seat player card: avatar, name and HP bar. */
export function PlayerPill({
  player,
  hp,
  active,
}: {
  player: PlayerId;
  hp: number;
  active: boolean;
}) {
  const meta = PLAYER_META[player];
  return (
    <div
      data-ocid={`hud.player.${player === "p1" ? "1" : "2"}`}
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2 rounded-2xl border bg-card px-2.5 py-1.5 shadow-subtle transition-smooth sm:gap-3 sm:px-3",
        active
          ? cn(
              "border-transparent ring-2 ring-offset-2 ring-offset-background",
              meta.ring,
            )
          : "border-border opacity-70",
      )}
    >
      <div
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full border-2 border-foreground/20 sm:size-9",
          player === "p1"
            ? "bg-[oklch(var(--player-one)/0.25)]"
            : "bg-[oklch(var(--player-two)/0.2)]",
        )}
        aria-hidden="true"
      >
        {player === "p1" ? (
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 9 5.5 4 9 7h6l3.5-3L20 9v6a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6Z" />
            <circle cx="9.5" cy="12" r="0.9" fill="currentColor" />
            <circle cx="14.5" cy="12" r="0.9" fill="currentColor" />
            <path d="M12 14.5v1.5M10 17h4" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M7 8c0-2 1.5-3.5 3.5-3.5h3C15.5 4.5 17 6 17 8v1h1.5a2 2 0 0 1 0 4H17v3a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4V8Z" />
            <circle cx="10" cy="10" r="0.9" fill="currentColor" />
            <circle cx="14" cy="10" r="0.9" fill="currentColor" />
            <path d="M12 12.5v1.5M10.5 15.5h3" />
          </svg>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate font-display text-xs font-extrabold leading-tight sm:text-sm",
            meta.accent,
          )}
        >
          {meta.name}
        </p>
        <HpBar hp={hp} />
      </div>
    </div>
  );
}
