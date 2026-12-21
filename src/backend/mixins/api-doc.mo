mixin () {
  public query func getApiDoc() : async Text {
    "# Fence Duel Backend API\n" #
    "\n" #
    "## Purpose\n" #
    "\n" #
    "This canister is the backend for **Fence Duel**, a turn-based artillery duel. It provides two things:\n" #
    "\n" #
    "1. **Authoritative online PvP** — match state, deterministic throw resolution, a 30-second turn timer, a Quick Match queue, and custom room codes. The backend owns HP, wind, turn order, remaining skills, and the last shot so both clients replay the identical throw.\n" #
    "2. **Authorization and data query** — a role-based access-control registry and an OQL query layer (`schema()`, `execute()`).\n" #
    "\n" #
    "Local 2P Practice runs entirely in the browser and never calls this canister.\n" #
    "\n" #
    "## Authentication\n" #
    "\n" #
    "- Every **mutating** online endpoint (`submitThrow`, `claimTimeoutWin`, `enqueueQuickMatch`, `cancelQueue`, `createRoom`, `cancelRoom`, `joinRoom`) requires a signed-in (non-anonymous) caller. An anonymous caller receives `#err(\"Please sign in to play online\")`.\n" #
    "- The read endpoints (`getMatch`, `getMyActiveMatch`, `getQueueStatus`, `getRoom`) are queries and accept any caller; `getMyActiveMatch` and `getQueueStatus` simply return nothing for an anonymous caller.\n" #
    "- `getApiDoc`, `schema`, and `execute` are queries and require no sign-in.\n" #
    "- The app's frontend pins an Internet Identity derivation origin, published at `/.well-known/ii-derivation-origin` when available. An agent already holding the user's Internet Identity authorization derives the correct per-app principal against that origin (for example `icp identity link web <name> --app <host>`). Such a delegation acts with the user's full authority in this app until it expires.\n" #
    "\n" #
    "## Authorization and registration\n" #
    "\n" #
    "Access control is a role registry keyed by principal with roles `#admin`, `#user`, and `#guest` (unregistered). Online play itself does not require a registered role — any signed-in principal can queue, create rooms, and throw.\n" #
    "\n" #
    "- **Registration prerequisite:** a direct API caller must call `_initialize_access_control()` **once** as a signed-in caller before any role-guarded call. The first caller to initialize becomes the **admin**; every subsequent caller that initializes becomes a regular **user**.\n" #
    "- A caller can be unregistered even when it belongs to the app's owner: registration happens only when a caller signs in through the app's own frontend, so a principal that never did so is unregistered. A signed-in caller derived against a different origin is a different principal than the one the frontend registered.\n" #
    "- `assignCallerUserRole(user, role)` requires an **admin** caller; a non-admin caller is rejected.\n" #
    "- `getCallerUserRole()` returns the caller's role; an unregistered caller receives `#guest`.\n" #
    "\n" #
    "## Online match lifecycle\n" #
    "\n" #
    "A match is created either by Quick Match pairing or by joining a custom room. Both players start at 100 HP with both skills unused; the first player throws first.\n" #
    "\n" #
    "- `submitThrow(id, { angle, power, skill })` — the active player submits a throw. The backend validates it is that player's turn, the match is active, and the 30-second deadline has not passed, then computes the deterministic impact, applies damage, consumes the submitted skill, rolls the next turn's wind, stores `lastShot`, and advances the turn and deadline. Returns the updated `Match`.\n" #
    "- `claimTimeoutWin(id)` — the non-active player claims the win once the active player's 30-second deadline has passed. Returns the finished `Match`.\n" #
    "- `getMatch(id)` — read any match by id.\n" #
    "- `getMyActiveMatch()` — the caller's current active match, if any.\n" #
    "\n" #
    "A match ends (`status = #finished`, `winner` set) when a player's HP reaches 0 or a timeout is claimed.\n" #
    "\n" #
    "## Quick Match queue\n" #
    "\n" #
    "- `enqueueQuickMatch()` — adds the caller to the waiting queue. When two players are waiting, the two earliest are paired into a new match and both receive its id in `matchedMatchId`. A player already in an active match is not queued (their status reports the existing match id).\n" #
    "- `cancelQueue()` — removes the caller from the queue.\n" #
    "- `getQueueStatus()` — returns `{ waiting, position, matchedMatchId }` for the caller.\n" #
    "\n" #
    "## Custom rooms\n" #
    "\n" #
    "- `createRoom()` — creates a room with a 6-character uppercase code (alphabet excludes 0/O/1/I). Returns `{ code, creator, createdAt, joinable, matchId }`.\n" #
    "- `joinRoom(code)` — a second player joins by code; the match starts immediately and the room is removed. Codes are case-insensitive.\n" #
    "- `cancelRoom(code)` — the creator cancels a room before anyone joins.\n" #
    "- `getRoom(code)` — read a room by code.\n" #
    "\n" #
    "## Units and encoding\n" #
    "\n" #
    "- `angle` is whole degrees in **20..80**; `power` is **0..100**; `skill` is `null`, `#giant`, or `#triple`.\n" #
    "- `wind` is an integer in **-5..5** (positive blows toward player 2).\n" #
    "- HP is **0..100**.\n" #
    "- Physics runs in a fixed logical world of **1000 x 500** units; `impactX`/`impactY` are in those units.\n" #
    "- Timestamps (`turnDeadline`, `createdAt`) are nanoseconds from `Time.now()` (signed `Int`).\n" #
    "- Principals are Candid `principal` values; text forms use standard dash-separated base32.\n" #
    "- Mutating endpoints return `Result<Ok, Text>`; `#err` carries a human-readable message (for example `\"Unknown room code\"`) the lobby can display.\n" #
    "\n" #
    "## Polling\n" #
    "\n" #
    "There are no push updates. Both clients poll `getMatch(id)` (and `getQueueStatus()` while waiting) about every **1.5 seconds** to reflect the opponent's throw, HP, wind, and turn changes. Polling is read-only and safe to repeat.\n" #
    "\n" #
    "## Mutation retry safety\n" #
    "\n" #
    "- `submitThrow` is **not** idempotent: a retried throw after a successful one is rejected because it is no longer the caller's turn. Do not blind-retry; re-read the match first.\n" #
    "- `claimTimeoutWin` is idempotent in effect: once the match is finished a repeat call returns `#err(\"Match is not active\")`.\n" #
    "- `enqueueQuickMatch` is safe to retry: a caller already waiting keeps their position.\n" #
    "- `cancelQueue`, `cancelRoom`, and `joinRoom` are safe to retry; a repeat `joinRoom` on a consumed code returns `#err(\"Unknown room code\")`.\n" #
    "\n" #
    "## Errors and gotchas\n" #
    "\n" #
    "- Anonymous callers on mutating endpoints receive `#err(\"Please sign in to play online\")`.\n" #
    "- Throwing out of turn, after the deadline, or with an out-of-range angle/power returns `#err` with the reason.\n" #
    "- `claimTimeoutWin` before the deadline returns `#err(\"Turn deadline has not passed\")`; the active player cannot claim their own timeout.\n" #
    "- Joining an unknown or already-consumed code returns `#err(\"Unknown room code\")`.\n" #
    "- Wager and payout fields are **reserved for a later step**; matches are currently free to play.\n" #
    "- The backend never sends cycles out of the canister and performs no external HTTP calls."
  };
};
