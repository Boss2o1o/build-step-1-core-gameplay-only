import type { Match, SkillId } from "@/backend";
import { LocalGame } from "@/components/LocalGame";
import { OnlineHud, type Side } from "@/components/online/OnlineHud";
import { OnlineStage, type ReplayShot } from "@/components/online/OnlineStage";
import { ThrowControls } from "@/components/online/ThrowControls";
import { TurnTimer } from "@/components/online/TurnTimer";
import { WinnerOverlay } from "@/components/online/WinnerOverlay";
import { GAME_CONFIG } from "@/game/config";
import { SkillId as Skill } from "@/game/state";
import { useBackendActor } from "@/hooks/useBackendActor";
import { useMatchPolling } from "@/hooks/useMatchPolling";
import { useAppNav } from "@/lib/appNav";
import { secondsUntil } from "@/lib/format";
import { replayShot, shotSkill } from "@/lib/replay";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** Which side of the fixed world a principal occupies in this match. */
function sideOf(match: Match, principal: string): Side | null {
  if (match.p1.toText() === principal) return "p1";
  if (match.p2.toText() === principal) return "p2";
  return null;
}

/** Build the replay payload for a stored shot, or null when there is none. */
function buildReplay(match: Match): ReplayShot | null {
  const shot = match.lastShot;
  if (!shot) return null;
  const result = replayShot(shot, match.p1);
  const shooter: Side =
    shot.shooter.toText() === match.p1.toText() ? "p1" : "p2";
  return {
    key: `${match.id.toString()}:${shot.seq.toString()}`,
    path: result.path,
    impactX: result.impactX,
    impactY: result.impactY,
    hit: result.hit,
    shooter,
    damage: Number(shot.damage),
    giant: shotSkill(shot) === Skill.giant,
  };
}

/** A short, human line describing the most recent throw. */
function shotSummary(match: Match, mySide: Side): string | null {
  const shot = match.lastShot;
  if (!shot) return null;
  const shooter: Side =
    shot.shooter.toText() === match.p1.toText() ? "p1" : "p2";
  const who = shooter === mySide ? "You" : "Opponent";
  const skill = shotSkill(shot);
  const skillLabel =
    skill === Skill.giant
      ? " (Giant)"
      : skill === Skill.triple
        ? " (Triple)"
        : "";
  if (shot.hitPlayer) {
    return `${who} hit for ${Number(shot.damage)} damage${skillLabel}.`;
  }
  return `${who} missed${skillLabel}.`;
}

/** Offline same-screen 2P practice, full-screen with a small Home control. */
function LocalGameScreen() {
  const { goHome } = useAppNav();
  return (
    <div className="relative h-[100dvh] w-full overflow-hidden">
      <LocalGame />
      <button
        type="button"
        data-ocid="local.home_button"
        onClick={goHome}
        aria-label="Back to home"
        className="absolute left-3 top-[max(0.5rem,env(safe-area-inset-top))] z-20 flex items-center gap-1.5 rounded-full border-2 border-border bg-card/95 px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-foreground shadow-subtle transition-smooth hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:translate-y-0.5"
      >
        <svg
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 18l-6-6 6-6" />
        </svg>
        Home
      </button>
    </div>
  );
}

