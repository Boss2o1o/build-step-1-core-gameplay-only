import { cn } from "@/lib/utils";

/**
 * The end-of-match overlay. Names the winner (or a timeout claim) and offers a
 * single "Back to Lobby" action. Uses a native <dialog open> so it is a real
 * modal surface without hand-rolled ARIA.
 */
export function WinnerOverlay({
  title,
  subtitle,
  onBackToLobby,
}: {
  title: string;
  subtitle: string;
  onBackToLobby: () => void;
}) {
  return (
    <dialog
      open
      data-ocid="match.winner_modal"
      aria-labelledby="match-winner-title"
      className="fixed inset-0 z-50 m-0 grid h-full max-h-none w-full max-w-none place-items-center border-0 bg-foreground/60 p-6 backdrop-blur-sm"
    >
      <div className="animate-pop-in w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center shadow-elevated">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-muted-foreground">
          Match Over
        </p>
        <h2
          id="match-winner-title"
          data-ocid="match.winner_title"
          className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
        <button
          type="button"
          data-ocid="match.back_to_lobby_button"
          onClick={onBackToLobby}
          className="no-touch-select mt-5 w-full rounded-[1.75rem] border-2 border-primary/40 bg-gradient-to-b from-[oklch(0.72_0.19_42)] to-primary px-6 py-3 font-display text-lg font-extrabold uppercase tracking-wide text-primary-foreground transition-smooth btn-3d hover:-translate-y-0.5 active:btn-3d-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50"
        >
          Back to Lobby
        </button>
      </div>
    </dialog>
  );
}
