import type { QueueStatus, RoomView } from "@/backend";
import { SignInButton } from "@/components/InternetIdentity";
import { useBackendActor } from "@/hooks/useBackendActor";
import { useLobbyPolling } from "@/hooks/useLobbyPolling";
import { useAppNav } from "@/lib/appNav";
import { normalizeRoomCode, shortPrincipal } from "@/lib/format";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Copy,
  DoorOpen,
  Plus,
  Swords,
  X,
} from "lucide-react";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

const PRIMARY_BTN =
  "btn-3d inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-display text-base font-extrabold text-primary-foreground transition-smooth hover:brightness-105 active:translate-y-1 active:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";
const ONLINE_BTN =
  "btn-3d-online inline-flex items-center justify-center gap-2 rounded-full bg-online px-6 py-3 font-display text-base font-extrabold text-online-foreground transition-smooth hover:brightness-105 active:translate-y-1 active:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";
const GHOST_BTN =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-border bg-card px-5 py-2.5 font-display text-sm font-extrabold text-foreground transition-smooth hover:bg-secondary active:translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

/** Signed-out gate: online play needs an Internet Identity. */
function SignedOutLobby({ onBack }: { onBack: () => void }) {
  return (
    <main
      data-ocid="lobby.page"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 py-10 text-center"
    >
      <div className="w-full max-w-md rounded-[var(--radius)] border-2 border-border bg-card p-8 shadow-subtle">
        <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-online/15 text-online">
          <Swords className="size-8" aria-hidden="true" />
        </div>
        <h1 className="font-display text-3xl font-extrabold text-foreground">
          Online Lobby
        </h1>
        <p className="mt-2 text-muted-foreground">
          Online play needs sign-in. Sign in with Internet Identity to find a
          random opponent or share a room code with a friend.
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <SignInButton className={PRIMARY_BTN} />
          <button
            type="button"
            data-ocid="lobby.back_button"
            onClick={onBack}
            className={GHOST_BTN}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back
          </button>
        </div>
      </div>
    </main>
  );
}

