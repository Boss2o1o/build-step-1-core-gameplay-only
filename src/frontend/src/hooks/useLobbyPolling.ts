import type { Match, QueueStatus, RoomView } from "@/backend";
import { useQuery } from "@tanstack/react-query";
import type { RefObject } from "react";
import { useBackendActor } from "./useBackendActor";

/** Poll cadence for lobby state (about every 1.5 seconds). */
export const LOBBY_POLL_MS = 1500;

export interface LobbyState {
  queue: QueueStatus | null;
  activeMatch: Match | null;
  room: RoomView | null;
}

/**
 * Poll the signed-in player's lobby state: quick-match queue status, any active
 * match (so a paired player is pulled into the match automatically), and the
 * custom room they created. Polling stops while the tab is hidden.
 *
 * The caller's open room is tracked through `roomCodeRef`: the page stores the
 * code returned by `createRoom` there, and every poll reads it back with
 * `getRoom`. The room is reported as `null` once it is no longer joinable
 * (someone joined, so the match takes over) or the backend no longer knows the
 * code (cancelled), and the ref is cleared so polling stops asking for it.
 */
export function useLobbyPolling(
  enabled: boolean,
  roomCodeRef: RefObject<string | null>,
) {
  const { actor, ready } = useBackendActor();
  return useQuery<LobbyState>({
    queryKey: ["lobby"],
    queryFn: async (): Promise<LobbyState> => {
      if (!actor) {
        return { queue: null, activeMatch: null, room: null };
      }
      const [queue, activeMatch] = await Promise.all([
        actor.getQueueStatus(),
        actor.getMyActiveMatch(),
      ]);

      let room: RoomView | null = null;
      const code = roomCodeRef.current;
      if (code !== null) {
        const view = await actor.getRoom(code);
        if (view?.joinable) {
          room = view;
        } else {
          // Joined, cancelled, or expired: stop tracking this code.
          roomCodeRef.current = null;
        }
      }

      return { queue, activeMatch, room };
    },
    enabled: ready && enabled,
    refetchInterval: LOBBY_POLL_MS,
    refetchIntervalInBackground: false,
    staleTime: 0,
  });
}
