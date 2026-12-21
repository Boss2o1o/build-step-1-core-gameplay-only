import { SignInButton } from "@/components/InternetIdentity";
import { useAppNav } from "@/lib/appNav";
import { shortPrincipal } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useState } from "react";

/** A chunky toy-box mascot: cat vs dog over a wooden fence, drawn inline. */
function FenceMascot() {
  return (
    <svg
      viewBox="0 0 220 120"
      className="h-24 w-auto drop-shadow-[0_10px_18px_oklch(0.3_0.05_50/0.25)] sm:h-28"
      aria-hidden="true"
    >
      {/* ground */}
      <ellipse
        cx="110"
        cy="108"
        rx="96"
        ry="10"
        fill="oklch(var(--grass) / 0.35)"
      />
      {/* fence */}
      <g stroke="oklch(0.42 0.07 55)" strokeWidth="3" strokeLinejoin="round">
        <rect
          x="96"
          y="46"
          width="28"
          height="58"
          rx="4"
          fill="oklch(0.78 0.1 70)"
        />
        <path d="M96 46 L110 34 L124 46 Z" fill="oklch(0.82 0.11 72)" />
        <rect
          x="88"
          y="60"
          width="44"
          height="7"
          rx="3"
          fill="oklch(0.72 0.09 65)"
        />
        <rect
          x="88"
          y="84"
          width="44"
          height="7"
          rx="3"
          fill="oklch(0.72 0.09 65)"
        />
      </g>
      {/* cat (left) */}
      <g stroke="oklch(0.3 0.05 45)" strokeWidth="3" strokeLinejoin="round">
        <path
          d="M52 96 Q40 96 40 80 Q40 62 58 62 Q76 62 76 80 Q76 96 64 96 Z"
          fill="oklch(var(--player-one))"
        />
        <path d="M44 66 L40 50 L54 60 Z" fill="oklch(var(--player-one))" />
        <path d="M72 66 L76 50 L62 60 Z" fill="oklch(var(--player-one))" />
        <circle
          cx="52"
          cy="78"
          r="3.2"
          fill="oklch(0.24 0.045 45)"
          stroke="none"
        />
        <circle
          cx="64"
          cy="78"
          r="3.2"
          fill="oklch(0.24 0.045 45)"
          stroke="none"
        />
        <path d="M55 86 Q58 89 61 86" fill="none" strokeLinecap="round" />
      </g>
      {/* dog (right) */}
      <g stroke="oklch(0.3 0.05 45)" strokeWidth="3" strokeLinejoin="round">
        <path
          d="M156 96 Q144 96 144 80 Q144 62 162 62 Q180 62 180 80 Q180 96 168 96 Z"
          fill="oklch(var(--player-two))"
        />
        <path
          d="M146 64 Q136 60 138 74 Q140 84 148 78 Z"
          fill="oklch(0.55 0.1 235)"
        />
        <path
          d="M178 64 Q188 60 186 74 Q184 84 176 78 Z"
          fill="oklch(0.55 0.1 235)"
        />
        <circle
          cx="156"
          cy="78"
          r="3.2"
          fill="oklch(0.24 0.045 45)"
          stroke="none"
        />
        <circle
          cx="168"
          cy="78"
          r="3.2"
          fill="oklch(0.24 0.045 45)"
          stroke="none"
        />
        <ellipse
          cx="162"
          cy="87"
          rx="4"
          ry="3"
          fill="oklch(0.24 0.045 45)"
          stroke="none"
        />
      </g>
      {/* striped ball in flight */}
      <g stroke="oklch(0.3 0.05 45)" strokeWidth="2.5">
        <circle cx="110" cy="22" r="9" fill="oklch(var(--accent))" />
        <path d="M103 18 Q110 22 117 18" fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Home screen: pick Local 2P Practice (offline) or Online PvP (sign-in). */
export default function HomeScreen() {
  const { goLocal, goLobby } = useAppNav();
  const { isAuthenticated, identity, isInitializing } = useInternetIdentity();
  const [promptSignIn, setPromptSignIn] = useState(false);

  const principal = isAuthenticated
    ? identity?.getPrincipal().toText()
    : undefined;

  const handleOnline = () => {
    if (isAuthenticated) {
      goLobby();
    } else {
      setPromptSignIn(true);
    }
  };

  return (
    <main
      data-ocid="home.page"
      className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-10 text-center"
    >
      <div className="flex w-full max-w-md flex-col items-center gap-6 sm:max-w-lg">
        <header className="flex flex-col items-center gap-2">
          <FenceMascot />
          <h1 className="font-display text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            Fence Duel
          </h1>
          <p className="max-w-xs text-sm font-semibold text-muted-foreground">
            Lob striped balls over the fence. Cat versus Dog.
          </p>
        </header>

        <div className="flex w-full flex-col gap-4">
          {/* Local 2P Practice — coral, offline */}
          <button
            type="button"
            data-ocid="home.local_button"
            onClick={goLocal}
            className={cn(
              "btn-3d group flex w-full items-center gap-4 rounded-[1.75rem] border-2 border-primary/40 bg-primary px-5 py-4 text-left text-primary-foreground transition-smooth animate-fade-up",
              "hover:-translate-y-0.5 active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
            )}
          >
            <span
              className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-foreground/20"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                role="img"
                aria-label="Two players"
              >
                <circle cx="8" cy="9" r="3" />
                <circle cx="16" cy="9" r="3" />
                <path d="M3 20c0-3 2.2-5 5-5s5 2 5 5" />
                <path d="M11 20c0-3 2.2-5 5-5s5 2 5 5" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-extrabold leading-tight">
                Local 2P Practice
              </span>
              <span className="block text-xs font-semibold text-primary-foreground/85">
                Same-screen duel, no sign-in needed
              </span>
            </span>
          </button>

          {/* Online PvP — sky blue, needs sign-in */}
          <button
            type="button"
            data-ocid="home.online_button"
            onClick={handleOnline}
            aria-describedby="home-online-hint"
            className={cn(
              "btn-3d-online group flex w-full items-center gap-4 rounded-[1.75rem] border-2 border-[oklch(var(--online)/0.45)] bg-[oklch(var(--online))] px-5 py-4 text-left text-[oklch(var(--online-foreground))] transition-smooth animate-fade-up",
              "hover:-translate-y-0.5 active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[oklch(var(--online)/0.5)]",
            )}
            style={{ animationDelay: "80ms" }}
          >
            <span
              className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[oklch(var(--online-foreground)/0.2)]"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                role="img"
                aria-label="Online globe"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18" />
                <path d="M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-extrabold leading-tight">
                Online PvP
              </span>
              <span
                id="home-online-hint"
                className="block text-xs font-semibold text-[oklch(var(--online-foreground)/0.85)]"
              >
                {isAuthenticated
                  ? `Signed in as ${shortPrincipal(principal)}`
                  : "Sign in with Internet Identity to play online"}
              </span>
            </span>
          </button>
        </div>

        {/* Sign-in affordance / status */}
        <section
          data-ocid="home.auth_panel"
          className="flex w-full flex-col items-center gap-2 rounded-3xl border border-border bg-card px-4 py-3 shadow-subtle"
        >
          {isAuthenticated ? (
            <p className="text-sm font-semibold text-foreground">
              Signed in as{" "}
              <span className="font-mono text-muted-foreground">
                {shortPrincipal(principal)}
              </span>
            </p>
          ) : (
            <p className="text-sm font-semibold text-muted-foreground">
              Online play needs sign-in.
            </p>
          )}
          <SignInButton
            className={cn(
              "rounded-2xl px-5 py-2.5 font-display text-sm font-extrabold transition-smooth focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 disabled:opacity-60",
              isAuthenticated
                ? "border-2 border-border bg-secondary text-secondary-foreground hover:bg-muted"
                : "btn-3d-online bg-[oklch(var(--online))] text-[oklch(var(--online-foreground))] hover:-translate-y-0.5 active:translate-y-1 active:shadow-none",
            )}
          />
          {promptSignIn && !isAuthenticated && !isInitializing && (
            <p
              role="alert"
              data-ocid="home.signin_prompt"
              className="text-sm font-bold text-destructive"
            >
              Please sign in to play Online PvP.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
