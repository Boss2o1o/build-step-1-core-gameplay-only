import { formatCountdown } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The 30-second turn countdown, derived from the backend's turnDeadline. It
 * turns urgent in the last 10 seconds and shows a "time's up" state at zero.
 */
export function TurnTimer({
  seconds,
  isMyTurn,
}: {
  seconds: number;
  isMyTurn: boolean;
}) {
  const urgent = seconds <= 10;
  return (
    <div
      data-ocid="match.timer"
      aria-live="polite"
      aria-label={`${seconds} seconds left in the turn`}
      className={cn(
        "flex items-center gap-1.5 rounded-full border-2 px-3 py-1 font-display text-sm font-extrabold tabular-nums transition-smooth",
        seconds === 0
          ? "border-destructive/50 bg-destructive/10 text-destructive"
          : urgent
            ? "border-destructive/40 bg-destructive/10 text-destructive"
            : "border-foreground/20 bg-card text-foreground",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2M9 2h6" />
      </svg>
      <span>{formatCountdown(seconds)}</span>
      <span className="text-[10px] font-bold uppercase tracking-wide opacity-80">
        {seconds === 0 ? "Time's up" : isMyTurn ? "Your turn" : "Their turn"}
      </span>
    </div>
  );
}