/** Online PvP match: polls the backend, replays shots, submits throws. */
function OnlineGameScreen() {
  const { matchId, goLobby } = useAppNav();
  const { identity } = useInternetIdentity();
  const principal =
    identity && !identity.getPrincipal().isAnonymous()
      ? identity.getPrincipal().toText()
      : null;

  const { actor } = useBackendActor();
  const queryClient = useQueryClient();
  const { data: match, isLoading } = useMatchPolling(matchId);

  const [aimAngle, setAimAngle] = useState<number>(GAME_CONFIG.launchAngle);
  const [armedSkill, setArmedSkill] = useState<SkillId | null>(null);
  const [replay, setReplay] = useState<ReplayShot | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claimError, setClaimError] = useState<string | null>(null);

  const mySide = match && principal ? sideOf(match, principal) : null;

  // A live clock for the turn countdown.
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);

  // Missing / unknown match id: return to the lobby gracefully.
  useEffect(() => {
    if (!isLoading && match === null) goLobby();
  }, [isLoading, match, goLobby]);

  // Replay each new backend shot exactly once, keyed by match id + seq.
  const lastReplayKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!match) return;
    const next = buildReplay(match);
    if (!next) return;
    if (lastReplayKeyRef.current === next.key) return;
    lastReplayKeyRef.current = next.key;
    setReplay(next);
  }, [match]);

  // Every fresh turn starts from the calibrated default aim and no armed skill.
  const turnKey = match
    ? `${match.id.toString()}:${match.seq.toString()}:${match.currentTurn.toText()}`
    : "";
  const lastTurnKeyRef = useRef(turnKey);
  if (lastTurnKeyRef.current !== turnKey) {
    lastTurnKeyRef.current = turnKey;
    if (aimAngle !== GAME_CONFIG.launchAngle)
      setAimAngle(GAME_CONFIG.launchAngle);
    if (armedSkill !== null) setArmedSkill(null);
  }

  const submitThrow = useMutation({
    mutationFn: async (input: {
      angle: number;
      power: number;
      skill: SkillId | null;
    }) => {
      if (!actor || matchId === null) throw new Error("Backend is not ready");
      return actor.submitThrow(matchId, {
        angle: BigInt(Math.round(input.angle)),
        power: BigInt(Math.round(input.power * 100)),
        skill: input.skill ?? undefined,
      });
    },
    onSuccess: (result) => {
      if (result.__kind__ === "err") {
        setClaimError(result.err);
        return;
      }
      setClaimError(null);
      void queryClient.invalidateQueries({ queryKey: ["match"] });
    },
    onError: () => setClaimError("Could not send your throw. Try again."),
  });

  const claimTimeout = useMutation({
    mutationFn: async () => {
      if (!actor || matchId === null) throw new Error("Backend is not ready");
      return actor.claimTimeoutWin(matchId);
    },
    onSuccess: (result) => {
      if (result.__kind__ === "err") {
        setClaimError(result.err);
        return;
      }
      setClaimError(null);
      void queryClient.invalidateQueries({ queryKey: ["match"] });
    },
    onError: () => setClaimError("Could not claim the win. Try again."),
  });

  const handleThrow = useCallback(
    (power: number, angle: number) => {
      if (submitThrow.isPending) return;
      submitThrow.mutate({ angle, power, skill: armedSkill });
    },
    [armedSkill, submitThrow],
  );

  const toggleSkill = useCallback((skill: SkillId) => {
    setArmedSkill((current) => (current === skill ? null : skill));
  }, []);

  const handleReplayDone = useCallback(() => setReplay(null), []);

  const finished = match?.status === "finished";
  const isMyTurn =
    !!match && !!mySide && match.currentTurn.toText() === principal;
  const seconds = match ? secondsUntil(match.turnDeadline, nowMs) : 0;
  const canThrow = isMyTurn && !finished && !replay && !submitThrow.isPending;
  const canClaim = !finished && !isMyTurn && seconds === 0 && !!mySide;

  const mySkills = useMemo(() => {
    if (!match || !mySide) return null;
    return mySide === "p1" ? match.p1Skills : match.p2Skills;
  }, [match, mySide]);

  const winnerTitle = useMemo(() => {
    if (!match || !finished || !match.winner) return "";
    const winnerSide = sideOf(match, match.winner.toText());
    const iWon = winnerSide === mySide;
    return iWon ? "You Win!" : "You Lose";
  }, [match, finished, mySide]);

  const winnerSubtitle = useMemo(() => {
    if (!match || !finished || !match.winner) return "";
    const winnerSide = sideOf(match, match.winner.toText());
    const name = winnerSide === "p1" ? "The Cat" : "The Dog";
    return winnerSide === mySide
      ? `${name} cleared the fence.`
      : `${name} cleared the fence. Better luck next duel.`;
  }, [match, finished, mySide]);

  const summary = match && mySide ? shotSummary(match, mySide) : null;

  if (!match) {
    return (
      <main
        data-ocid="match.loading_state"
        className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-center"
      >
        <p className="font-display text-lg font-extrabold text-foreground">
          Loading match…
        </p>
        <button
          type="button"
          data-ocid="match.leave_button"
          onClick={goLobby}
          className="rounded-full bg-secondary px-6 py-3 font-display font-extrabold text-secondary-foreground"
        >
          Back to Lobby
        </button>
      </main>
    );
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background no-touch-select">
      <OnlineHud
        p1={match.p1.toText()}
        p2={match.p2.toText()}
        p1Hp={Number(match.p1Hp)}
        p2Hp={Number(match.p2Hp)}
        p1Skills={match.p1Skills}
        p2Skills={match.p2Skills}
        currentTurn={
          match.currentTurn.toText() === match.p1.toText() ? "p1" : "p2"
        }
        mySide={mySide ?? "p1"}
        finished={finished}
      />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-2 overflow-hidden px-3 py-2 sm:gap-3 sm:px-4">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <TurnTimer seconds={seconds} isMyTurn={isMyTurn} />
          <p
            data-ocid="match.status"
            className="min-w-0 flex-1 truncate text-right text-xs font-bold text-muted-foreground"
          >
            {finished
              ? "Match finished"
              : isMyTurn
                ? "Your turn — aim and throw!"
                : "Waiting for opponent…"}
          </p>
        </div>

        <OnlineStage
          wind={Number(match.wind)}
          activePlayer={
            finished
              ? null
              : match.currentTurn.toText() === match.p1.toText()
                ? "p1"
                : "p2"
          }
          aimAngle={aimAngle}
          pose={isMyTurn ? "windup" : "idle"}
          charge={0}
          winner={
            finished && match.winner
              ? match.winner.toText() === match.p1.toText()
                ? "p1"
                : "p2"
              : null
          }
          finished={finished}
          replay={replay}
          onReplayDone={handleReplayDone}
        />

        {summary && (
          <p
            data-ocid="match.last_shot"
            className="shrink-0 text-center text-xs font-bold text-muted-foreground"
          >
            {summary}
          </p>
        )}

        {claimError && (
          <p
            role="alert"
            data-ocid="match.error_state"
            className="shrink-0 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-center text-xs font-bold text-destructive"
          >
            {claimError}
          </p>
        )}

        {canClaim ? (
          <div className="flex shrink-0 flex-col gap-2 pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            <p className="text-center text-xs font-bold text-muted-foreground">
              Your opponent ran out of time.
            </p>
            <button
              type="button"
              data-ocid="match.claim_timeout_button"
              disabled={claimTimeout.isPending}
              onClick={() => claimTimeout.mutate()}
              className="no-touch-select w-full rounded-[1.75rem] border-2 border-primary/40 bg-gradient-to-b from-[oklch(0.72_0.19_42)] to-primary px-6 py-4 font-display text-xl font-extrabold uppercase tracking-wide text-primary-foreground transition-smooth btn-3d hover:-translate-y-0.5 active:btn-3d-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {claimTimeout.isPending ? "Claiming…" : "Claim Timeout Win"}
            </button>
          </div>
        ) : (
          <ThrowControls
            canThrow={canThrow}
            aimAngle={aimAngle}
            onAimChange={setAimAngle}
            armedSkill={armedSkill}
            giantUsed={mySkills?.giant.used ?? false}
            tripleUsed={mySkills?.triple.used ?? false}
            onToggleSkill={toggleSkill}
            onThrow={handleThrow}
            submitting={submitThrow.isPending}
          />
        )}
      </main>

      {finished && match.winner && (
        <WinnerOverlay
          title={winnerTitle}
          subtitle={winnerSubtitle}
          onBackToLobby={goLobby}
        />
      )}
    </div>
  );
}

/**
 * The shared game screen. Local 2P Practice and Online PvP both render here;
 * the active screen decides which variant mounts.
 */
export default function GameScreen() {
  const { screen } = useAppNav();
  return screen === "local" ? <LocalGameScreen /> : <OnlineGameScreen />;
}
