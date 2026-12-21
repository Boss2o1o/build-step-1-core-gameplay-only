import { createActor } from "@/backend";
import { useActor } from "@caffeineai/core-infrastructure";

/**
 * The app's backend actor, built on the platform's `useActor(createActor)`.
 * The canister id comes from env.json (injected at deploy time by the
 * platform's actor config), so no id is hardcoded here.
 */
export function useBackendActor() {
  const { actor, isFetching } = useActor(createActor);
  return { actor, isFetching, ready: !!actor && !isFetching };
}