/** Waiting-for-opponent shimmer used by both queue and room states. */
function WaitingBar({ label }: { label: string }) {
  return (
    <div className="space-y-2">
      <div
        className="shimmer-bar h-3 w-full animate-pulse rounded-full"
        aria-hidden="true"
      />
      <p className="text-center text-sm font-semibold text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

/** Top bar: back control plus the signed-in principal. */
function LobbyHeader({
  principal,
  onBack,
}: {
  principal: string;
  onBack: () => void;
}) {
  return (
    <header className="flex items-center justify-between gap-3">
      <button
        type="button"
        data-ocid="lobby.back_button"
        onClick={onBack}
        className={GHOST_BTN}
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back
      </button>
      <div className="min-w-0 text-right">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Signed in
        </p>
        <p
          data-ocid="lobby.principal"
          className="truncate font-mono text-sm font-bold text-foreground"
          title={principal}
        >
          {shortPrincipal(principal)}
        </p>
      </div>
    </header>
  );
}

/** Title block for the lobby. */
function LobbyTitle() {
  return (
    <div className="text-center">
      <h1 className="font-display text-3xl font-extrabold text-foreground sm:text-4xl">
        Online Lobby
      </h1>
      <p className="mt-1 text-muted-foreground">
        Pick a random opponent or invite a friend with a room code.
      </p>
    </div>
  );
}

/**
 * Reserved slot for the future wager-tier selector and balance display. It
 * renders nothing today so the lobby stays pixel-identical to v5; later work
 * drops the tier picker and balance readout in here.
 */
function WagerSlot({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

/** Quick Match panel: enqueue for a random opponent. */
function QuickMatchPanel({
  onFind,
  pending,
  busy,
  error,
}: {
  onFind: () => void;
  pending: boolean;
  busy: boolean;
  error: string | null;
}) {
  return (
    <section
      data-ocid="lobby.quick_match_panel"
      className="rounded-[var(--radius)] border-2 border-border bg-card p-6 shadow-subtle"
    >
      <h2 className="font-display text-xl font-extrabold text-foreground">
        Quick Match
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Get paired with the next player who is also looking for a game.
      </p>
      {error && (
        <p
          role="alert"
          data-ocid="lobby.queue_error_state"
          className="mt-3 text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        data-ocid="lobby.find_match_button"
        onClick={onFind}
        disabled={busy || pending}
        className={`${ONLINE_BTN} mt-4 w-full`}
      >
        <Swords className="size-5" aria-hidden="true" />
        Find Random Match
      </button>
    </section>
  );
}

/** Custom Room panel: create a room or join one by code. */
function CustomRoomPanel({
  onCreate,
  createPending,
  busy,
  error,
  code,
  onCodeChange,
  onJoin,
  joinPending,
  joinError,
}: {
  onCreate: () => void;
  createPending: boolean;
  busy: boolean;
  error: string | null;
  code: string;
  onCodeChange: (value: string) => void;
  onJoin: (event: FormEvent<HTMLFormElement>) => void;
  joinPending: boolean;
  joinError: string | null;
}) {
  return (
    <section
      data-ocid="lobby.custom_room_panel"
      className="rounded-[var(--radius)] border-2 border-border bg-card p-6 shadow-subtle"
    >
      <h2 className="font-display text-xl font-extrabold text-foreground">
        Custom Room
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Create a room and share its 6-character code, or join a friend's room.
      </p>
      {error && (
        <p
          role="alert"
          data-ocid="lobby.room_error_state"
          className="mt-3 text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        data-ocid="lobby.create_room_button"
        onClick={onCreate}
        disabled={busy || createPending}
        className={`${PRIMARY_BTN} mt-4 w-full`}
      >
        <Plus className="size-5" aria-hidden="true" />
        Create Room
      </button>

      <form onSubmit={onJoin} className="mt-5 space-y-2">
        <label
          htmlFor="room-code-input"
          className="block text-sm font-bold text-foreground"
        >
          Join Room
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="room-code-input"
            data-ocid="lobby.room_code_input"
            value={code}
            onChange={(e) =>
              onCodeChange(normalizeRoomCode(e.target.value).slice(0, 6))
            }
            maxLength={6}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="ABC123"
            aria-invalid={joinError !== null}
            aria-describedby={joinError ? "room-code-error" : undefined}
            className="room-code w-full rounded-2xl border-2 border-input bg-background px-4 py-3 text-center text-2xl font-extrabold uppercase text-foreground placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <button
            type="submit"
            data-ocid="lobby.join_room_button"
            disabled={busy || joinPending || code.length !== 6}
            className={`${ONLINE_BTN} shrink-0 sm:w-auto`}
          >
            <DoorOpen className="size-5" aria-hidden="true" />
            Join Room
          </button>
        </div>
        {joinError && (
          <p
            id="room-code-error"
            role="alert"
            data-ocid="lobby.join_error_state"
            className="text-sm font-semibold text-destructive"
          >
            {joinError}
          </p>
        )}
      </form>
    </section>
  );
}

/** Queue panel shown while waiting for a random opponent. */
function QueuePanel({
  queue,
  onCancel,
  pending,
  error,
}: {
  queue: QueueStatus | null;
  onCancel: () => void;
  pending: boolean;
  error: string | null;
}) {
  return (
    <section
      data-ocid="lobby.queue_panel"
      className="rounded-[var(--radius)] border-2 border-online/40 bg-card p-6 shadow-subtle"
    >
      <h2 className="font-display text-xl font-extrabold text-foreground">
        Finding an opponent…
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        You are waiting for an opponent. The match starts automatically as soon
        as another player joins the queue.
      </p>
      <div className="mt-4">
        <WaitingBar
          label={
            queue?.position !== undefined
              ? `Queue position ${queue.position.toString()}`
              : "Waiting for an opponent"
          }
        />
      </div>
      {error && (
        <p
          role="alert"
          data-ocid="lobby.queue_error_state"
          className="mt-3 text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        data-ocid="lobby.cancel_queue_button"
        onClick={onCancel}
        disabled={pending}
        className={`${GHOST_BTN} mt-5 w-full`}
      >
        <X className="size-4" aria-hidden="true" />
        Cancel Queue
      </button>
    </section>
  );
}

/** Open-room panel shown while waiting for a friend to join. */
function RoomPanel({
  room,
  onCancel,
  pending,
  error,
}: {
  room: RoomView;
  onCancel: () => void;
  pending: boolean;
  error: string | null;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      data-ocid="lobby.room_panel"
      className="rounded-[var(--radius)] border-2 border-accent/50 bg-card p-6 shadow-subtle"
    >
      <h2 className="font-display text-xl font-extrabold text-foreground">
        Your room is open
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Share this code with a friend. The room is waiting for another player.
      </p>
      <div className="mt-4 flex flex-col items-center gap-3">
        <output
          data-ocid="lobby.room_code"
          aria-label={`Room code ${room.code}`}
          className="room-code w-full rounded-2xl border-2 border-border bg-code-surface px-4 py-5 text-center text-4xl font-extrabold text-code-foreground sm:text-5xl"
        >
          {room.code}
        </output>
        <button
          type="button"
          data-ocid="lobby.copy_button"
          onClick={() => void copy()}
          className={`${GHOST_BTN} w-full`}
        >
          {copied ? (
            <Check className="size-4 text-success" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="mt-4">
        <WaitingBar label="Waiting for another player to join" />
      </div>
      {error && (
        <p
          role="alert"
          data-ocid="lobby.room_error_state"
          className="mt-3 text-sm font-semibold text-destructive"
        >
          {error}
        </p>
      )}
      <button
        type="button"
        data-ocid="lobby.cancel_room_button"
        onClick={onCancel}
        disabled={pending}
        className={`${GHOST_BTN} mt-5 w-full`}
      >
        <X className="size-4" aria-hidden="true" />
        Cancel Room
      </button>
    </section>
  );
}

/** The signed-in lobby: quick match, custom room, join room. */
function SignedInLobby({ principal }: { principal: string }) {
  const { goHome, goMatch } = useAppNav();
  const { actor, ready } = useBackendActor();
  const queryClient = useQueryClient();
  const roomCodeRef = useRef<string | null>(null);
  const lobby = useLobbyPolling(true, roomCodeRef);

  const [code, setCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);

  const queue = lobby.data?.queue ?? null;
  const room = lobby.data?.room ?? null;
  const activeMatch = lobby.data?.activeMatch ?? null;
  const matchedId = queue?.matchedMatchId ?? null;

  // Pull the player into a match as soon as the poll reports one.
  useEffect(() => {
    if (activeMatch) {
      goMatch(activeMatch.id);
    } else if (matchedId !== null) {
      goMatch(matchedId);
    }
  }, [activeMatch, matchedId, goMatch]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["lobby"] });
  };

  const enqueue = useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      const res = await actor.enqueueQuickMatch();
      if (res.__kind__ === "err") throw new Error(res.err);
      return res.ok;
    },
    onMutate: () => setQueueError(null),
    onSuccess: refresh,
    onError: (e: Error) => setQueueError(e.message),
  });

  const cancelQueue = useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      const res = await actor.cancelQueue();
      if (res.__kind__ === "err") throw new Error(res.err);
      return res.ok;
    },
    onMutate: () => setQueueError(null),
    onSuccess: refresh,
    onError: (e: Error) => setQueueError(e.message),
  });

  const createRoom = useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      const res = await actor.createRoom();
      if (res.__kind__ === "err") throw new Error(res.err);
      return res.ok;
    },
    onMutate: () => setRoomError(null),
    onSuccess: (view) => {
      roomCodeRef.current = view.code;
      refresh();
    },
    onError: (e: Error) => setRoomError(e.message),
  });

  const cancelRoom = useMutation({
    mutationFn: async (roomCode: string) => {
      if (!actor) throw new Error("Backend is not ready");
      const res = await actor.cancelRoom(roomCode);
      if (res.__kind__ === "err") throw new Error(res.err);
      return res.ok;
    },
    onMutate: () => setRoomError(null),
    onSuccess: () => {
      roomCodeRef.current = null;
      refresh();
    },
    onError: (e: Error) => setRoomError(e.message),
  });

  const joinRoom = useMutation({
    mutationFn: async (roomCode: string) => {
      if (!actor) throw new Error("Backend is not ready");
      const res = await actor.joinRoom(roomCode);
      if (res.__kind__ === "err") throw new Error(res.err);
      return res.ok;
    },
    onSuccess: (view) => {
      if (view.matchId !== undefined) {
        goMatch(view.matchId);
      } else {
        refresh();
      }
    },
    onError: (e: Error) => setJoinError(e.message),
  });

  const onJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeRoomCode(code);
    if (normalized.length !== 6) {
      setJoinError("Enter the 6-character room code.");
      return;
    }
    setJoinError(null);
    joinRoom.mutate(normalized);
  };

  const busy = !ready;
  const inQueue = queue?.waiting === true;
  const openRoom = room?.joinable ? room : null;

  return (
    <main
      data-ocid="lobby.page"
      className="min-h-dvh bg-background px-4 py-6 sm:px-6"
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <LobbyHeader principal={principal} onBack={goHome} />

        <LobbyTitle />

        <WagerSlot />

        {inQueue ? (
          <QueuePanel
            queue={queue}
            onCancel={() => cancelQueue.mutate()}
            pending={cancelQueue.isPending}
            error={queueError}
          />
        ) : openRoom ? (
          <RoomPanel
            room={openRoom}
            onCancel={() => cancelRoom.mutate(openRoom.code)}
            pending={cancelRoom.isPending}
            error={roomError}
          />
        ) : (
          <>
            <QuickMatchPanel
              onFind={() => enqueue.mutate()}
              pending={enqueue.isPending}
              busy={busy}
              error={queueError}
            />

            <CustomRoomPanel
              onCreate={() => createRoom.mutate()}
              createPending={createRoom.isPending}
              busy={busy}
              error={roomError}
              code={code}
              onCodeChange={setCode}
              onJoin={onJoin}
              joinPending={joinRoom.isPending}
              joinError={joinError}
            />
          </>
        )}
      </div>
    </main>
  );
}

/** Online lobby: sign-in gate, quick match queue, custom rooms, join by code. */
export default function OnlineLobby() {
  const { goHome } = useAppNav();
  const { identity, isInitializing, isLoggingIn } = useInternetIdentity();
  const principal =
    identity && !identity.getPrincipal().isAnonymous()
      ? identity.getPrincipal().toText()
      : null;

  if (isInitializing || isLoggingIn) {
    return (
      <main
        data-ocid="lobby.page"
        className="flex min-h-dvh items-center justify-center bg-background px-6"
      >
        <output
          data-ocid="lobby.loading_state"
          className="text-muted-foreground"
        >
          Loading your session…
        </output>
      </main>
    );
  }

  if (principal === null) {
    return <SignedOutLobby onBack={goHome} />;
  }

  return <SignedInLobby principal={principal} />;
}
