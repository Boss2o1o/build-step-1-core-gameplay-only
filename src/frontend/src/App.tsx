import { type AppNav, AppNavContext, type AppScreen } from "@/lib/appNav";
import GameScreen from "@/screens/GameScreen";
import HomeScreen from "@/screens/HomeScreen";
import OnlineLobby from "@/screens/OnlineLobby";
import { useCallback, useMemo, useState } from "react";

/**
 * The app shell: a tiny screen state machine (home | local | lobby | match)
 * shared through AppNavContext. Screens read `useAppNav()` to move between
 * screens; no router is needed for four screens.
 */
export default function App() {
  const [screen, setScreen] = useState<AppScreen>("home");
  const [matchId, setMatchId] = useState<bigint | null>(null);

  const goHome = useCallback(() => {
    setScreen("home");
    setMatchId(null);
  }, []);

  const goLocal = useCallback(() => {
    setScreen("local");
    setMatchId(null);
  }, []);

  const goLobby = useCallback(() => {
    setScreen("lobby");
    setMatchId(null);
  }, []);

  const goMatch = useCallback((id: bigint) => {
    setMatchId(id);
    setScreen("match");
  }, []);

  const nav = useMemo<AppNav>(
    () => ({ screen, matchId, goHome, goLocal, goLobby, goMatch }),
    [screen, matchId, goHome, goLocal, goLobby, goMatch],
  );

  return (
    <AppNavContext.Provider value={nav}>
      {screen === "home" && <HomeScreen />}
      {screen === "local" && <GameScreen />}
      {screen === "lobby" && <OnlineLobby />}
      {screen === "match" && <GameScreen />}
    </AppNavContext.Provider>
  );
}
