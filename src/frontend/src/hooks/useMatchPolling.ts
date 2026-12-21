import type { Match } from "@/backend";
import { useQuery } from "@tanstack/react-query";
import { useBackendActor } from "./useBackendActor";

/** Poll cadence for live match state (about every 1.5 seconds). */
export const MATCH_POLL_MS = 1500;

/**
 * Poll a single match while it is active. Polling stops automatically once the
 * match is finished (or the id is null), so a completed duel costs no traffic.
 */
export function useMatchPolling(matchId: bigint | null) {
  const { actor, ready } = useBackendActor();
  return useQuery<Match | null>({
    queryKey: ["match", matchId?.toString() ?? "none"],
    queryFn: async () => {
      if (!actor || matchId === null) return null;
      return actor.getMatch(matchId);
    },
    enabled: ready && matchId !== null,
    refetchInterval: (query) => {
      const match = query.state.data;
      if (!match) return MATCH_POLL_MS;
      return match.status === "active" ? MATCH_POLL_MS : false;
    },
    refetchIntervalInBackground: true,
    staleTime: 0,
  });
}
