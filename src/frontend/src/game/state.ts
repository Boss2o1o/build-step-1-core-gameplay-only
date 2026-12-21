import { SkillId } from "@/backend";
import { GAME_CONFIG, WIND_MAX, WIND_MIN } from "./config";
import type {
  LocalPlayerSkills,
  MatchAction,
  MatchState,
  PlayerId,
} from "./types";

/** The two once-per-match special skills (generated backend enum). */
export { SkillId };
/** Per-skill lifecycle for one player (generated backend type). */
export type { SkillState } from "./types";
export type {
  GamePhase,
  LocalPlayerSkills,
  MatchAction,
  MatchState,
  PlayerId,
} from "./types";

function freshSkills(): LocalPlayerSkills {
  return {
    giant: { armed: false, used: false },
    triple: { armed: false, used: false },
  };
}

export function rollWind(): number {
  const span = WIND_MAX - WIND_MIN + 1;
  return WIND_MIN + Math.floor(Math.random() * span);
}

export function createMatch(matchId = 0): MatchState {
  return {
    currentTurn: "p1",
    p1Hp: GAME_CONFIG.maxHp,
    p2Hp: GAME_CONFIG.maxHp,
    wind: rollWind(),
    gamePhase: "aiming",
    winner: null,
    matchId,
    skills: { p1: freshSkills(), p2: freshSkills() },
  };
}

export function opponentOf(player: PlayerId): PlayerId {
  return player === "p1" ? "p2" : "p1";
}

export function hpOf(state: MatchState, player: PlayerId): number {
  return player === "p1" ? state.p1Hp : state.p2Hp;
}

/** The skill currently armed for a player, if any. */
export function armedSkillOf(
  state: MatchState,
  player: PlayerId,
): SkillId | null {
  const skills = state.skills[player];
  if (skills.giant.armed) return SkillId.giant;
  if (skills.triple.armed) return SkillId.triple;
  return null;
}

export function matchReducer(
  state: MatchState,
  action: MatchAction,
): MatchState {
  switch (action.type) {
    case "startMatch":
      return createMatch(state.matchId + 1);

    case "beginThrow":
      if (state.gamePhase !== "aiming") return state;
      return { ...state, gamePhase: "flying" };

    case "resolveThrow": {
      if (state.gamePhase !== "flying") return state;
      const target = opponentOf(state.currentTurn);
      const remaining = Math.max(0, hpOf(state, target) - action.damage);
      const next: MatchState = {
        ...state,
        p1Hp: target === "p1" ? remaining : state.p1Hp,
        p2Hp: target === "p2" ? remaining : state.p2Hp,
      };
      if (remaining <= 0) {
        return { ...next, gamePhase: "gameover", winner: state.currentTurn };
      }
      return next;
    }

    case "endTurn": {
      if (state.gamePhase !== "flying") return state;
      return {
        ...state,
        currentTurn: opponentOf(state.currentTurn),
        wind: rollWind(),
        gamePhase: "aiming",
      };
    }

    case "toggleSkill": {
      if (state.gamePhase !== "aiming") return state;
      const player = state.currentTurn;
      const current = state.skills[player];
      const target = current[action.skill];
      // A spent skill can never be armed again.
      if (target.used) return state;
      const nextArmed = !target.armed;
      const other: SkillId =
        action.skill === SkillId.giant ? SkillId.triple : SkillId.giant;
      return {
        ...state,
        skills: {
          ...state.skills,
          [player]: {
            ...current,
            [action.skill]: { ...target, armed: nextArmed },
            // Arming one skill always disarms the other.
            [other]: { ...current[other], armed: false },
          },
        },
      };
    }

    case "consumeSkill": {
      const player = state.currentTurn;
      const armed = armedSkillOf(state, player);
      if (!armed) return state;
      const current = state.skills[player];
      return {
        ...state,
        skills: {
          ...state.skills,
          [player]: {
            ...current,
            [armed]: { armed: false, used: true },
          },
        },
      };
    }

    default:
      return state;
  }
}
