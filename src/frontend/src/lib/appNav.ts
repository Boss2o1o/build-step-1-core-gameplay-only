import { createContext, useContext } from "react";

/** The four top-level screens of the app (no router — a small state machine). */
export type AppScreen = "home" | "local" | "lobby" | "match";

export interface AppNav {
  screen: AppScreen;
  /** Match id currently open on the "match" screen, if any. */
  matchId: bigint | null;
  goHome: () => void;
  goLocal: () => void;
  goLobby: () => void;
  goMatch: (matchId: bigint) => void;
}

export const AppNavContext = createContext<AppNav | null>(null);

/** Read the shared screen navigation. Must be used inside AppNavContext. */
export function useAppNav(): AppNav {
  const nav = useContext(AppNavContext);
  if (!nav) {
    throw new Error("useAppNav must be used inside AppNavContext");
  }
  return nav;
}
