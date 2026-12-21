import { GAME_CONFIG } from "@/game/config";
import { cn } from "@/lib/utils";

/** A chunky HP track shared by the local and online player cards. */
export function HpBar({ hp }: { hp: number }) {
  const pct = Math.max(0, Math.min(100, (hp / GAME_CONFIG.maxHp) * 100));
  const tone =
    pct > 55 ? "bg-success" : pct > 25 ? "bg-warning" : "bg-destructive";
  return (
    <div className="relative h-5 w-full overflow-hidden rounded-full border-2 border-foreground/25 bg-muted">
      <div
        className={cn(
          "absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ease-out",
          tone,
        )}
        style={{ width: `${pct}%` }}
      />
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-extrabold text-foreground">
        {hp}/{GAME_CONFIG.maxHp}
      </span>
    </div>
  );
}
